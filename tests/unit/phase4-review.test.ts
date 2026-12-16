// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import {
  Account,
  TransactionBuilder,
  Networks,
} from "@stellar/stellar-sdk/base";
import { getStellarConfig } from "@/config/stellar";
import { createSorobanReader } from "@/core/stellar/soroban";
import { buildTransfer } from "@/core/transactions/builder";
import { simulationResultSchema, emptySimulation } from "@/core/simulation";
import { simulateUnsigned } from "@/core/simulation/simulator";
import { normalizeSimulation } from "@/core/simulation/normalizer";
import { SOURCE } from "../fixtures/stellar";
import {
  phase4Reader,
  simulationFixture,
  transferForm,
} from "../fixtures/phase4";
vi.mock("server-only", () => ({}));

// Synthetic wire-format evidence, exercised through the installed SDK HTTP/parser boundary.
function rawSuccess() {
  const fixture = simulationFixture();
  if (!("transactionData" in fixture) || !fixture.result) throw new Error();
  return {
    latestLedger: 100,
    transactionData: fixture.transactionData.build().toXdr("base64"),
    minResourceFee: "1000",
    events: [],
    results: [{ auth: [], xdr: fixture.result.retval.toXdr("base64") }],
  };
}
async function simulateWire(result: unknown) {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(
    Response.json({ jsonrpc: "2.0", id: 1, result }),
  );
  const built = await buildTransfer(
    transferForm,
    getStellarConfig(),
    phase4Reader(),
  );
  const transaction = TransactionBuilder.fromXdr(
    built.draft.unsignedXdr,
    Networks.TESTNET,
  );
  if (!("source" in transaction)) throw new Error();
  return createSorobanReader(getStellarConfig()).simulateTransaction(
    transaction,
  );
}
describe("Phase 4 independent review regressions", () => {
  it("accepts complete actual-SDK wire evidence", async () => {
    expect(await simulateWire(rawSuccess())).toMatchObject({
      _parsed: true,
      latestLedger: 100,
    });
  });
  it.each([
    { ...rawSuccess(), results: [{ auth: [] }] },
    { ...rawSuccess(), results: [{ auth: [], xdr: "" }] },
    {
      ...rawSuccess(),
      results: [rawSuccess().results[0], rawSuccess().results[0]],
    },
    { ...rawSuccess(), results: [{ xdr: rawSuccess().results[0]!.xdr }] },
    {
      ...rawSuccess(),
      restorePreamble: { transactionData: "", minResourceFee: "100" },
    },
  ])(
    "rejects incomplete/ambiguous wire evidence before SDK defaults erase it",
    async (value) => {
      await expect(simulateWire(value)).rejects.toMatchObject({
        code: "INVALID_RPC_RESPONSE",
      });
    },
  );
  it("does not accept a successful normalized result with no evidence or expiry", () => {
    expect(
      simulationResultSchema.safeParse(emptySimulation("SUCCESS")).success,
    ).toBe(false);
  });
  it("rejects malformed financial strings without throwing conversion exceptions from schemas", () => {
    for (const amount of ["invalid", "1.5", "", "9".repeat(40)]) {
      const result = emptySimulation();
      result.fees.preliminary = amount;
      expect(simulationResultSchema.safeParse(result).success).toBe(false);
      expect(() =>
        normalizeSimulation({ ...simulationFixture(), minResourceFee: amount }),
      ).toThrow(expect.objectContaining({ code: "INVALID_RPC_RESPONSE" }));
    }
  });
  it("rejects a source sequence that cannot be incremented within int64", async () => {
    const reader = phase4Reader();
    reader.getAccount.mockResolvedValue(
      new Account(SOURCE, ((1n << 63n) - 1n).toString()),
    );
    await expect(
      buildTransfer(transferForm, getStellarConfig(), reader),
    ).rejects.toMatchObject({ code: "TRANSACTION_BUILD_FAILED" });
  });
  it("preserves a real-shaped RPC failure through the installed transport", async () => {
    expect(
      await simulateWire({
        latestLedger: 100,
        error: "HostError: synthetic failure",
      }),
    ).toMatchObject({
      error: "HostError: synthetic failure",
      events: [],
    });
  });
  it("preserves a complete restoration preamble through the installed transport", async () => {
    const raw = rawSuccess();
    expect(
      await simulateWire({
        ...raw,
        restorePreamble: {
          transactionData: raw.transactionData,
          minResourceFee: "2000",
        },
      }),
    ).toHaveProperty("restorePreamble");
  });
  it("rejects missing evidence and contradictory/future freshness on normalized success", async () => {
    const built = await buildTransfer(
      transferForm,
      getStellarConfig(),
      phase4Reader(),
    );
    const valid = await simulateUnsigned(
      built.draft.unsignedXdr,
      "TESTNET",
      getStellarConfig(),
      phase4Reader(),
    );
    expect(valid.status).toBe("SUCCESS");
    expect(simulationResultSchema.safeParse(valid).success).toBe(true);
    expect(
      simulationResultSchema.safeParse({
        ...valid,
        transaction: { ...valid.transaction, amount: "9".repeat(40) },
      }).success,
    ).toBe(false);
    expect(
      simulationResultSchema.safeParse({
        ...valid,
        prepared: { ...valid.prepared, hash: valid.originalHash },
      }).success,
    ).toBe(false);
    for (const field of [
      "ledger",
      "originalHash",
      "transaction",
      "validUntil",
      "expiresAt",
    ] as const)
      expect(
        simulationResultSchema.safeParse({ ...valid, [field]: null }).success,
      ).toBe(false);
    for (const field of [
      "returnValue",
      "transactionData",
      "authorizations",
      "diagnostics",
    ] as const)
      expect(
        simulationResultSchema.safeParse({
          ...valid,
          evidence: { ...valid.evidence, [field]: null },
        }).success,
      ).toBe(false);
    expect(
      simulationResultSchema.safeParse({
        ...valid,
        validUntil: new Date(Date.parse(valid.timestamp) + 60001).toISOString(),
      }).success,
    ).toBe(false);
    expect(
      simulationResultSchema.safeParse({
        ...valid,
        validUntil: valid.timestamp,
      }).success,
    ).toBe(false);
    expect(
      simulationResultSchema.safeParse({
        ...valid,
        error: { code: "INVALID", message: "synthetic", retryable: false },
      }).success,
    ).toBe(false);
  });
});
