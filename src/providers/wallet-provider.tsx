"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { createVarialAdapter } from "@/core/wallet/varial";
import { createWalletSession, emptyWallet } from "@/core/wallet/session";
import { walletAccountResponseSchema } from "@/core/wallet/account";
import { WalletFailure } from "@/core/wallet/errors";
import type { WalletAdapter } from "@/core/wallet/types";

const initial = emptyWallet();
type Session = ReturnType<typeof createWalletSession>;
const WalletContext = createContext<Session | null>(null);
const preference = {
  read: () => {
    try {
      return sessionStorage.getItem("xorn.wallet.restore") !== "off";
    } catch {
      return true;
    }
  },
  write: (enabled: boolean) => {
    try {
      sessionStorage.setItem("xorn.wallet.restore", enabled ? "on" : "off");
    } catch {
      /* Session still works without storage. */
    }
  },
};
export async function fetchWalletAccount(address: string, signal: AbortSignal) {
  const response = await fetch(
    `/api/stellar/account?address=${encodeURIComponent(address)}`,
    {
      signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
      cache: "no-store",
    },
  );
  if (!response.ok) throw new WalletFailure("BALANCE_FETCH_FAILED");
  const value = walletAccountResponseSchema.safeParse(await response.json());
  if (!value.success || value.data.account.address !== address)
    throw new WalletFailure("BALANCE_FETCH_FAILED");
  return value.data;
}
export function WalletProvider({
  children,
  adapter,
  accountReader = fetchWalletAccount,
}: {
  children: React.ReactNode;
  adapter?: WalletAdapter;
  accountReader?: typeof fetchWalletAccount;
}) {
  const [walletAdapter] = useState(() => adapter ?? createVarialAdapter());
  const [session] = useState(() =>
    createWalletSession(walletAdapter, accountReader, preference),
  );
  useEffect(() => {
    void session.start();
    let disposed = false,
      starting = false,
      stopWatcher: (() => void) | null = null;
    function syncWatcher() {
      const enabled =
        document.visibilityState === "visible" &&
        session.getSnapshot().status === "CONNECTED" &&
        session.getSnapshot().authorized;
      if (!enabled) {
        stopWatcher?.();
        stopWatcher = null;
        return;
      }
      if (!walletAdapter.watchChanges || starting || stopWatcher) return;
      starting = true;
      void walletAdapter
        .watchChanges(() => {
          if (!disposed && session.shouldRefresh()) void session.refresh();
        })
        .then((stop) => {
          starting = false;
          if (
            disposed ||
            document.visibilityState !== "visible" ||
            session.getSnapshot().status !== "CONNECTED"
          )
            stop();
          else stopWatcher = stop;
        })
        .catch(() => {
          starting = false;
        });
    }
    const unsubscribe = session.subscribe(syncWatcher);
    const refresh = () => {
      if (document.visibilityState === "visible" && session.shouldRefresh())
        void session.refresh();
      syncWatcher();
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    const timer = setInterval(refresh, 30000);
    return () => {
      disposed = true;
      unsubscribe();
      stopWatcher?.();
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
      session.dispose();
    };
  }, [session, walletAdapter]);
  return (
    <WalletContext.Provider value={session}>{children}</WalletContext.Provider>
  );
}
export function useWallet() {
  const session = useContext(WalletContext);
  if (!session) throw new Error("useWallet requires WalletProvider");
  const state = useSyncExternalStore(
    session.subscribe,
    session.getSnapshot,
    () => initial,
  );
  return {
    state,
    getSnapshot: session.getSnapshot,
    connect: session.connect,
    disconnect: session.disconnect,
    refresh: session.refresh,
    refreshBalances: session.refreshBalances,
    retryConnection: session.retryConnection,
  };
}
