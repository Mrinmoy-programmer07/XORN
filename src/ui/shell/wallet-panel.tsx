"use client";

import { Wallet } from "lucide-react";
import { useWallet } from "@/providers/wallet-provider";
import { fromBaseUnits } from "@/utils/amount";
import { walletStatus } from "./wallet-status";

function short(address: string) {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

/**
 * Always-visible wallet summary in the sidebar: what XORN knows about the
 * Varial session right now. Public-account facts only; nothing here signs.
 */
export function WalletPanel() {
  const { state, connect } = useWallet();
  const connected = state.status === "CONNECTED" && !!state.address;
  const account = state.account?.account;
  const native = account?.exists
    ? account.balances.find((balance) => balance.asset.kind === "NATIVE")
    : undefined;
  const busy =
    state.permissionPending ||
    state.disconnectPending ||
    state.status === "CONNECTING" ||
    state.status === "INITIALIZING";

  const { label: status, tone } = walletStatus(state);

  return (
    <section className="px-wallet-panel" aria-labelledby="wallet-panel-title">
      <h2 id="wallet-panel-title" className="px-wallet-panel-title">
        <Wallet size={16} aria-hidden="true" />
        Varial wallet
      </h2>
      <p className="px-wallet-panel-status" role="status">
        <span className="px-dot" data-state={tone} aria-hidden="true" />
        {status}
      </p>
      {connected ? (
        <dl className="px-wallet-panel-facts">
          <div>
            <dt>Account</dt>
            <dd className="px-num" title={state.address ?? undefined}>
              {short(state.address!)}
            </dd>
          </div>
          <div>
            <dt>Balance</dt>
            <dd className="px-num">
              {state.balanceStatus === "LOADING"
                ? "Reading…"
                : native
                  ? `${fromBaseUnits(native.total, 7)} XLM`
                  : account && !account.exists
                    ? "Not funded"
                    : "Unavailable"}
            </dd>
          </div>
        </dl>
      ) : (
        <>
          <p className="px-wallet-panel-note">
            {state.status === "NOT_INSTALLED"
              ? "Install the Varial extension, then connect. Inspector and Playground work without a wallet."
              : "Shares your public account only. XORN never asks for keys."}
          </p>
          <button
            type="button"
            className="px-button px-button-line px-button-sm"
            disabled={busy}
            onClick={() => void connect()}
          >
            {state.status === "INITIALIZING" ? "Checking…" : "Connect"}
          </button>
        </>
      )}
    </section>
  );
}
