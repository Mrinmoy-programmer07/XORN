"use client";

import { useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { ChevronDown, LoaderCircle, Wallet } from "lucide-react";
import { useWallet } from "@/providers/wallet-provider";
import { fromBaseUnits } from "@/utils/amount";
import { walletStatus } from "./wallet-status";

function short(address: string) {
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
}

/** Global Varial control: public-account access only, never signing. */
export function WalletControl() {
  const { state, connect, disconnect, refresh } = useWallet();
  const [notice, setNotice] = useState("");
  const address = state.address;
  const connected = state.status === "CONNECTED" && !!address;
  const busy =
    state.permissionPending ||
    state.disconnectPending ||
    state.status === "CONNECTING" ||
    state.status === "INITIALIZING";
  const account = state.account?.account;
  const native = account?.exists
    ? account.balances.find((balance) => balance.asset.kind === "NATIVE")
    : undefined;
  const status = walletStatus(state);
  const canDisconnect =
    connected ||
    state.authorized ||
    state.status === "LOCKED" ||
    state.status === "ERROR";

  return (
    <div className="px-wallet">
      <Popover.Root>
        {connected ? (
          <Popover.Trigger
            className="px-wallet-chip"
            aria-label={`Varial · ${short(address)} · ${status.label}. Wallet details`}
          >
            <Wallet size={16} aria-hidden="true" />
            <span
              className="px-dot"
              data-state={state.networkStatus === "TESTNET" ? "ok" : "alarm"}
              aria-hidden="true"
            />
            <span className="px-num">{short(address)}</span>
            <span className="px-wallet-details-label">Details</span>
            <ChevronDown size={14} aria-hidden="true" />
          </Popover.Trigger>
        ) : (
          <div className="px-split" role="group" aria-label="Varial wallet">
            <button
              type="button"
              className="px-button px-button-ink px-button-sm px-wallet-connect"
              disabled={busy}
              aria-busy={busy || undefined}
              onClick={() => void connect()}
            >
              {busy ? (
                <LoaderCircle
                  size={16}
                  className="px-spin"
                  aria-hidden="true"
                />
              ) : (
                <Wallet size={16} aria-hidden="true" />
              )}
              {state.status === "INITIALIZING"
                ? "Checking Varial…"
                : busy
                  ? "Connecting…"
                  : "Connect Wallet"}
            </button>
            <Popover.Trigger
              className="px-button px-button-ink px-button-sm px-wallet-more"
              aria-label="Wallet connection details"
              title={`Wallet details: ${status.label}`}
            >
              <span
                className="px-dot"
                data-state={status.tone}
                aria-hidden="true"
              />
              <span className="px-wallet-details-label">Details</span>
              <ChevronDown size={16} aria-hidden="true" />
            </Popover.Trigger>
          </div>
        )}
        <Popover.Portal>
          <Popover.Positioner
            sideOffset={10}
            align="end"
            className="px-pop-pos"
          >
            <Popover.Popup className="px-pop">
              <div className="px-pop-head">
                <Popover.Title className="px-pop-title">
                  Varial wallet
                </Popover.Title>
                <Popover.Close
                  className="px-pop-close"
                  aria-label="Close wallet details"
                >
                  Close
                </Popover.Close>
              </div>
              <Popover.Description className="px-quiet">
                Public account access. No signing or submission here.
              </Popover.Description>
              <dl className="px-facts">
                <div>
                  <dt>Status</dt>
                  <dd className="px-pop-status">
                    <span
                      className="px-dot"
                      data-state={status.tone}
                      aria-hidden="true"
                    />
                    {status.label}
                  </dd>
                </div>
                <div>
                  <dt>Network</dt>
                  <dd>
                    {state.networkStatus === "TESTNET"
                      ? "Stellar Testnet"
                      : state.networkStatus === "UNSUPPORTED_NETWORK"
                        ? "Unsupported network. Switch Varial to Testnet."
                        : "Not checked"}
                  </dd>
                </div>
                {connected && (
                  <div>
                    <dt>Account</dt>
                    <dd className="px-num px-break">{address}</dd>
                  </div>
                )}
                {connected && (
                  <div>
                    <dt>XLM balance</dt>
                    <dd className={native ? "px-num" : undefined}>
                      {state.balanceStatus === "LOADING"
                        ? "Retrieving…"
                        : !account
                          ? "Unavailable; no amount assumed"
                          : !account.exists
                            ? "Account not funded on Testnet"
                            : native
                              ? `${fromBaseUnits(native.total, 7)} XLM`
                              : "No native balance"}
                    </dd>
                  </div>
                )}
              </dl>
              {state.error && (
                <p className="px-alarm-text">{state.error.message}</p>
              )}
              {state.status === "NOT_INSTALLED" && (
                <p className="px-quiet">
                  <a
                    href="https://varialwallet.com/"
                    target="_blank"
                    rel="noreferrer"
                    className="px-link"
                  >
                    Install Varial
                  </a>{" "}
                  for a desktop browser, then retry detection. Inspector and
                  Playground work without a wallet.
                </p>
              )}
              {state.status === "CONNECTING" && (
                <p role="status" className="px-quiet">
                  Approve the public-account request in Varial. Close it there
                  to cancel.
                </p>
              )}
              <div className="px-pop-actions">
                {!connected && state.status !== "NOT_INSTALLED" && (
                  <button
                    type="button"
                    className="px-button px-button-ink px-button-sm"
                    disabled={busy}
                    onClick={() => void connect()}
                  >
                    Connect Wallet
                  </button>
                )}
                {state.status === "NOT_INSTALLED" && (
                  <button
                    type="button"
                    className="px-button px-button-line px-button-sm"
                    onClick={() => void refresh()}
                  >
                    Retry detection
                  </button>
                )}
                {connected && (
                  <button
                    type="button"
                    className="px-button px-button-line px-button-sm"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(address);
                        setNotice("Address copied.");
                      } catch {
                        setNotice(
                          "Copy failed. Select the address above to copy it.",
                        );
                      }
                    }}
                  >
                    Copy address
                  </button>
                )}
                {(connected ||
                  state.status === "LOCKED" ||
                  state.status === "ERROR") && (
                  <button
                    type="button"
                    className="px-button px-button-line px-button-sm"
                    disabled={state.balanceStatus === "LOADING"}
                    onClick={() => void refresh()}
                  >
                    Refresh connection
                  </button>
                )}
                {canDisconnect && (
                  <button
                    type="button"
                    className="px-button px-button-text px-button-sm"
                    onClick={() => void disconnect()}
                  >
                    Disconnect Wallet
                  </button>
                )}
              </div>
              <p role="status" className="px-quiet">
                {notice}
              </p>
              {canDisconnect && (
                <p className="px-fine">
                  Disconnect clears XORN immediately. Extension permission
                  revocation applies only to the active account and network.
                </p>
              )}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
