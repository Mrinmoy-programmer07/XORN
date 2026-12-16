// @vitest-environment node
import { afterEach, describe, it, expect, vi } from "vitest";
import { GET } from "@/app/api/stellar/account/route";
import { createAccountAccess } from "@/server/account-access";
import { BlockchainError } from "@/core/stellar/errors";
import { SOURCE, CONTRACT, MUXED } from "../fixtures/stellar";
import { walletAccount } from "../fixtures/wallet";
vi.mock("server-only", () => ({}));
const getAccount = vi.hoisted(() => vi.fn());
vi.mock("@/core/stellar/account", () => ({
  createAccountService: () => ({ getAccount }),
}));
afterEach(() => getAccount.mockReset());
describe("public bounded Testnet account API", () => {
  it("returns actual normalized service results with network/time and no-store", async () => {
    getAccount.mockResolvedValue(walletAccount().account);
    const response = await GET(
      new Request(`http://localhost/api/stellar/account?address=${SOURCE}`),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toMatchObject({
      network: "TESTNET",
      account: { address: SOURCE, balances: [{ total: "102500000" }] },
    });
    expect(getAccount).toHaveBeenCalledWith(SOURCE);
  });
  it.each([
    "",
    `?address=${CONTRACT}`,
    `?address=${MUXED}`,
    "?address=invalid",
    `?address=${SOURCE}&address=${SOURCE}`,
    `?address=${SOURCE}&network=MAINNET`,
    `?address=${SOURCE}&rpcUrl=https://evil.test`,
    `?address=${"a".repeat(600)}`,
  ])("rejects invalid/duplicate/extra/oversized query %s", async (query) => {
    const response = await GET(
      new Request(`http://localhost/api/stellar/account${query}`),
    );
    expect(response.status).toBe(400);
    expect(getAccount).not.toHaveBeenCalled();
  });
  it("preserves absent versus unavailable states", async () => {
    getAccount.mockResolvedValue({
      address: SOURCE,
      exists: false,
      balances: null,
      error: {
        code: "ACCOUNT_NOT_FOUND",
        message: "Not found",
        retryable: false,
      },
    });
    expect(
      (
        await (
          await GET(new Request(`http://localhost/?address=${SOURCE}`))
        ).json()
      ).account.exists,
    ).toBe(false);
    getAccount.mockRejectedValue(new Error("internal secret"));
    const response = await GET(
      new Request(`http://localhost/?address=${SOURCE}`),
    );
    expect(response.status).toBe(503);
    expect(JSON.stringify(await response.json())).not.toContain(
      "internal secret",
    );
  });
  it("sanitizes timeout failures", async () => {
    getAccount.mockRejectedValue(
      new BlockchainError("RPC_TIMEOUT", "The service timed out.", true),
    );
    const response = await GET(
      new Request(`http://localhost/?address=${SOURCE}`),
    );
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      error: { code: "RPC_TIMEOUT" },
    });
  });
  it("bounds process-local concurrency/rate and releases once", () => {
    let now = 0;
    const limit = createAccountAccess(() => now);
    const releases = Array.from({ length: 4 }, () => limit.enter());
    expect(limit.enter()).toBeNull();
    releases[0]?.();
    releases[0]?.();
    expect(limit.enter()).toBeTypeOf("function");
    expect(limit.enter()).toBeNull();
    releases.slice(1).forEach((fn) => fn?.());
    for (let i = 0; i < 55; i++) limit.enter()?.();
    expect(limit.enter()).toBeNull();
    now = 60001;
    expect(limit.enter()).toBeTypeOf("function");
  });
});
