"use client";
import { useWallet } from "@/providers/wallet-provider";
export function WalletNetworkWarning() {
  const { state } = useWallet();
  if (state.networkStatus !== "UNSUPPORTED_NETWORK") return null;
  return (
    <p className="wallet-warning" role="alert">
      Unsupported wallet network. Switch Varial to Stellar Testnet, then refresh
      the connection. Balance reads are paused.
    </p>
  );
}
