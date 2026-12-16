"use client";
import { Wallet } from "lucide-react";
import { useWallet } from "@/providers/wallet-provider";
export function ConnectWalletButton({
  label = "Connect Wallet",
}: {
  label?: string;
}) {
  const { state, connect } = useWallet();
  return (
    <button
      className="wallet-action"
      type="button"
      disabled={
        state.permissionPending ||
        state.disconnectPending ||
        state.status === "CONNECTING" ||
        state.status === "INITIALIZING"
      }
      onClick={() => void connect()}
    >
      <Wallet size={17} aria-hidden="true" />
      {state.status === "INITIALIZING"
        ? "Checking Varial…"
        : state.permissionPending || state.status === "CONNECTING"
          ? "Connecting to Varial…"
          : label}
    </button>
  );
}
