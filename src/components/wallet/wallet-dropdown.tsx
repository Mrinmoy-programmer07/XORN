"use client";
import { useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { Wallet, ChevronDown, X } from "lucide-react";
import { useWallet } from "@/providers/wallet-provider";
import { ConnectWalletButton } from "./connect-wallet-button";
import { WalletNetworkWarning } from "./wallet-network-warning";
import { WalletBalanceCard } from "./wallet-balance-card";
import { WalletStatus } from "./wallet-status";
export function WalletDropdown() {
  const { state, disconnect, refresh } = useWallet();
  const [copy, setCopy] = useState("");
  const address = state.address;
  const connected = state.status === "CONNECTED" && !!address;
  return (
    <div className="wallet-entry wallet-control">
      <Popover.Root>
        {connected ? (
          <Popover.Trigger className="wallet-action">
            <Wallet size={17} aria-hidden="true" />
            Varial · {address.slice(0, 4)}…{address.slice(-4)}
            <ChevronDown size={14} aria-hidden="true" />
          </Popover.Trigger>
        ) : (
          <div className="wallet-entry-actions">
            <ConnectWalletButton />
            <Popover.Trigger
              className="wallet-text-action"
              aria-label="Wallet connection details"
            >
              Details
            </Popover.Trigger>
          </div>
        )}
        <span className="wallet-connection-label">
          {connected
            ? state.networkStatus === "TESTNET"
              ? "Connected · Stellar Testnet"
              : "Connected · Unsupported network"
            : state.error
              ? state.error.message
              : "Varial desktop extension"}
        </span>
        <Popover.Portal>
          <Popover.Positioner
            sideOffset={12}
            align="end"
            className="wallet-positioner"
          >
            <Popover.Popup className="wallet-popup">
              <div className="wallet-popup-heading">
                <Popover.Title>Varial wallet</Popover.Title>
                <Popover.Close
                  className="wallet-close"
                  aria-label="Close wallet details"
                >
                  <X size={18} aria-hidden="true" />
                </Popover.Close>
              </div>
              <Popover.Description>
                Public account access. No signing or submission.
              </Popover.Description>
              <WalletStatus />
              <WalletNetworkWarning />
              {connected && (
                <>
                  <p>
                    Connected ·{" "}
                    {state.networkStatus === "TESTNET"
                      ? "Stellar Testnet"
                      : "Unsupported network"}
                  </p>
                  <p className="wallet-address">{address}</p>
                  <button
                    className="wallet-text-action"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(address);
                        setCopy("Address copied.");
                      } catch {
                        setCopy(
                          "Copy failed. Select the full address above to copy manually.",
                        );
                      }
                    }}
                  >
                    Copy address
                  </button>
                  <p role="status">{copy}</p>
                  <WalletBalanceCard />
                </>
              )}
              {state.status === "CONNECTING" && (
                <p role="status">
                  Complete the public-account permission request in Varial.
                  Close it there to cancel.
                </p>
              )}
              <div className="wallet-actions">
                {connected ||
                state.status === "LOCKED" ||
                state.status === "ERROR" ? (
                  <button
                    className="wallet-action"
                    onClick={() => void refresh()}
                    disabled={state.balanceStatus === "LOADING"}
                  >
                    Refresh connection
                  </button>
                ) : null}
                <button
                  className="wallet-text-action"
                  onClick={() => void disconnect()}
                >
                  Disconnect Wallet
                </button>
              </div>
              <p className="wallet-fine-print">
                Disconnect clears XORN immediately. Extension permission
                revocation applies only to the active account and network.
              </p>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
