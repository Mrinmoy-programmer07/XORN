import { classifyAddress } from "@/core/stellar/address";
import { WalletFailure, walletError } from "./errors";
import { isWalletTestnet } from "./network";
import type { WalletAdapter, WalletState } from "./types";
import type { WalletAccountResponse } from "./account";

export function emptyWallet(): WalletState {
  return {
    provider: "VARIAL",
    status: "INITIALIZING",
    authorized: false,
    address: null,
    network: null,
    networkStatus: "UNKNOWN",
    account: null,
    balanceStatus: "IDLE",
    fundingStatus: "UNKNOWN",
    lastRefreshed: null,
    error: null,
    notice: null,
    revision: 0,
    permissionPending: false,
    disconnectPending: false,
  };
}
export function createWalletSession(
  adapter: WalletAdapter,
  readAccount: (
    address: string,
    signal: AbortSignal,
  ) => Promise<WalletAccountResponse>,
  preference: { read: () => boolean; write: (enabled: boolean) => void },
) {
  let state = emptyWallet(),
    epoch = 0,
    wanted = false,
    disposed = false;
  let busy: Promise<void> | null = null,
    abort: AbortController | null = null;
  let disconnecting: Promise<void> | null = null;
  const listeners = new Set<() => void>();
  function publish(patch: Partial<WalletState>) {
    if (!disposed) {
      state = { ...state, ...patch };
      listeners.forEach((fn) => fn());
    }
  }
  function clear(
    status: WalletState["status"],
    error: WalletState["error"] = null,
  ) {
    const revision = state.revision + 1;
    publish({
      ...emptyWallet(),
      status,
      error,
      revision,
      permissionPending: state.permissionPending,
    });
  }
  async function snapshot() {
    if (!(await adapter.installed()))
      throw new WalletFailure("WALLET_NOT_INSTALLED");
    if (!(await adapter.allowed()))
      throw new WalletFailure("WALLET_NOT_AUTHORIZED");
    const network = await adapter.network();
    const address = await adapter.address();
    if (classifyAddress(address) !== "ACCOUNT")
      throw new WalletFailure("INVALID_WALLET_ADDRESS");
    const check = await adapter.network();
    if (check.passphrase !== network.passphrase)
      throw new WalletFailure("NETWORK_MISMATCH");
    return { address, network };
  }
  function run(connect: boolean) {
    if (busy || disconnecting || disposed)
      return busy ?? disconnecting ?? Promise.resolve();
    const version = ++epoch;
    abort?.abort();
    abort = new AbortController();
    const signal = abort.signal;
    const current = () => !disposed && version === epoch;
    publish({
      account: null,
      fundingStatus: "UNKNOWN",
      balanceStatus: "IDLE",
      lastRefreshed: null,
      error: null,
      notice: null,
      revision: state.revision + 1,
      ...(connect
        ? {
            status: "CONNECTING" as const,
            address: null,
            network: null,
            networkStatus: "UNKNOWN" as const,
            authorized: false,
          }
        : {}),
    });
    busy = (async () => {
      try {
        if (!(await adapter.installed()))
          throw new WalletFailure("WALLET_NOT_INSTALLED");
        if (!current()) return;
        if (connect) {
          publish({ permissionPending: true });
          let address: string;
          try {
            address = await adapter.requestAccess();
          } finally {
            publish({ permissionPending: false });
          }
          if (!current()) return;
          if (classifyAddress(address) !== "ACCOUNT")
            throw new WalletFailure("INVALID_WALLET_ADDRESS");
          wanted = true;
          preference.write(true);
        }
        if (!wanted) {
          clear("DISCONNECTED");
          return;
        }
        const session = await snapshot();
        if (!current()) return;
        const compatible = isWalletTestnet(session.network);
        publish({
          ...session,
          authorized: true,
          status: "CONNECTED",
          networkStatus: compatible ? "TESTNET" : "UNSUPPORTED_NETWORK",
          error: compatible
            ? null
            : new WalletFailure("UNSUPPORTED_WALLET_NETWORK").detail,
        });
        if (!compatible) return;
        publish({ balanceStatus: "LOADING" });
        try {
          const account = await readAccount(session.address, signal);
          if (!current()) return;
          const confirmed = await snapshot();
          if (!current()) return;
          if (
            session.address !== confirmed.address ||
            session.network.passphrase !== confirmed.network.passphrase
          ) {
            throw new WalletFailure(
              session.address !== confirmed.address
                ? "WALLET_ACCOUNT_CHANGED"
                : "WALLET_NETWORK_CHANGED",
            );
          }
          if (account.account.address !== session.address)
            throw new WalletFailure("BALANCE_FETCH_FAILED");
          publish({
            account,
            balanceStatus: "READY",
            fundingStatus: account.account.exists ? "FUNDED" : "UNFUNDED",
            lastRefreshed: account.retrievedAt,
            notice: account.account.exists
              ? null
              : new WalletFailure("ACCOUNT_NOT_FUNDED").message,
          });
        } catch (error) {
          if (!current()) return;
          if (
            error instanceof WalletFailure &&
            error.detail.code !== "BALANCE_FETCH_FAILED"
          )
            throw error;
          publish({
            account: null,
            balanceStatus: "ERROR",
            fundingStatus: "UNKNOWN",
            error: walletError(error, "BALANCE_FETCH_FAILED"),
          });
        }
      } catch (error) {
        if (!current()) return;
        const detail = walletError(error);
        if (
          [
            "WALLET_NOT_AUTHORIZED",
            "WALLET_CONNECTION_REJECTED",
            "WALLET_NOT_INSTALLED",
          ].includes(detail.code)
        ) {
          wanted = false;
          preference.write(false);
        }
        clear(
          detail.code === "WALLET_NOT_INSTALLED"
            ? "NOT_INSTALLED"
            : detail.code === "WALLET_LOCKED"
              ? "LOCKED"
              : detail.code === "WALLET_NOT_AUTHORIZED" ||
                  detail.code === "WALLET_CONNECTION_REJECTED"
                ? "DISCONNECTED"
                : "ERROR",
          detail,
        );
      }
    })().finally(() => {
      busy = null;
    });
    return busy;
  }
  return {
    getSnapshot: () => state,
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    start() {
      disposed = false;
      wanted = preference.read();
      const version = ++epoch;
      return busy
        ? busy.then(() => {
            if (version === epoch && !disposed) return run(false);
          })
        : run(false);
    },
    connect: () => run(true),
    refresh: () => run(false),
    refreshBalances: () => run(false),
    retryConnection: () => run(true),
    shouldRefresh: () => wanted && !disposed,
    disconnect() {
      if (disconnecting) return disconnecting;
      ++epoch;
      wanted = false;
      preference.write(false);
      abort?.abort();
      clear("DISCONNECTED");
      publish({ disconnectPending: true });
      const version = epoch;
      disconnecting = (async () => {
        try {
          await adapter.disconnect();
        } catch {
          if (version === epoch)
            publish({
              notice:
                "Disconnected from XORN. Varial permission revocation could not be confirmed; review connected apps in the extension.",
            });
        }
      })().finally(() => {
        disconnecting = null;
        publish({ disconnectPending: false });
      });
      return disconnecting;
    },
    dispose() {
      disposed = true;
      ++epoch;
      abort?.abort();
      listeners.clear();
    },
  };
}
