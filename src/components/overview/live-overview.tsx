"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { z } from "zod";
import { apiRequest } from "@/lib/api-client";
import { useWallet } from "@/providers/wallet-provider";
import { WalletBalanceCard } from "@/components/wallet/wallet-balance-card";
import { ActivityList } from "@/components/activity/activity-list";
const schema = z.object({
  networkVerified: z.boolean(),
  securityEngine: z.object({ ready: z.boolean() }),
  reviewArtifacts: z.object({ configured: z.boolean() }),
});
export function LiveOverview() {
  const { state } = useWallet();
  const [health, setHealth] = useState(
    "Checking verified Testnet RPC and review configuration...",
  );
  useEffect(() => {
    const controller = new AbortController();
    void apiRequest("/api/stellar/health", schema, {
      signal: controller.signal,
      timeoutMs: 25000,
    })
      .then((value) => {
        if (!controller.signal.aborted)
          setHealth(
            `RPC identity: ${value.networkVerified ? "verified Testnet" : "unverified"}. Deterministic engine: ${value.securityEngine.ready ? "available" : "unavailable"}. Authenticated review issuance: ${value.reviewArtifacts.configured ? "configured" : "unavailable; server key required"}. Each transfer still needs a fresh eligible review.`,
          );
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setHealth(
            "RPC readiness unavailable. Execution remains blocked until fresh Testnet evidence is verified.",
          );
      });
    return () => controller.abort();
  }, []);
  return (
    <section className="live-overview">
      <h2 className="page-title">Your Testnet workspace</h2>
      <div className="overview-status">
        <div>
          <h2>Connection and readiness</h2>
          <p>
            Varial: {state.status} · {state.networkStatus}
          </p>
          {state.address && <p className="wallet-address">{state.address}</p>}
          <p role="status">{health}</p>
          <div className="actions">
            <Link className="wallet-action" href="/transactions">
              Create secure transaction
            </Link>
            <Link href="/inspector">Open wallet-free Inspector</Link>
            <Link href="/playground">Explore Security Playground</Link>
          </div>
        </div>
        <WalletBalanceCard />
      </div>
      <h2>Recent local activity</h2>
      <ActivityList />
    </section>
  );
}
