import { z } from "zod";
import { WalletFailure } from "./errors";
import type { WalletAdapter } from "./types";

type VarialSdk = Pick<
  typeof import("@stellar/varial-sdk"),
  | "isConnected"
  | "isAllowed"
  | "requestAccess"
  | "getAddress"
  | "getNetworkDetails"
  | "disconnect"
> & {
  WatchWalletChanges?: typeof import("@stellar/varial-sdk").WatchWalletChanges;
};
const failure = z.object({ error: z.unknown().optional() });
// Verified in SDK 7.0.0 source-map: -4 declined; -1 is shared by locked/internal errors.
const sdkError = z.object({ code: z.number(), message: z.string() });
function unwrap<T>(schema: z.ZodType<T>, value: unknown): T {
  const envelope = failure.safeParse(value);
  if (!envelope.success) throw new WalletFailure("WALLET_API_UNAVAILABLE");
  if (envelope.data.error !== undefined) {
    const error = sdkError.safeParse(envelope.data.error);
    if (error.success && error.data.code === -4)
      throw new WalletFailure("WALLET_CONNECTION_REJECTED");
    if (
      error.success &&
      error.data.code === -1 &&
      error.data.message ===
        "The wallet is locked. Unlock Varial and try again."
    )
      throw new WalletFailure("WALLET_LOCKED");
    throw new WalletFailure("WALLET_API_UNAVAILABLE");
  }
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new WalletFailure("WALLET_API_UNAVAILABLE");
  return parsed.data;
}
async function deadline<T>(request: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      request,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new WalletFailure("WALLET_API_UNAVAILABLE")),
          8000,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
export function createVarialAdapter(
  load: () => Promise<VarialSdk> = () => import("@stellar/varial-sdk"),
): WalletAdapter {
  async function sdk() {
    if (typeof window === "undefined")
      throw new WalletFailure("WALLET_API_UNAVAILABLE");
    return load();
  }
  // Keep a pending permission request locked until the extension actually settles.
  let access: Promise<string> | null = null;
  return {
    async installed() {
      const api = await sdk();
      return unwrap(
        z.object({ isConnected: z.boolean() }),
        await deadline(api.isConnected()),
      ).isConnected;
    },
    async allowed() {
      const api = await sdk();
      return unwrap(
        z.object({ isAllowed: z.boolean() }),
        await deadline(api.isAllowed()),
      ).isAllowed;
    },
    requestAccess() {
      if (access) return access;
      access = (async () => {
        const api = await sdk();
        return unwrap(
          z.object({ address: z.string().max(128) }),
          await api.requestAccess(),
        ).address;
      })().finally(() => {
        access = null;
      });
      return access;
    },
    async address() {
      const api = await sdk();
      return unwrap(
        z.object({ address: z.string().max(128) }),
        await deadline(api.getAddress()),
      ).address;
    },
    async network() {
      const api = await sdk();
      const value = unwrap(
        z.object({
          network: z.string().max(128),
          networkPassphrase: z.string().max(256),
        }),
        await deadline(api.getNetworkDetails()),
      );
      return { name: value.network, passphrase: value.networkPassphrase };
    },
    async disconnect() {
      const api = await sdk();
      unwrap(z.object({}), await deadline(api.disconnect()));
    },
    async watchChanges(onChange) {
      const api = await sdk();
      if (!api.WatchWalletChanges) return () => {};
      const watcher = new api.WatchWalletChanges(60000);
      let active = true,
        last: string | undefined;
      const result = watcher.watch((value) => {
        if (!active) return;
        const fingerprint = JSON.stringify([
          value.address,
          value.networkPassphrase,
          !!value.error,
        ]);
        if (last !== undefined && fingerprint !== last) onChange();
        last = fingerprint;
      });
      try {
        unwrap(z.object({}), result);
      } catch (error) {
        active = false;
        watcher.stop();
        throw error;
      }
      return () => {
        active = false;
        watcher.stop();
      };
    },
  };
}
