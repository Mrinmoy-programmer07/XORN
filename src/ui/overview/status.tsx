"use client";

import Link from "next/link";
import { useWallet } from "@/providers/wallet-provider";
import { fromBaseUnits } from "@/utils/amount";
import { LoadingValue } from "@/ui/components/loading-value";
import { usePulse } from "./pulse-context";

/** Live connection and readiness facts for the visitor's own session. */
export function Status() {
  const { state } = useWallet();
  const pulse = usePulse();
  const account = state.account?.account;
  const native = account?.exists
    ? account.balances.find((balance) => balance.asset.kind === "NATIVE")
    : undefined;
  const connected = state.status === "CONNECTED" && !!state.address;

  return (
    <section className="px-status" aria-labelledby="status-title">
      <div className="px-section-head">
        <p className="px-kicker" aria-hidden="true">
          <span className="px-num">06</span>
        </p>
        <h2 id="status-title" className="px-h2">
          Your Testnet workspace
        </h2>
      </div>
      <dl className="px-status-grid">
        <div>
          <dt>Varial</dt>
          <dd>
            {connected ? (
              state.networkStatus === "TESTNET" ? (
                "Connected on Stellar Testnet"
              ) : (
                <span className="px-alarm-text">
                  Connected on an unsupported network
                </span>
              )
            ) : state.status === "INITIALIZING" ? (
              <LoadingValue label="Checking Varial" />
            ) : (
              "Not connected"
            )}
          </dd>
        </div>
        <div>
          <dt>Account</dt>
          <dd className={state.address ? "px-num px-break" : undefined}>
            {state.address ?? "None shared"}
          </dd>
        </div>
        <div>
          <dt>XLM balance</dt>
          <dd className={native ? "px-num" : undefined}>
            {!connected ? (
              "Connect to read"
            ) : state.balanceStatus === "LOADING" ? (
              <LoadingValue label="Retrieving balance" width="10ch" />
            ) : !account ? (
              "Unavailable; no amount assumed"
            ) : !account.exists ? (
              "Not funded on Testnet"
            ) : native ? (
              `${fromBaseUnits(native.total, 7)} XLM`
            ) : (
              "No native balance"
            )}
          </dd>
        </div>
        <div>
          <dt>Testnet RPC</dt>
          <dd role="status">
            {pulse.status === "LIVE" ? (
              pulse.networkVerified ? (
                "Verified Testnet identity"
              ) : (
                "Reachable, identity unverified"
              )
            ) : pulse.status === "CHECKING" ? (
              <LoadingValue label="Checking Testnet RPC" width="12ch" />
            ) : (
              <span className="px-alarm-text">
                Unavailable. Execution stays blocked.
              </span>
            )}
          </dd>
        </div>
      </dl>
      <p className="px-quiet">
        Every transfer still needs its own fresh, eligible review.{" "}
        <Link href="/activity" className="px-link">
          View local activity
        </Link>
      </p>
    </section>
  );
}
