// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { Account, Networks } from "@stellar/stellar-sdk/base";
import { getStellarConfig } from "@/config/stellar";
import { createStellarClient, type RpcReader } from "@/core/stellar/client";
import { createAccountService } from "@/core/stellar/account";
import { SOURCE, RECIPIENT } from "../fixtures/stellar";

vi.mock("server-only", () => ({}));
const network = { passphrase: Networks.TESTNET, protocolVersion: "25" };
const ledger = {
  id: "a".repeat(64),
  sequence: 100,
  protocolVersion: "25",
  closeTime: "1700000000",
};
const config = { ...getStellarConfig(), timeoutMs: 100 };
function reader(): RpcReader {
  return {
    getNetwork: vi.fn().mockResolvedValue(network),
    getHealth: vi.fn().mockResolvedValue({
      status: "healthy",
      latestLedger: 100,
      oldestLedger: 1,
      ledgerRetentionWindow: 100,
    }),
    getLatestLedger: vi.fn().mockResolvedValue(ledger),
    getAccount: vi
      .fn()
      .mockResolvedValue(new Account(SOURCE, "9007199254740993")),
  };
}
const account = {
  account_id: SOURCE,
  sequence: "9007199254740993",
  last_modified_ledger: 99,
  subentry_count: 1,
  num_sponsoring: 0,
  num_sponsored: 0,
  balances: [
    {
      asset_type: "native",
      balance: "10.2500000",
      buying_liabilities: "0.0000000",
      selling_liabilities: "1.0000000",
    },
    {
      asset_type: "credit_alphanum4",
      asset_code: "USD",
      asset_issuer: RECIPIENT,
      balance: "900719925.4740993",
      limit: "922337203685.4775807",
      buying_liabilities: "0.0000000",
      selling_liabilities: "0.0000000",
      is_authorized: true,
    },
  ],
};
afterEach(() => vi.useRealTimers());
describe("read-only injected RPC boundary", () => {
  it("recognizes the installed Fetch SDK timeout and parser error shapes", async () => {
    const rpc = reader();
    vi.mocked(rpc.getNetwork).mockRejectedValue(
      new Error("timeout of 100ms exceeded"),
    );
    expect(await createStellarClient(config, rpc).health()).toMatchObject({
      error: { code: "RPC_TIMEOUT" },
    });
    vi.mocked(rpc.getNetwork).mockRejectedValue(
      new SyntaxError("malformed upstream JSON"),
    );
    expect(await createStellarClient(config, rpc).health()).toMatchObject({
      error: { code: "INVALID_RPC_RESPONSE" },
    });
  });
  it("checks health/network/latest ledger and loads account sequence", async () => {
    const service = createStellarClient(config, reader());
    expect(await service.health()).toMatchObject({
      rpcStatus: "HEALTHY",
      networkVerified: true,
      latestLedger: ledger,
      error: null,
    });
    expect(await service.getAccount(SOURCE)).toEqual({
      address: SOURCE,
      sequence: "9007199254740993",
    });
    expect(await service.getLatestLedger()).toEqual(ledger);
    expect(Object.keys(service)).not.toContain("sendTransaction");
    expect(Object.keys(service)).not.toContain("simulateTransaction");
  });
  it("rejects mismatched networks before reading accounts", async () => {
    const rpc = reader();
    vi.mocked(rpc.getNetwork).mockResolvedValue({
      ...network,
      passphrase: Networks.PUBLIC,
    });
    const service = createStellarClient(config, rpc);
    expect(await service.health()).toMatchObject({
      networkVerified: false,
      error: { code: "NETWORK_MISMATCH", retryable: false },
    });
    await expect(service.getAccount(SOURCE)).rejects.toMatchObject({
      code: "NETWORK_MISMATCH",
    });
    expect(rpc.getAccount).not.toHaveBeenCalled();
  });
  it("distinguishes unhealthy from malformed and unavailable services", async () => {
    const rpc = reader();
    vi.mocked(rpc.getHealth).mockResolvedValue({
      status: "unhealthy",
      latestLedger: 100,
      oldestLedger: 1,
      ledgerRetentionWindow: 100,
    });
    expect(await createStellarClient(config, rpc).health()).toMatchObject({
      rpcStatus: "UNHEALTHY",
      error: { code: "RPC_UNHEALTHY" },
    });
    vi.mocked(rpc.getHealth).mockResolvedValue({ status: "healthy" });
    expect(await createStellarClient(config, rpc).health()).toMatchObject({
      error: { code: "INVALID_RPC_RESPONSE" },
    });
    vi.mocked(rpc.getNetwork).mockRejectedValue(
      new Error("https://secret:password@example.test?apiKey=private"),
    );
    const failure = await createStellarClient(config, rpc).health();
    expect(failure.error?.code).toBe("RPC_UNAVAILABLE");
    expect(JSON.stringify(failure)).not.toMatch(/password|private|stack/);
  });
  it("bounds pending requests and returns RPC_TIMEOUT", async () => {
    vi.useFakeTimers();
    const rpc = reader();
    vi.mocked(rpc.getNetwork).mockReturnValue(new Promise(() => {}));
    const pending = createStellarClient(config, rpc).health();
    await vi.advanceTimersByTimeAsync(101);
    expect(await pending).toMatchObject({
      error: { code: "RPC_TIMEOUT", retryable: true },
    });
  });
  it("handles SDK account-not-found and invalid account/ledger responses", async () => {
    const rpc = reader();
    vi.mocked(rpc.getAccount).mockRejectedValue(
      new Error(`Account not found: ${SOURCE}`),
    );
    await expect(
      createStellarClient(config, rpc).getAccount(SOURCE),
    ).rejects.toMatchObject({ code: "ACCOUNT_NOT_FOUND" });
    vi.mocked(rpc.getAccount).mockResolvedValue(new Account(RECIPIENT, "1"));
    await expect(
      createStellarClient(config, rpc).getAccount(SOURCE),
    ).rejects.toMatchObject({ code: "INVALID_RPC_RESPONSE" });
    vi.mocked(rpc.getLatestLedger).mockResolvedValue({
      ...ledger,
      sequence: "100",
    });
    expect(await createStellarClient(config, rpc).health()).toMatchObject({
      error: { code: "INVALID_RPC_RESPONSE" },
    });
  });
});
describe("classic account and balance normalization", () => {
  it("rejects contradictory classic asset types and duplicate balances", async () => {
    const root = () =>
      Promise.resolve({ network_passphrase: Networks.TESTNET });
    const classic = account.balances[1]!;
    await expect(
      createAccountService(config, {
        root,
        loadAccount: () =>
          Promise.resolve({
            ...account,
            balances: [
              account.balances[0],
              { ...classic, asset_type: "credit_alphanum12" },
            ],
          }),
      }).getAccount(SOURCE),
    ).rejects.toMatchObject({ code: "INVALID_RPC_RESPONSE" });
    await expect(
      createAccountService(config, {
        root,
        loadAccount: () =>
          Promise.resolve({
            ...account,
            balances: [...account.balances, classic],
          }),
      }).getAccount(SOURCE),
    ).rejects.toMatchObject({ code: "INVALID_RPC_RESPONSE" });
  });
  function horizon(value: unknown = account) {
    return {
      root: vi.fn().mockResolvedValue({ network_passphrase: Networks.TESTNET }),
      loadAccount: vi.fn().mockResolvedValue(value),
    };
  }
  it("returns exact totals, identities, liabilities, trustlines and ledger context", async () => {
    const result = await createAccountService(config, horizon()).getAccount(
      SOURCE,
    );
    expect(result).toMatchObject({
      address: SOURCE,
      exists: true,
      sequence: "9007199254740993",
      lastModifiedLedger: 99,
      spendableBalance: null,
    });
    expect(result.balances?.[0]).toMatchObject({
      asset: { kind: "NATIVE" },
      total: "102500000",
      sellingLiabilities: "10000000",
    });
    expect(result.balances?.[1]).toMatchObject({
      asset: { kind: "CLASSIC", code: "USD", issuer: RECIPIENT },
      total: "9007199254740993",
      trustline: { authorized: true },
    });
    if (result.exists)
      expect(result.limitations.join(" ")).toContain("arbitrary Soroban");
  });
  it("represents unfunded/nonexistent accounts without fabricated zero balances", async () => {
    const source = horizon();
    source.loadAccount.mockRejectedValue({ response: { status: 404 } });
    expect(
      await createAccountService(config, source).getAccount(SOURCE),
    ).toMatchObject({
      exists: false,
      balances: null,
      error: { code: "ACCOUNT_NOT_FOUND" },
    });
  });
  it("rejects mismatched account/network and incomplete balances", async () => {
    await expect(
      createAccountService(
        config,
        horizon({ ...account, account_id: RECIPIENT }),
      ).getAccount(SOURCE),
    ).rejects.toMatchObject({ code: "INVALID_RPC_RESPONSE" });
    await expect(
      createAccountService(
        config,
        horizon({ ...account, balances: [] }),
      ).getAccount(SOURCE),
    ).rejects.toMatchObject({ code: "INVALID_RPC_RESPONSE" });
    const source = horizon();
    source.root.mockResolvedValue({ network_passphrase: Networks.PUBLIC });
    await expect(
      createAccountService(config, source).getAccount(SOURCE),
    ).rejects.toMatchObject({ code: "NETWORK_MISMATCH" });
    expect(source.loadAccount).not.toHaveBeenCalled();
  });
  it("marks unsupported liquidity-pool shares and propagates transport failures", async () => {
    const source = horizon({
      ...account,
      balances: [
        ...account.balances,
        {
          asset_type: "liquidity_pool_shares",
          balance: "1.0",
        },
      ],
    });
    expect(
      await createAccountService(config, source).getAccount(SOURCE),
    ).toMatchObject({ unsupportedBalances: ["liquidity_pool_shares"] });
    source.loadAccount.mockRejectedValue(new Error("offline"));
    await expect(
      createAccountService(config, source).getAccount(SOURCE),
    ).rejects.toMatchObject({ code: "RPC_UNAVAILABLE" });
  });
});
