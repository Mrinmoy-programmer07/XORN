import type { WalletError, WalletErrorCode } from "./types";

const messages: Record<WalletErrorCode, [string, string]> = {
  WALLET_SIGNATURE_REJECTED: [
    "The wallet signature request was declined.",
    "Nothing was submitted. Review again when you are ready.",
  ],
  WALLET_NOT_INSTALLED: [
    "Varial is not available in this browser.",
    "Install the desktop extension, then retry detection.",
  ],
  WALLET_NOT_AUTHORIZED: [
    "XORN does not have access to this wallet account.",
    "Connect Varial again when you are ready.",
  ],
  WALLET_CONNECTION_REJECTED: [
    "The wallet connection request was declined.",
    "Select Connect Wallet to try again.",
  ],
  WALLET_CONNECTION_FAILED: [
    "The wallet connection could not be completed.",
    "Check Varial, then retry.",
  ],
  WALLET_LOCKED: [
    "Varial is locked.",
    "Unlock Varial, then refresh the connection.",
  ],
  WALLET_DISCONNECTED: [
    "The local XORN wallet session is disconnected.",
    "Connect Varial to begin a new session.",
  ],
  INVALID_WALLET_ADDRESS: [
    "Varial did not return a valid standard Stellar account.",
    "Select a supported account in Varial and retry.",
  ],
  UNSUPPORTED_WALLET_NETWORK: [
    "This wallet network is not supported by XORN.",
    "Switch Varial to Stellar Testnet, then refresh.",
  ],
  NETWORK_MISMATCH: [
    "The wallet network changed during refresh.",
    "Check the selected account and Testnet network, then refresh.",
  ],
  WALLET_API_UNAVAILABLE: [
    "Varial did not respond correctly or in time.",
    "Check the extension and close any pending request before retrying.",
  ],
  WALLET_ACCOUNT_CHANGED: [
    "The wallet account changed.",
    "Refresh to load the current account.",
  ],
  WALLET_NETWORK_CHANGED: [
    "The wallet network changed.",
    "Refresh after selecting Stellar Testnet.",
  ],
  BALANCE_FETCH_FAILED: [
    "Account balances are unavailable.",
    "Refresh balances to retry. Unknown balances are not zero.",
  ],
  ACCOUNT_NOT_FUNDED: [
    "This account has not been funded on Stellar Testnet.",
    "Use the official Stellar Testnet tools to fund it, then refresh.",
  ],
};
export class WalletFailure extends Error {
  readonly detail: WalletError;
  constructor(code: WalletErrorCode) {
    const [message, action] = messages[code];
    super(message);
    this.detail = {
      code,
      message,
      action,
      retryable: code !== "INVALID_WALLET_ADDRESS",
    };
  }
}
export function walletError(
  error: unknown,
  fallback: WalletErrorCode = "WALLET_CONNECTION_FAILED",
): WalletError {
  return error instanceof WalletFailure
    ? error.detail
    : new WalletFailure(fallback).detail;
}
