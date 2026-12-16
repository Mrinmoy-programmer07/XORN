"use client";
import { useWallet } from "@/providers/wallet-provider";
export function WalletStatus() {
  const { state, refresh } = useWallet();
  return (
    <div className="wallet-feedback" aria-live="polite">
      {state.permissionPending && (
        <p>
          Finish or close the pending request in Varial before connecting again.
        </p>
      )}
      {state.error && (
        <p className="wallet-warning" role="alert">
          {state.error.message} {state.error.action}
        </p>
      )}
      {state.notice && <p role="status">{state.notice}</p>}
      {state.status === "NOT_INSTALLED" && (
        <p>
          <a href="https://varialwallet.com/" target="_blank" rel="noreferrer">
            Install Varial
          </a>{" "}
          for a desktop browser, then{" "}
          <button className="wallet-text-action" onClick={() => void refresh()}>
            Retry detection
          </button>
          .
        </p>
      )}
    </div>
  );
}
