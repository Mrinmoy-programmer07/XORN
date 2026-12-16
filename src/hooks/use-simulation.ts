"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  simulationResultSchema,
  type SimulationResult,
} from "@/core/simulation";
import {
  intelligenceResponseSchema,
  type TransactionIntelligenceReport,
} from "@/core/analysis";
export function useSimulation(options?: {
  intelligence?: boolean;
  reviewedAccount?: string;
}) {
  const intelligenceEnabled = options?.intelligence ?? false,
    reviewedAccount = options?.reviewedAccount;
  const [report, setReport] = useState<TransactionIntelligenceReport | null>(
    null,
  );
  const [result, setResult] = useState<SimulationResult | null>(null),
    [loading, setLoading] = useState(false),
    [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  const invalidate = useCallback((message = "") => {
    active.current?.abort();
    active.current = null;
    setReport(null);
    setResult(null);
    setLoading(false);
    setError(message);
  }, []);
  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => {
    if (!result?.validUntil) return;
    const timer = setTimeout(
      () =>
        invalidate(
          Date.parse(result.expiresAt ?? "") <= Date.now()
            ? "TRANSACTION_EXPIRED: Build a new unsigned draft."
            : "STALE_SIMULATION: Evidence is older than the 60-second freshness window. Simulate again.",
        ),
      Math.max(0, Date.parse(result.validUntil) - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [result, invalidate]);
  const run = useCallback(
    async (xdr: string, expectedHash?: string) => {
      if (active.current) return null;
      const controller = new AbortController();
      active.current = controller;
      setReport(null);
      setResult(null);
      setError("");
      setLoading(true);
      try {
        const response = await fetch(
          intelligenceEnabled
            ? "/api/transactions/intelligence"
            : "/api/simulate",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              xdr,
              network: "TESTNET",
              ...(intelligenceEnabled && reviewedAccount
                ? { reviewedAccount: reviewedAccount }
                : {}),
            }),
            signal: AbortSignal.any([
              controller.signal,
              AbortSignal.timeout(45000),
            ]),
          },
        );
        const body: unknown = await response.json();
        if (controller.signal.aborted) return null;
        const intelligence = intelligenceEnabled
          ? intelligenceResponseSchema.safeParse(body)
          : null;
        const parsed = simulationResultSchema.safeParse(
          intelligenceEnabled && intelligence?.success
            ? intelligence.data.simulation
            : body,
        );
        if (intelligenceEnabled && !intelligence?.success)
          throw new Error(
            "Transaction intelligence is unavailable or invalid.",
          );
        if (!response.ok || !parsed.success)
          throw new Error(
            "Simulation evidence is unavailable or invalid. Check Testnet connectivity and retry.",
          );
        const data = parsed.data;
        if (
          expectedHash &&
          data.originalHash &&
          data.originalHash !== expectedHash
        )
          throw new Error(
            "The simulation response does not match the original transaction.",
          );
        if (data.validUntil && Date.parse(data.validUntil) <= Date.now())
          throw new Error(
            "STALE_SIMULATION: The returned evidence has already expired.",
          );
        if (intelligence?.success) {
          const next = intelligence.data.report;
          if (
            next.simulationId !== data.simulationId ||
            (expectedHash && next.transactionHash !== expectedHash) ||
            next.preparedTransactionHash !== (data.prepared?.hash ?? null) ||
            (reviewedAccount && next.reviewedAccount !== reviewedAccount)
          )
            throw new Error(
              "Intelligence report does not bind to this simulation or reviewed account.",
            );
          setReport(next);
        }
        setResult(data);
        return data;
      } catch (failure) {
        if (!controller.signal.aborted)
          setError(
            failure instanceof Error
              ? failure.message
              : "Simulation request failed.",
          );
        return null;
      } finally {
        if (active.current === controller) {
          active.current = null;
          setLoading(false);
        }
      }
    },
    [intelligenceEnabled, reviewedAccount],
  );
  return { result, report, loading, error, run, invalidate };
}
