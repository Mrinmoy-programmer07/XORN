import type { WalletAccountResponse } from "./account";

export type WalletErrorCode =
  | "WALLET_NOT_INSTALLED"
  | "WALLET_NOT_AUTHORIZED"
  | "WALLET_CONNECTION_REJECTED"
  | "WALLET_SIGNATURE_REJECTED"
  | "WALLET_CONNECTION_FAILED"
  | "WALLET_LOCKED"
  | "WALLET_DISCONNECTED"
  | "INVALID_WALLET_ADDRESS"
  | "UNSUPPORTED_WALLET_NETWORK"
  | "NETWORK_MISMATCH"
  | "WALLET_API_UNAVAILABLE"
  | "WALLET_ACCOUNT_CHANGED"
  | "WALLET_NETWORK_CHANGED"
  | "BALANCE_FETCH_FAILED"
  | "ACCOUNT_NOT_FUNDED";
export interface WalletError {
  code: WalletErrorCode;
  message: string;
  retryable: boolean;
  action: string;
}
export interface WalletNetwork {
  name: string;
  passphrase: string;
}
export interface SigningReviewGuard {
  /** Trusted fresh preflight, after asynchronous wallet reads and before the popup. */
  beforeRequest(): Promise<void>;
  /** Reject invalidated sessions/reviews, including expiry during wallet approval. */
  assertCurrent(): void;
}
export interface WalletAdapter {
  installed(): Promise<boolean>;
  allowed(): Promise<boolean>;
  requestAccess(): Promise<string>;
  address(): Promise<string>;
  network(): Promise<WalletNetwork>;
  disconnect(): Promise<void>;
  watchChanges?(onChange: () => void): Promise<() => void>;
  /** Explicit user-confirmed envelope signing only; never submission. */
  signTransaction?(
    preparedXdr: string,
    address: string,
    review: SigningReviewGuard,
  ): Promise<string>;
}
export interface WalletState {
  provider: "VARIAL";
  status:
    | "INITIALIZING"
    | "NOT_INSTALLED"
    | "DISCONNECTED"
    | "CONNECTING"
    | "CONNECTED"
    | "LOCKED"
    | "ERROR";
  authorized: boolean;
  address: string | null;
  network: WalletNetwork | null;
  networkStatus: "UNKNOWN" | "TESTNET" | "UNSUPPORTED_NETWORK";
  account: WalletAccountResponse | null;
  balanceStatus: "IDLE" | "LOADING" | "READY" | "ERROR";
  fundingStatus: "UNKNOWN" | "FUNDED" | "UNFUNDED";
  lastRefreshed: string | null;
  error: WalletError | null;
  notice: string | null;
  revision: number;
  permissionPending: boolean;
  disconnectPending: boolean;
}
