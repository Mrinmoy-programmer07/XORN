import { vi } from "vitest";
import { Networks } from "@stellar/stellar-sdk/base";
import type { WalletAdapter } from "@/core/wallet/types";
import { walletAccountResponseSchema } from "@/core/wallet/account";
import { SOURCE } from "./stellar";
export function walletAdapter(): WalletAdapter {
  return {
    installed: vi.fn().mockResolvedValue(true),
    allowed: vi.fn().mockResolvedValue(true),
    requestAccess: vi.fn().mockResolvedValue(SOURCE),
    address: vi.fn().mockResolvedValue(SOURCE),
    network: vi
      .fn()
      .mockResolvedValue({ name: "Test Net", passphrase: Networks.TESTNET }),
    disconnect: vi.fn().mockResolvedValue(undefined),
  };
}
export function walletAccount(address = SOURCE) {
  return walletAccountResponseSchema.parse({
    network: "TESTNET",
    retrievedAt: "2026-12-15T19:00:00.000Z",
    account: {
      address,
      exists: true,
      sequence: "9007199254740994",
      lastModifiedLedger: 1,
      balances: [
        {
          asset: { kind: "NATIVE" },
          total: "102500000",
          buyingLiabilities: "0",
          sellingLiabilities: "0",
          trustline: null,
        },
      ],
      unsupportedBalances: [],
      spendableBalance: null,
      limitations: ["Synthetic test fixture"],
      reserveContext: { subentries: 0, sponsoring: 0, sponsored: 0 },
    },
  });
}
export function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
