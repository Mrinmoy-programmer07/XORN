"use client";
import { useState } from "react";
import { useWallet } from "@/providers/wallet-provider";
import {
  usePolicyPreferences,
  savePolicyPreferences,
} from "@/hooks/use-policy-preferences";
import { nativeContractId } from "@/core/transactions/input";
import { ActivityList } from "@/components/activity/activity-list";
import { SecurityRegistry } from "@/components/registry/security-registry";
export function SettingsWorkspace() {
  const policy = usePolicyPreferences(),
    wallet = useWallet();
  const [notice, setNotice] = useState("");
  return (
    <div className="page-content">
      <h1 className="page-title">Settings</h1>
      <section className="execution-panel">
        <h2>Stellar Testnet only</h2>
        <p>
          RPC https://soroban-testnet.stellar.org · Horizon
          https://horizon-testnet.stellar.org. The server verifies RPC identity
          and enforces the official Testnet passphrase. No other network can
          execute.
        </p>
        <h3>Supported asset</h3>
        <p>Native XLM Stellar Asset Contract · 7 decimals</p>
        <p className="wallet-address">{nativeContractId()}</p>
        <p>
          Contract executable and metadata are verified from the network for
          each review.
        </p>
      </section>
      <section className="execution-panel transaction-form">
        <h2>Restrictive security policy</h2>
        <p>
          These session preferences apply to new reviews. Changing a preference
          invalidates the current draft. Mandatory integrity and evidence
          requirements cannot be disabled.
        </p>
        <label htmlFor="review-age">Maximum review age</label>
        <select
          id="review-age"
          value={policy.maximumAgeMs ?? 60000}
          onChange={(event) =>
            savePolicyPreferences({
              ...policy,
              maximumAgeMs: Number(event.target.value),
            })
          }
        >
          <option value={60000}>60 seconds</option>
          <option value={30000}>30 seconds</option>
        </select>
        <label htmlFor="review-drift">Maximum ledger drift</label>
        <select
          id="review-drift"
          value={policy.maximumLedgerDrift ?? 12}
          onChange={(event) =>
            savePolicyPreferences({
              ...policy,
              maximumLedgerDrift: Number(event.target.value),
            })
          }
        >
          <option value={12}>12 ledgers</option>
          <option value={6}>6 ledgers</option>
        </select>
        <p>
          Expiry never renews during signing. If a wallet approval takes too
          long, review again.
        </p>
      </section>
      <section className="execution-panel">
        <h2>Wallet connection preference</h2>
        <p>
          Restore an already permitted public-account connection on the next
          reload of this tab. This never restores a signed payload or approves
          execution.
        </p>
        <button
          onClick={() => {
            try {
              sessionStorage.setItem("xorn.wallet.restore", "on");
              setNotice("Connection restoration enabled for this tab.");
            } catch {
              setNotice("Session storage is unavailable.");
            }
          }}
        >
          Enable restoration
        </button>
        <button
          onClick={() => {
            try {
              sessionStorage.setItem("xorn.wallet.restore", "off");
              setNotice("Connection restoration disabled for this tab.");
            } catch {
              setNotice("Session storage is unavailable.");
            }
          }}
        >
          Disable restoration
        </button>
        <p>Current wallet: {wallet.state.status}</p>
        {notice && <p role="status">{notice}</p>}
      </section>
      <SecurityRegistry />
      <h2>Local activity management</h2>
      <ActivityList />
    </div>
  );
}
