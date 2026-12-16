import { afterEach, describe, it, expect, vi } from "vitest";
import { createVarialAdapter } from "@/core/wallet/varial";
import { SOURCE } from "../fixtures/stellar";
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
afterEach(() => vi.useRealTimers());
describe("official Varial adapter boundary", () => {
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
