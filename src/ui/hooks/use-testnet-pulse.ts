"use client";

import { useEffect, useState } from "react";
import { z } from "zod";
import { apiRequest } from "@/lib/api-client";

const healthSchema = z.object({
  networkVerified: z.boolean(),
  latestLedger: z.object({ sequence: z.number().int().positive() }).nullish(),
});

export type TestnetPulse =
  | { status: "CHECKING" }
  | { status: "UNAVAILABLE"; lastLedger: number | null }
  | {
      status: "LIVE";
      ledger: number;
      networkVerified: boolean;
      observedAt: number;
    };

/*
 * The health endpoint shares the server's transaction quota (20/min,
 * process-wide), so the Overview polls gently and never retries quickly.
 */
const POLL_MS = 30000;
/** A recent reading survives a failed poll instead of flickering to unavailable. */
const KEEP_MS = 75000;

/**
 * Reads the real Testnet ledger through the existing health endpoint while
 * the page is visible. Nothing is inferred when the request fails.
 */
export function useTestnetPulse(): TestnetPulse {
  const [pulse, setPulse] = useState<TestnetPulse>({ status: "CHECKING" });

  useEffect(() => {
    let controller: AbortController | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;

    async function poll() {
      if (disposed) return;
      if (document.visibilityState !== "visible") {
        timer = setTimeout(poll, POLL_MS);
        return;
      }
      controller = new AbortController();
      try {
        const health = await apiRequest("/api/stellar/health", healthSchema, {
          signal: controller.signal,
          timeoutMs: 15000,
        });
        if (disposed) return;
        const sequence = health.latestLedger?.sequence;
        setPulse((previous) =>
          sequence
            ? {
                status: "LIVE",
                ledger: sequence,
                networkVerified: health.networkVerified,
                observedAt: Date.now(),
              }
            : {
                status: "UNAVAILABLE",
                lastLedger: previous.status === "LIVE" ? previous.ledger : null,
              },
        );
      } catch {
        if (disposed) return;
        setPulse((previous) =>
          previous.status === "LIVE" &&
          Date.now() - previous.observedAt < KEEP_MS
            ? previous
            : {
                status: "UNAVAILABLE",
                lastLedger:
                  previous.status === "LIVE"
                    ? previous.ledger
                    : previous.status === "UNAVAILABLE"
                      ? previous.lastLedger
                      : null,
              },
        );
      }
      if (!disposed) timer = setTimeout(poll, POLL_MS);
    }

    void poll();
    return () => {
      disposed = true;
      controller?.abort();
      if (timer) clearTimeout(timer);
    };
  }, []);

  return pulse;
}
