import type { WalletState } from "@/core/wallet/types";

export type WalletTone = "ok" | "alarm" | "idle";

/**
 * One plain-language reading of the Varial session, shared by the header
 * control and the sidebar panel so they never disagree. Presentation only.
 */
export function walletStatus(state: WalletState): {
  label: string;
  tone: WalletTone;
} {
  const connected = state.status === "CONNECTED" && !!state.address;
  if (connected) {
    return state.networkStatus === "TESTNET"
      ? { label: "Connected", tone: "ok" }
      : { label: "Wrong network", tone: "alarm" };
  }
  switch (state.status) {
    case "INITIALIZING":
      return { label: "Checking for Varial", tone: "idle" };
    case "NOT_INSTALLED":
      return { label: "Varial not found", tone: "alarm" };
    case "LOCKED":
      return { label: "Varial is locked", tone: "idle" };
    case "CONNECTING":
      return { label: "Waiting for approval", tone: "idle" };
    case "ERROR":
      return { label: "Connection problem", tone: "alarm" };
    default:
      return { label: "Not connected", tone: "idle" };
  }
}
