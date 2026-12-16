import { describe, it, expect, vi } from "vitest";
import { Networks } from "@stellar/stellar-sdk/base";
import { createWalletSession } from "@/core/wallet/session";
import { WalletFailure } from "@/core/wallet/errors";
import { walletAccountResponseSchema } from "@/core/wallet/account";
import { SOURCE, RECIPIENT, CONTRACT, MUXED } from "../fixtures/stellar";
import { walletAdapter, walletAccount, deferred } from "../fixtures/wallet";
function setup(restore = true) {
  const adapter = walletAdapter(),
    read = vi
      .fn()
      .mockImplementation(async (address: string, signal: AbortSignal) => {
        if (signal.aborted) throw new Error("aborted");
        return walletAccount(address);
      });
  const preference = {
    read: () => restore,
    write: vi.fn((value: boolean) => {
      restore = value;
    }),
  };
  return {
    adapter,
    read,
    preference,
    session: createWalletSession(adapter, read, preference),
  };
}
describe("Varial session boundaries", () => {
  it("serializes reconnect against pending extension revocation", async () => {
    const x = setup();
    await x.session.start();
    const revocation = deferred<void>();
    vi.mocked(x.adapter.disconnect).mockReturnValue(revocation.promise);
    const pending = x.session.disconnect();
    const reconnect = x.session.connect();
    expect(x.session.getSnapshot()).toMatchObject({
      status: "DISCONNECTED",
      disconnectPending: true,
    });
    expect(x.adapter.requestAccess).not.toHaveBeenCalled();
    revocation.resolve();
    await Promise.all([pending, reconnect]);
    expect(x.session.getSnapshot().disconnectPending).toBe(false);
    await x.session.connect();
    expect(x.session.getSnapshot().status).toBe("CONNECTED");
  });
  it("rejects balances if the network changes during retrieval", async () => {
    const x = setup();
    const data = deferred<ReturnType<typeof walletAccount>>();
    x.read.mockReturnValue(data.promise);
    const pending = x.session.start();
    await vi.waitFor(() => expect(x.read).toHaveBeenCalled());
    vi.mocked(x.adapter.network).mockResolvedValue({
      name: "Mainnet",
      passphrase: Networks.PUBLIC,
    });
    data.resolve(walletAccount());
    await pending;
    expect(x.session.getSnapshot()).toMatchObject({
      account: null,
      address: null,
      error: { code: "WALLET_NETWORK_CHANGED" },
    });
  });
  it("restores previously authorized accounts without permission requests", async () => {
    const x = setup();
    await x.session.start();
    expect(x.session.getSnapshot()).toMatchObject({
      status: "CONNECTED",
      address: SOURCE,
      networkStatus: "TESTNET",
      fundingStatus: "FUNDED",
    });
    expect(x.adapter.requestAccess).not.toHaveBeenCalled();
  });
  it("detects absence without asking permission or fetching balances", async () => {
    const x = setup();
    vi.mocked(x.adapter.installed).mockResolvedValue(false);
    await x.session.start();
    expect(x.session.getSnapshot().status).toBe("NOT_INSTALLED");
    expect(x.adapter.requestAccess).not.toHaveBeenCalled();
    expect(x.read).not.toHaveBeenCalled();
  });
  it("never opens a permission popup at initialization for unauthorized apps", async () => {
    const x = setup();
    vi.mocked(x.adapter.allowed).mockResolvedValue(false);
    await x.session.start();
    expect(x.session.getSnapshot()).toMatchObject({
      status: "DISCONNECTED",
      address: null,
      error: { code: "WALLET_NOT_AUTHORIZED" },
    });
    expect(x.adapter.address).not.toHaveBeenCalled();
    expect(x.adapter.requestAccess).not.toHaveBeenCalled();
  });
  it("respects intentional disconnect preference on reload", async () => {
    const x = setup(false);
    await x.session.start();
    expect(x.session.getSnapshot().status).toBe("DISCONNECTED");
    expect(x.adapter.address).not.toHaveBeenCalled();
    await x.session.connect();
    expect(x.session.getSnapshot().status).toBe("CONNECTED");
    expect(x.preference.write).toHaveBeenCalledWith(true);
  });
  it.each([
    "WALLET_CONNECTION_REJECTED",
    "WALLET_LOCKED",
    "WALLET_API_UNAVAILABLE",
  ] as const)("normalizes %s and supports retry", async (code) => {
    const x = setup(false);
    vi.mocked(x.adapter.requestAccess).mockRejectedValueOnce(
      new WalletFailure(code),
    );
    await x.session.connect();
    expect(x.session.getSnapshot().error?.code).toBe(code);
    expect(x.read).not.toHaveBeenCalled();
    await x.session.retryConnection();
    expect(x.session.getSnapshot().status).toBe("CONNECTED");
  });
  it.each(["invalid", CONTRACT, MUXED, ""])(
    "rejects unsupported/invalid wallet account %s",
    async (address) => {
      const x = setup(false);
      vi.mocked(x.adapter.requestAccess).mockResolvedValue(address);
      await x.session.connect();
      expect(x.session.getSnapshot().error?.code).toBe(
        "INVALID_WALLET_ADDRESS",
      );
      expect(x.read).not.toHaveBeenCalled();
    },
  );
  it.each([Networks.PUBLIC, Networks.FUTURENET, "", "custom"])(
    "rejects non-Testnet passphrase %s before balances",
    async (passphrase) => {
      const x = setup();
      vi.mocked(x.adapter.network).mockResolvedValue({
        name: "Testnet",
        passphrase,
      });
      await x.session.start();
      expect(x.session.getSnapshot()).toMatchObject({
        status: "CONNECTED",
        networkStatus: "UNSUPPORTED_NETWORK",
        account: null,
      });
      expect(x.read).not.toHaveBeenCalled();
    },
  );
  it("detects network changes during session reads", async () => {
    const x = setup();
    vi.mocked(x.adapter.network)
      .mockResolvedValueOnce({ name: "Testnet", passphrase: Networks.TESTNET })
      .mockResolvedValue({ name: "Mainnet", passphrase: Networks.PUBLIC });
    await x.session.start();
    expect(x.session.getSnapshot().error?.code).toBe("NETWORK_MISMATCH");
    expect(x.read).not.toHaveBeenCalled();
  });
  it("clears old balances before account changes and increments invalidation revision", async () => {
    const x = setup();
    await x.session.start();
    const revision = x.session.getSnapshot().revision;
    vi.mocked(x.adapter.address).mockResolvedValue(RECIPIENT);
    const refresh = x.session.refresh();
    expect(x.session.getSnapshot().account).toBeNull();
    await refresh;
    expect(x.session.getSnapshot()).toMatchObject({
      address: RECIPIENT,
      account: { account: { address: RECIPIENT } },
    });
    expect(x.session.getSnapshot().revision).toBeGreaterThan(revision);
  });
  it("clears balances when switching networks and recovers on Testnet", async () => {
    const x = setup();
    await x.session.start();
    vi.mocked(x.adapter.network).mockResolvedValue({
      name: "Mainnet",
      passphrase: Networks.PUBLIC,
    });
    await x.session.refresh();
    expect(x.session.getSnapshot()).toMatchObject({
      account: null,
      networkStatus: "UNSUPPORTED_NETWORK",
    });
    vi.mocked(x.adapter.network).mockResolvedValue({
      name: "Testnet",
      passphrase: Networks.TESTNET,
    });
    await x.session.refresh();
    expect(x.session.getSnapshot().fundingStatus).toBe("FUNDED");
  });
  it("handles permission revocation and stops automatic refresh", async () => {
    const x = setup();
    await x.session.start();
    vi.mocked(x.adapter.allowed).mockResolvedValue(false);
    await x.session.refresh();
    expect(x.session.getSnapshot()).toMatchObject({
      status: "DISCONNECTED",
      account: null,
      address: null,
    });
    expect(x.session.shouldRefresh()).toBe(false);
  });
  it("keeps a valid wallet connected when balances fail, without zero funds", async () => {
    const x = setup();
    x.read.mockRejectedValue(new Error("raw secret upstream"));
    await x.session.start();
    expect(x.session.getSnapshot()).toMatchObject({
      status: "CONNECTED",
      balanceStatus: "ERROR",
      account: null,
      fundingStatus: "UNKNOWN",
      error: { code: "BALANCE_FETCH_FAILED" },
    });
    expect(JSON.stringify(x.session.getSnapshot())).not.toContain("raw secret");
  });
  it("separates unfunded account status from wallet connectivity", async () => {
    const x = setup();
    x.read.mockResolvedValue(
      walletAccountResponseSchema.parse({
        network: "TESTNET",
        retrievedAt: "2026-12-15T19:00:00.000Z",
        account: {
          address: SOURCE,
          exists: false,
          balances: null,
          error: {
            code: "ACCOUNT_NOT_FOUND",
            message: "Absent",
            retryable: false,
          },
        },
      }),
    );
    await x.session.start();
    expect(x.session.getSnapshot()).toMatchObject({
      status: "CONNECTED",
      fundingStatus: "UNFUNDED",
      balanceStatus: "READY",
    });
  });
  it("prevents duplicate permission requests", async () => {
    const x = setup(false);
    const access = deferred<string>();
    vi.mocked(x.adapter.requestAccess).mockReturnValue(access.promise);
    const first = x.session.connect();
    await vi.waitFor(() =>
      expect(x.adapter.requestAccess).toHaveBeenCalledOnce(),
    );
    const second = x.session.connect();
    access.resolve(SOURCE);
    await Promise.all([first, second]);
    expect(x.adapter.requestAccess).toHaveBeenCalledOnce();
  });
  it("does not let a late permission response reconnect after disconnect", async () => {
    const x = setup(false);
    const access = deferred<string>();
    vi.mocked(x.adapter.requestAccess).mockReturnValue(access.promise);
    const pending = x.session.connect();
    await vi.waitFor(() =>
      expect(x.adapter.requestAccess).toHaveBeenCalledOnce(),
    );
    await x.session.disconnect();
    access.resolve(SOURCE);
    await pending;
    expect(x.session.getSnapshot()).toMatchObject({
      status: "DISCONNECTED",
      address: null,
      account: null,
      permissionPending: false,
    });
    expect(x.read).not.toHaveBeenCalled();
  });
  it("aborts stale balance requests after disconnect", async () => {
    const x = setup();
    const read = deferred<ReturnType<typeof walletAccount>>();
    x.read.mockReturnValue(read.promise);
    const pending = x.session.start();
    await vi.waitFor(() => expect(x.read).toHaveBeenCalledOnce());
    const signal = x.read.mock.calls[0]![1] as AbortSignal;
    await x.session.disconnect();
    expect(signal.aborted).toBe(true);
    read.resolve(walletAccount());
    await pending;
    expect(x.session.getSnapshot()).toMatchObject({
      status: "DISCONNECTED",
      account: null,
    });
  });
  it("reports failed extension revocation while clearing local state", async () => {
    const x = setup();
    await x.session.start();
    vi.mocked(x.adapter.disconnect).mockRejectedValue(
      new Error("private internals"),
    );
    await x.session.disconnect();
    expect(x.session.getSnapshot()).toMatchObject({
      status: "DISCONNECTED",
      address: null,
      account: null,
    });
    expect(x.session.getSnapshot().notice).toMatch(/could not be confirmed/);
    expect(x.session.shouldRefresh()).toBe(false);
  });
  it("rejects obsolete account results if wallet identity changes during retrieval", async () => {
    const x = setup();
    const data = deferred<ReturnType<typeof walletAccount>>();
    x.read.mockReturnValue(data.promise);
    const pending = x.session.start();
    await vi.waitFor(() => expect(x.read).toHaveBeenCalled());
    vi.mocked(x.adapter.address).mockResolvedValue(RECIPIENT);
    data.resolve(walletAccount());
    await pending;
    expect(x.session.getSnapshot()).toMatchObject({
      account: null,
      address: null,
      error: { code: "WALLET_ACCOUNT_CHANGED" },
    });
  });
  it("survives StrictMode cleanup/start and never updates an unmounted session", async () => {
    const x = setup();
    const first = x.session.start();
    x.session.dispose();
    const second = x.session.start();
    await Promise.all([first, second]);
    expect(x.session.getSnapshot().status).toBe("CONNECTED");
    const listener = vi.fn();
    x.session.subscribe(listener);
    x.session.dispose();
    await x.session.refresh();
    expect(listener).not.toHaveBeenCalled();
  });
});
