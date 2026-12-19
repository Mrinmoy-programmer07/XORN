// @vitest-environment node
import { describe, it, expect, vi } from "vitest";
import { Networks, StrKey } from "@stellar/stellar-sdk/base";
import { getStellarConfig } from "@/config/stellar";
import { getDemoConfig } from "@/config/playground";
import {
  demoConfigSchema,
  runRequestSchema,
  scenarioAvailability,
  scenarios,
} from "@/core/playground/registry";
import { createPlaygroundService } from "@/core/playground/service";
import { buildTransfer } from "@/core/transactions/builder";
import { analyzeSecurity } from "@/core/security/service";
import { immutableIntent } from "@/core/security/intent";
import { evaluateSecurity } from "@/core/security/engine";
import { createAccountService } from "@/core/stellar/account";
import { nativeContractId } from "@/core/transactions/input";
import { phase4Reader } from "../fixtures/phase4";
import { phase6Fixture } from "../fixtures/phase6";
import { SOURCE, RECIPIENT } from "../fixtures/stellar";
import { baseUnitAmountSchema } from "@/core/shared";
vi.mock("server-only", () => ({}));
const alternate = StrKey.encodeEd25519PublicKey(new Uint8Array(32).fill(44));
const demo = {
  source: SOURCE,
  recipient: RECIPIENT,
  alternate,
  token: nativeContractId(),
};
async function harness() {
  const f = await phase6Fixture();
  const account = async (address: string) =>
    createAccountService(f.config, {
      root: async () => ({ network_passphrase: Networks.TESTNET }),
      loadAccount: async () => ({
        account_id: address,
        sequence: "1",
        subentry_count: 0,
        balances: [
          {
            asset_type: "native",
            balance: "1000",
            buying_liabilities: "0",
            selling_liabilities: "0",
          },
        ],
      }),
    }).getAccount(address);
  const build = vi.fn<typeof buildTransfer>((input, config, _reader, now) =>
    buildTransfer(input, config, phase4Reader(), now),
  );
  // Deliberately synthetic analyzer boundary; never asserted as chain evidence.
  const analyze = vi.fn<typeof analyzeSecurity>().mockResolvedValue({
    intelligence: { simulation: f.simulation, report: f.report },
    security: evaluateSecurity(f.input),
  });
  return {
    f,
    deps: {
      build,
      analyze,
      account: vi.fn(account),
      clock: () => new Date(f.simulation.timestamp),
    },
  };
}
describe("Phase 9 offline boundaries and actual engine rules", () => {
  it("registers six unique scenarios, configuration-only availability and no replay fallback", () => {
    expect(new Set(scenarios.map((s) => s.id)).size).toBe(6);
    expect(scenarioAvailability(null).every((s) => !s.available)).toBe(true);
    expect(
      scenarioAvailability({ ...demo, alternate: undefined })
        .filter((s) => !s.available)
        .map((s) => s.id),
    ).toEqual(["unexpected-recipient"]);
    for (const bad of [
      "MAINNET",
      "FUTURENET",
      "RECORDED_TESTNET",
      "TEST_FIXTURE",
    ])
      expect(
        runRequestSchema.safeParse({
          scenarioId: scenarios[0].id,
          evidenceMode: bad,
        }).success,
      ).toBe(false);
    for (const input of [
      { scenarioId: "arbitrary" },
      { scenarioId: scenarios[0].id, xdr: "injected" },
      { scenarioId: scenarios[0].id, sourceAccount: SOURCE },
      { scenarioId: scenarios[0].id, eligible: true },
    ])
      expect(runRequestSchema.safeParse(input).success).toBe(false);
  });
  it("rejects missing/mismatched/duplicate accounts and non-native token configuration", () => {
    expect(getDemoConfig({})).toBeNull();
    expect(
      getDemoConfig({
        XORN_DEMO_SOURCE_ADDRESS: SOURCE,
        XORN_DEMO_RECIPIENT_ADDRESS: RECIPIENT,
        XORN_DEMO_TOKEN_CONTRACT: nativeContractId(),
      }),
    ).not.toBeNull();
    for (const bad of [
      { ...demo, source: "invalid" },
      { ...demo, recipient: SOURCE },
      { ...demo, alternate: RECIPIENT },
      { ...demo, token: "invented" },
    ])
      expect(demoConfigSchema.safeParse(bad).success).toBe(false);
  });
  it("empty authorization permission is immutable, stricter and blocks a real requested scope", async () => {
    const f = await phase6Fixture();
    const intent = immutableIntent({
      ...f.intent,
      permittedAuthorizationActions: [],
    });
    expect(Object.isFrozen(intent.permittedAuthorizationActions)).toBe(true);
    const report = evaluateSecurity({ ...f.input, intent });
    expect(report.rules.find((r) => r.ruleId === "XORN-004")?.outcome).toBe(
      "FAIL",
    );
    expect(report.verdict).toBe("HIGH_RISK");
    expect(report.eligibility.eligibleForSigningReview).toBe(false);
  });
  it.each([
    "excessive-transfer",
    "unexpected-recipient",
    "unexpected-authorization",
  ] as const)(
    "captures independent intent before %s construction, simulates once, never authorizes execution",
    async (scenarioId) => {
      const { f, deps } = await harness();
      const result = await createPlaygroundService(f.config, demo, deps).run({
        scenarioId,
      });
      expect(result.intent.expectedAmount).toBe("100000000");
      expect(result.intent.expectedRecipients).toEqual([RECIPIENT]);
      expect(deps.build.mock.calls[0]![0]).toMatchObject({
        amount: scenarioId === "excessive-transfer" ? "100" : "10",
        recipient:
          scenarioId === "unexpected-recipient" ? alternate : RECIPIENT,
      });
      expect(deps.analyze).toHaveBeenCalledTimes(1);
      expect(deps.analyze.mock.calls[0]![0]).toMatchObject({
        intent: result.intent,
        xdr: result.xdr,
      });
      expect(result.execution).toMatchObject({
        enabled: false,
        eligibleForSigningReview: false,
        artifact: null,
      });
      // Fixed mocked NO_FLAGS stays NO_FLAGS even when teaching target is HIGH_RISK.
      expect(result.analysis.security.verdict).toBe("NO_FLAGS");
      expect(result.comparison.match).toBe(false);
    },
  );
  it("uses exact observed total plus one XLM, without a floating point amount", async () => {
    const { f, deps } = await harness();
    const result = await createPlaygroundService(f.config, demo, deps).run({
      scenarioId: "failed-transaction",
    });
    expect(result.balanceObservation).toMatchObject({
      total: "10000000000",
      attempted: "10010000000",
    });
    expect(deps.build.mock.calls[0]![0]).toMatchObject({ amount: "1001" });
    expect(result.intent.expectedAmount).toBe("10010000000");
  });
  it("does not fall back when an account, configuration, RPC or network is unavailable", async () => {
    const { f, deps } = await harness();
    await expect(
      createPlaygroundService(f.config, null, deps).run({
        scenarioId: scenarios[0].id,
      }),
    ).rejects.toMatchObject({ code: "DEMO_UNAVAILABLE" });
    await expect(
      createPlaygroundService(
        {
          ...f.config,
          passphrase: Networks.PUBLIC,
        } as unknown as typeof f.config,
        demo,
        deps,
      ).run({ scenarioId: scenarios[0].id }),
    ).rejects.toThrow();
    deps.account.mockResolvedValueOnce({
      address: SOURCE,
      exists: false,
      error: { code: "ACCOUNT_NOT_FOUND", message: "Absent", retryable: false },
      balances: null,
    });
    await expect(
      createPlaygroundService(f.config, demo, deps).run({
        scenarioId: scenarios[0].id,
      }),
    ).rejects.toMatchObject({ code: "DEMO_ACCOUNT_UNAVAILABLE" });
    deps.analyze.mockRejectedValueOnce(new Error("RPC timeout"));
    await expect(
      createPlaygroundService(f.config, demo, deps).run({
        scenarioId: scenarios[0].id,
      }),
    ).rejects.toThrow("RPC timeout");
    expect(deps.analyze).toHaveBeenCalledTimes(1);
  });
  it("integrity demonstration compares distinct actual unsigned payload hashes", async () => {
    const { f, deps } = await harness();
    const result = await createPlaygroundService(f.config, demo, deps).run({
      scenarioId: "review-tampering",
    });
    expect(deps.build).toHaveBeenCalledTimes(2);
    expect(deps.analyze).toHaveBeenCalledTimes(1);
    expect(result.tampering?.modifiedHash).not.toBe(
      result.tampering?.originalHash,
    );
    expect(result.tampering?.modifiedValid).toBe(false);
    // Mocked baseline is bound to another fixture payload, so it cannot prove tampering.
    expect(result.comparison.actual).toBe("BASELINE_INVALID");
  });
  it("missing or failed authorization evidence cannot pass the stricter declaration", async () => {
    const f = await phase6Fixture();
    const intent = immutableIntent({
      ...f.intent,
      permittedAuthorizationActions: [],
    });
    const report = evaluateSecurity({
      ...f.input,
      intent,
      rpcVerified: false,
      latestLedger: null,
    });
    expect(report.eligibility.eligibleForSigningReview).toBe(false);
    expect(report.verdict).not.toBe("NO_FLAGS");
    expect(baseUnitAmountSchema.safeParse("100000000").success).toBe(true);
    expect(getStellarConfig().passphrase).toBe(Networks.TESTNET);
  });
  it.each(["UNAVAILABLE", "UNSUPPORTED"] as const)(
    "does not label %s adapter results as live simulation evidence",
    async (status) => {
      const { f, deps } = await harness();
      const analysis = {
        intelligence: {
          simulation: { ...f.simulation, status, ledger: null },
          report: f.report,
        },
        security: evaluateSecurity(f.input),
      };
      deps.analyze.mockResolvedValueOnce(analysis);
      await expect(
        createPlaygroundService(f.config, demo, deps).run({
          scenarioId: "legitimate-payment",
        }),
      ).rejects.toMatchObject({ code: "DEMO_SIMULATION_UNAVAILABLE" });
      expect(deps.analyze).toHaveBeenCalledTimes(1);
    },
  );
});
