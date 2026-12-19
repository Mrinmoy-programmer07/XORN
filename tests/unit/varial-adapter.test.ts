import { afterEach, describe, it, expect, vi } from "vitest";
import { createVarialAdapter } from "@/core/wallet/varial";
import { SOURCE } from "../fixtures/stellar";
import { Networks } from "@stellar/stellar-sdk/base";
function sdk() {
  return {
    isConnected: vi.fn().mockResolvedValue({ isConnected: true }),
    isAllowed: vi.fn().mockResolvedValue({ isAllowed: true }),
    requestAccess: vi.fn().mockResolvedValue({ address: SOURCE }),
    getAddress: vi.fn().mockResolvedValue({ address: SOURCE }),
    getNetworkDetails: vi
      .fn()
      .mockResolvedValue({ network: "Testnet", networkPassphrase: "test" }),
    disconnect: vi.fn().mockResolvedValue({}),
  };
}
const guard = () => ({
  beforeRequest: vi.fn().mockResolvedValue(undefined),
  assertCurrent: vi.fn(),
});
afterEach(() => vi.useRealTimers());
describe("official Varial adapter boundary", () => {
  it("never opens the SDK signature popup after review expiry or cancellation during wallet reads", async () => {
    for (const reason of ["expired", "cancelled"]) {
      const api = sdk(),
        signTransaction = vi.fn();
      api.getNetworkDetails.mockResolvedValue({
        network: "Testnet",
        networkPassphrase: Networks.TESTNET,
      });
      let current = true;
      api.getAddress.mockImplementation(async () => {
        current = false;
        return { address: SOURCE };
      });
      const assertCurrent = () => {
        if (!current) throw new Error(`Review ${reason}`);
      };
      const adapter = createVarialAdapter(async () => ({
        ...api,
        signTransaction,
      }));
      await expect(
        adapter.signTransaction!("prepared", SOURCE, {
          beforeRequest: async () => assertCurrent(),
          assertCurrent,
        }),
      ).rejects.toThrow(`Review ${reason}`);
      expect(signTransaction).not.toHaveBeenCalled();
    }
  });
  it("runs fresh server preflight after wallet reads and discards expiry during approval", async () => {
    const api = sdk(),
      order: string[] = [];
    let current = true;
    api.getNetworkDetails.mockResolvedValue({
      network: "Testnet",
      networkPassphrase: Networks.TESTNET,
    });
    api.getAddress.mockImplementation(async () => {
      order.push("address");
      return { address: SOURCE };
    });
    const signTransaction = vi.fn(async () => {
      order.push("popup");
      current = false;
      return { signedTxXdr: "signed", signerAddress: SOURCE };
    });
    const adapter = createVarialAdapter(async () => ({
      ...api,
      signTransaction,
    }));
    await expect(
      adapter.signTransaction!("prepared", SOURCE, {
        beforeRequest: async () => {
          order.push("preflight");
        },
        assertCurrent: () => {
          if (!current)
            throw new Error("Review expired during wallet approval");
        },
      }),
    ).rejects.toThrow("Review expired during wallet approval");
    expect(order).toEqual(["address", "preflight", "popup"]);
  });
  it("requests an explicit Testnet envelope signature once, keeps the popup lock until settlement and rechecks the account", async () => {
    const api = sdk();
    api.getNetworkDetails.mockResolvedValue({
      network: "Testnet",
      networkPassphrase: Networks.TESTNET,
    });
    let finish!: (value: {
      signedTxXdr: string;
      signerAddress: string;
    }) => void;
    const signTransaction = vi.fn().mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const adapter = createVarialAdapter(async () => ({
      ...api,
      signTransaction,
    }));
    expect(signTransaction).not.toHaveBeenCalled();
    const pending = adapter.signTransaction!("exact-prepared", SOURCE, guard());
    await vi.waitFor(() => expect(signTransaction).toHaveBeenCalledOnce());
    expect(signTransaction).toHaveBeenCalledWith("exact-prepared", {
      networkPassphrase: Networks.TESTNET,
      address: SOURCE,
    });
    await expect(
      adapter.signTransaction!("other", SOURCE, guard()),
    ).rejects.toThrow();
    finish({ signedTxXdr: "signed", signerAddress: SOURCE });
    expect(await pending).toBe("signed");
    expect(api.getAddress).toHaveBeenCalledTimes(2);
  });
  it.each(["account", "network", "rejected", "unavailable"])(
    "rejects signing with %s changes or failures",
    async (mode) => {
      const api = sdk();
      api.getNetworkDetails.mockResolvedValue({
        network: "Testnet",
        networkPassphrase: Networks.TESTNET,
      });
      const signTransaction = vi.fn().mockImplementation(async () => {
        if (mode === "account")
          api.getAddress.mockResolvedValue({ address: "changed" });
        if (mode === "network")
          api.getNetworkDetails.mockResolvedValue({
            network: "Testnet",
            networkPassphrase: Networks.PUBLIC,
          });
        return mode === "rejected"
          ? { error: { code: -4, message: "declined" } }
          : { signedTxXdr: "signed", signerAddress: SOURCE };
      });
      const adapter = createVarialAdapter(async () => ({
        ...api,
        ...(mode === "unavailable" ? {} : { signTransaction }),
      }));
      await expect(
        adapter.signTransaction!("exact", SOURCE, guard()),
      ).rejects.toThrow();
    },
  );
  it("guards late SDK watcher callbacks after stop", async () => {
    const api = sdk();
    let callback!: (value: {
      address: string;
      networkPassphrase: string;
      error?: unknown;
    }) => void;
    const stop = vi.fn();
    const watch = vi.fn((fn) => {
      callback = fn;
      return {};
    });
    const adapter = createVarialAdapter(async () => ({
      ...api,
      WatchWalletChanges: class {
        watch = watch;
        stop = stop;
      } as unknown as typeof import("@stellar/varial-sdk").WatchWalletChanges,
    }));
    const changed = vi.fn();
    const cleanup = await adapter.watchChanges!(changed);
    callback({ address: SOURCE, networkPassphrase: "test" });
    expect(changed).not.toHaveBeenCalled();
    callback({ address: SOURCE, networkPassphrase: "other" });
    expect(changed).toHaveBeenCalledOnce();
    cleanup();
    callback({ address: "changed", networkPassphrase: "other" });
    expect(changed).toHaveBeenCalledOnce();
    expect(stop).toHaveBeenCalledOnce();
  });
  it("uses only the six verified connection/read/disconnect methods", async () => {
    const api = sdk(),
      adapter = createVarialAdapter(async () => api);
    expect(await adapter.installed()).toBe(true);
    expect(await adapter.allowed()).toBe(true);
    expect(await adapter.requestAccess()).toBe(SOURCE);
    expect(await adapter.address()).toBe(SOURCE);
    expect(await adapter.network()).toEqual({
      name: "Testnet",
      passphrase: "test",
    });
    await adapter.disconnect();
    expect(api.disconnect).toHaveBeenCalledOnce();
  });
  it.each([
    [-4, "reject", "WALLET_CONNECTION_REJECTED"],
    [-1, "The wallet is locked. Unlock Varial and try again.", "WALLET_LOCKED"],
    [-1, "internal secret", "WALLET_API_UNAVAILABLE"],
    [999, "unknown secret", "WALLET_API_UNAVAILABLE"],
  ])(
    "checks structured error %s instead of trusting resolved promises",
    async (code, message, expected) => {
      const api = sdk();
      api.getAddress.mockResolvedValue({
        address: SOURCE,
        error: { code, message },
      } as never);
      await expect(
        createVarialAdapter(async () => api).address(),
      ).rejects.toMatchObject({ detail: { code: expected } });
    },
  );
  it("rejects malformed successful response shapes", async () => {
    const api = sdk();
    api.isAllowed.mockResolvedValue({ isAllowed: "true" } as never);
    await expect(
      createVarialAdapter(async () => api).allowed(),
    ).rejects.toMatchObject({ detail: { code: "WALLET_API_UNAVAILABLE" } });
  });
  it("bounds silent reads without automatic retries", async () => {
    vi.useFakeTimers();
    const api = sdk();
    api.isAllowed.mockReturnValue(new Promise(() => {}));
    const outcome = createVarialAdapter(async () => api).allowed();
    const assertion = expect(outcome).rejects.toMatchObject({
      detail: { code: "WALLET_API_UNAVAILABLE" },
    });
    await vi.advanceTimersByTimeAsync(8001);
    await assertion;
    expect(api.isAllowed).toHaveBeenCalledOnce();
  });
  it("shares an unresolved permission request rather than opening another popup", async () => {
    const api = sdk();
    let resolve!: (value: { address: string }) => void;
    api.requestAccess.mockReturnValue(
      new Promise((yes) => {
        resolve = yes;
      }),
    );
    const adapter = createVarialAdapter(async () => api);
    const a = adapter.requestAccess(),
      b = adapter.requestAccess();
    await vi.waitFor(() => expect(api.requestAccess).toHaveBeenCalledOnce());
    resolve({ address: SOURCE });
    expect(await a).toBe(await b);
  });
});
