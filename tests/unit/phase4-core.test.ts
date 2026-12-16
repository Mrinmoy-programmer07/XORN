// @vitest-environment node
import { afterEach, describe, it, expect, vi } from "vitest";
import {
  Address,
  Asset,
  Keypair,
  Networks,
  SorobanDataBuilder,
  Transaction,
  TransactionBuilder,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk/base";
import { getStellarConfig } from "@/config/stellar";
import { buildTransfer } from "@/core/transactions/builder";
import { captureIntent } from "@/core/transactions/intent";
import {
  transferAmount,
  validateTransferInput,
  nativeContractId,
} from "@/core/transactions/input";
import { verifyNativeAsset } from "@/core/stellar/assets";
import { validateSimulationTransaction } from "@/core/simulation/validation";
import { simulateUnsigned } from "@/core/simulation/simulator";
import { normalizeSimulation } from "@/core/simulation/normalizer";
import { prepareUnsigned } from "@/core/simulation/preparation";
import { BlockchainError } from "@/core/stellar/errors";
import {
  phase4Reader,
  simulationFixture,
  transferForm,
  assetLedger,
} from "../fixtures/phase4";
import {
  SOURCE,
  RECIPIENT,
  CONTRACT,
  MUXED,
  transaction,
} from "../fixtures/stellar";
vi.mock("server-only", () => ({}));
const config = { ...getStellarConfig(), timeoutMs: 100 };
const now = new Date("2030-01-01T00:00:00.000Z"),
  clock = () => now;
async function draft() {
  return buildTransfer(transferForm, config, phase4Reader(), now);
}
afterEach(() => vi.useRealTimers());
describe("Testnet registry, intent and unsigned construction", () => {
  it("verifies derived native SAC identity/executable/metadata with the node", async () => {
    const reader = phase4Reader();
    const asset = await verifyNativeAsset(config, reader);
    expect(asset).toMatchObject({
      contractId: Asset.native().contractId(Networks.TESTNET),
      verification: "VERIFIED",
      decimals: 7,
      rawMetadata: { decimal: 7, name: "native", symbol: "native" },
    });
    expect(reader.getNetwork).toHaveBeenCalledBefore(reader.getLedgerEntries);
  });
  it("builds the exact source/recipient/i128 invocation with current sequence and bounded expiration", async () => {
    const reader = phase4Reader(),
      result = await buildTransfer(transferForm, config, reader, now);
    const tx = TransactionBuilder.fromXdr(
      result.draft.unsignedXdr,
      Networks.TESTNET,
    ) as Transaction;
    expect(tx.source).toBe(SOURCE);
    expect(tx.sequence).toBe("9007199254740994");
    expect(tx.signatures).toHaveLength(0);
    expect(tx.timeBounds).toEqual({
      minTime: "0",
      maxTime: String(now.getTime() / 1000 + 300),
    });
    const op = tx.operations[0];
    if (
      op?.type !== "invokeHostFunction" ||
      op.func.type !== "hostFunctionTypeInvokeContract"
    )
      throw new Error();
    const call = op.func.invokeContract;
    expect(Address.fromScAddress(call.contractAddress).toString()).toBe(
      nativeContractId(),
    );
    expect(call.functionName.toString()).toBe("transfer");
    expect(call.args.map(scValToNative)).toEqual([
      SOURCE,
      RECIPIENT,
      102500001n,
    ]);
    expect(result.intent.id).toBe(result.draft.intentId);
    expect(result.draft.hash).toBe(Buffer.from(tx.hash()).toString("hex"));
  });
  it("captures immutable declared intent before XDR construction", async () => {
    const intent = captureIntent(transferForm, now);
    expect(Object.isFrozen(intent)).toBe(true);
    expect(Object.isFrozen(intent.expectedRecipients)).toBe(true);
    expect(Object.isFrozen(intent.expectedAsset)).toBe(true);
    expect(intent).toMatchObject({
      expectedAmount: "102500001",
      maximumOutflow: "102500001",
      tokenDecimals: 7,
    });
    const result = await buildTransfer(
      transferForm,
      config,
      phase4Reader(),
      now,
      intent,
    );
    expect(result.intent.id).toBe(intent.id);
    expect(Object.isFrozen(result.intent)).toBe(true);
  });
  it("preserves and freezes optional declared authorization actions", async () => {
    const intent = {
      ...captureIntent(transferForm, now),
      permittedAuthorizationActions: ["transfer"],
    };
    const result = await buildTransfer(
      transferForm,
      config,
      phase4Reader(),
      now,
      intent,
    );
    expect(result.intent.permittedAuthorizationActions).toEqual(["transfer"]);
    expect(Object.isFrozen(result.intent.permittedAuthorizationActions)).toBe(
      true,
    );
    intent.permittedAuthorizationActions.push("other");
    expect(result.intent.permittedAuthorizationActions).toEqual(["transfer"]);
  });
  it("rejects a stale or mismatched independent declaration", async () => {
    const intent = captureIntent(transferForm, now);
    await expect(
      buildTransfer(
        { ...transferForm, recipient: SOURCE },
        config,
        phase4Reader(),
        now,
        intent,
      ),
    ).rejects.toMatchObject({ code: "INVALID_TRANSACTION_INPUT" });
    await expect(
      buildTransfer(
        transferForm,
        config,
        phase4Reader(),
        new Date(now.getTime() + 300001),
        intent,
      ),
    ).rejects.toMatchObject({ code: "INVALID_TRANSACTION_INPUT" });
  });
  it.each([
    "0",
    "-1",
    "+1",
    "1e7",
    " 1",
    "1.00000001",
    "01",
    "922337203685.4775808",
    "9".repeat(129),
  ])("rejects transfer amount %s without rounding", (value) =>
    expect(() => transferAmount(value)).toThrow(),
  );
  it.each([Networks.PUBLIC, Networks.FUTURENET, "UNKNOWN", "MAINNET"])(
    "rejects network %s",
    (network) =>
      expect(() =>
        validateTransferInput({ ...transferForm, network }),
      ).toThrow(),
  );
  it.each(["invalid", CONTRACT, MUXED])("rejects recipient %s", (recipient) =>
    expect(() =>
      validateTransferInput({ ...transferForm, recipient }),
    ).toThrow(),
  );
  it("rejects unknown assets, extra fields and invalid source", () => {
    for (const value of [
      { ...transferForm, assetId: "USDC" },
      { ...transferForm, sourceAccount: "invalid" },
      { ...transferForm, rpcUrl: "https://evil.test" },
    ])
      expect(() => validateTransferInput(value)).toThrow();
  });
  it("handles absent/archived and mismatched contract evidence", async () => {
    const reader = phase4Reader();
    reader.getLedgerEntries.mockResolvedValueOnce({
      latestLedger: 100,
      entries: [],
    });
    await expect(verifyNativeAsset(config, reader)).rejects.toMatchObject({
      code: "ASSET_CONTRACT_UNAVAILABLE",
    });
    const wrong = assetLedger();
    wrong.entries[0]!.key = new (
      await import("@stellar/stellar-sdk/base")
    ).Contract(CONTRACT).getFootprint();
    reader.getLedgerEntries.mockResolvedValueOnce(wrong);
    await expect(verifyNativeAsset(config, reader)).rejects.toMatchObject({
      code: "INVALID_RPC_RESPONSE",
    });
  });
  it("rejects non-SAC executable", async () => {
    const original = assetLedger().entries[0]!.val.toXdrObject();
    if (original.type !== 6) throw new Error();
    const contract = original.contractData.val;
    if (contract.type !== 19) throw new Error();
    const changed = assetLedger().entries[0]!.val.toXdrObject();
    if (changed.type !== 6 || changed.contractData.val.type !== 19)
      throw new Error();
    changed.contractData.val.instance.executable = {
      type: 0,
      wasmHash: new Uint8Array(32),
    };
    const reader = phase4Reader();
    reader.getLedgerEntries.mockResolvedValue({
      latestLedger: 100,
      entries: [
        {
          key: assetLedger().entries[0]!.key,
          val: xdr.LedgerEntryData.fromXdrObject(changed),
        },
      ],
    });
    await expect(verifyNativeAsset(config, reader)).rejects.toMatchObject({
      code: "ASSET_CONTRACT_UNAVAILABLE",
    });
  });
  it("rejects incorrect native decimals instead of assuming seven", async () => {
    const reader = phase4Reader();
    reader.getLedgerEntries.mockResolvedValue(assetLedger(8));
    await expect(verifyNativeAsset(config, reader)).rejects.toMatchObject({
      code: "ASSET_CONTRACT_UNAVAILABLE",
    });
  });
  it("requires network identity before account construction", async () => {
    const reader = phase4Reader();
    reader.getNetwork.mockResolvedValue({
      passphrase: Networks.PUBLIC,
      protocolVersion: 30,
    });
    await expect(
      buildTransfer(transferForm, config, reader, now),
    ).rejects.toMatchObject({ code: "NETWORK_MISMATCH" });
    expect(reader.getAccount).not.toHaveBeenCalled();
  });
  it("reports unfunded sources and does not invent a sequence", async () => {
    const reader = phase4Reader();
    reader.getAccount.mockRejectedValue(
      new Error(`Account not found: ${SOURCE}`),
    );
    await expect(
      buildTransfer(transferForm, config, reader, now),
    ).rejects.toMatchObject({ code: "ACCOUNT_NOT_FUNDED" });
  });
});
describe("simulation classification, evidence and preparation", () => {
  it("times out an actually stalled simulation request and refuses a mismatched RPC network", async () => {
    const built = await draft(),
      reader = phase4Reader();
    vi.useFakeTimers();
    reader.simulateTransaction.mockReturnValue(new Promise(() => {}));
    const pending = simulateUnsigned(
      built.draft.unsignedXdr,
      "TESTNET",
      config,
      reader,
      clock,
    );
    await vi.advanceTimersByTimeAsync(0);
    expect(reader.simulateTransaction).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(101);
    expect((await pending).error?.code).toBe("RPC_TIMEOUT");
    const wrong = phase4Reader();
    wrong.getNetwork.mockResolvedValue({
      passphrase: Networks.PUBLIC,
      protocolVersion: 30,
    });
    const result = await simulateUnsigned(
      built.draft.unsignedXdr,
      "TESTNET",
      config,
      wrong,
      clock,
    );
    expect(result.error?.code).toBe("NETWORK_MISMATCH");
    expect(wrong.simulateTransaction).not.toHaveBeenCalled();
  });
  it("accepts the observed documented string state-change types despite the SDK numeric declaration", () => {
    const record = new xdr.LedgerEntry({
      lastModifiedLedgerSeq: 100,
      data: assetLedger().entries[0]!.val,
      ext: xdr.LedgerEntryExt.v0(),
    });
    const response = {
      ...simulationFixture(),
      stateChanges: [
        {
          type: "updated",
          key: assetLedger().entries[0]!.key,
          before: record,
          after: record,
        },
      ],
    };
    const result = normalizeSimulation(response, now).result;
    expect(result.evidence.stateChanges?.[0]).toMatchObject({
      type: "updated",
      beforeXdr: record.toXdr("base64"),
      afterXdr: record.toXdr("base64"),
    });
  });
  it("withholds assembly for protocol-23+ archived-entry restoration in transaction data", async () => {
    const original = new SorobanDataBuilder()
      .setFootprint([], [assetLedger().entries[0]!.key])
      .build();
    const data = new xdr.SorobanTransactionData({
      resources: original.resources,
      resourceFee: 0n,
      ext: xdr.SorobanTransactionDataExt.resourceExt(
        new xdr.SorobanResourcesExtV0({ archivedSorobanEntries: [0] }),
      ),
    });
    const fixture = simulationFixture();
    if (!("transactionData" in fixture)) throw new Error();
    const restored = {
      ...fixture,
      transactionData: new SorobanDataBuilder(data),
    };
    const result = normalizeSimulation(restored, now).result;
    expect(result.status).toBe("RESTORE_REQUIRED");
    expect(result.evidence.restore).toMatchObject({
      mode: "ARCHIVED_ENTRIES",
      archivedEntryIndices: [0],
    });
    const built = await draft();
    const tx = TransactionBuilder.fromXdr(
      built.draft.unsignedXdr,
      Networks.TESTNET,
    ) as Transaction;
    expect(() => prepareUnsigned(tx, restored)).toThrow();
  });
  it("normalizes success and assembles an unsigned separate hash with exact resource fee once", async () => {
    const { draft: built } = await draft();
    const reader = phase4Reader(),
      result = await simulateUnsigned(
        built.unsignedXdr,
        "TESTNET",
        config,
        reader,
        clock,
      );
    expect(result.status).toBe("SUCCESS");
    expect(result.preparationError).toBeNull();
    expect(result.prepared).toMatchObject({
      fee: "1100",
      feeXlm: "0.00011",
      requiresSecurityReview: true,
    });
    expect(result.prepared?.hash).not.toBe(built.hash);
    expect(result.evidence.authorizations?.[0]).toMatchObject({
      authorization: "REQUESTED",
      credentialType: "sorobanCredentialsSourceAccount",
    });
    expect(result.evidence.diagnostics?.[0]?.data.value).toBe(
      "900719925474099312345",
    );
    expect(result.evidence.stateChanges).toBeNull();
    expect(result.analysis).toEqual({
      security: "NOT_RUN",
      intent: "NOT_RUN",
      movements: "NOT_RUN",
    });
    expect(result.validUntil).toBe("2030-01-01T00:01:00.000Z");
    expect(JSON.stringify(result)).not.toContain('"SAFE"');
  });
  it("preserves actual failure diagnostics separately from unavailable", async () => {
    const built = await draft(),
      reader = phase4Reader(),
      fixture = simulationFixture();
    reader.simulateTransaction.mockResolvedValue({
      _parsed: true,
      latestLedger: 100,
      events: fixture.events,
      error: "HostError: synthetic controlled failure",
    });
    const result = await simulateUnsigned(
      built.draft.unsignedXdr,
      "TESTNET",
      config,
      reader,
      clock,
    );
    expect(result.status).toBe("FAILED");
    expect(result.error?.message).toBe(
      "HostError: synthetic controlled failure",
    );
    expect(result.prepared).toBeNull();
    expect(result.evidence.diagnostics).toHaveLength(1);
  });
  it("keeps restore-required distinct and never constructs restoration", async () => {
    const built = await draft(),
      reader = phase4Reader(),
      fixture = simulationFixture();
    reader.simulateTransaction.mockResolvedValue({
      ...fixture,
      restorePreamble: {
        minResourceFee: "9007199254740993",
        transactionData: new SorobanDataBuilder().setResourceFee(
          "9007199254740993",
        ),
      },
    });
    const result = await simulateUnsigned(
      built.draft.unsignedXdr,
      "TESTNET",
      config,
      reader,
      clock,
    );
    expect(result.status).toBe("RESTORE_REQUIRED");
    expect(result.evidence.restore?.minResourceFee).toBe("9007199254740993");
    expect(result.prepared).toBeNull();
  });
  it.each([
    null,
    {},
    {
      _parsed: true,
      latestLedger: 100,
      events: [],
      transactionData: new SorobanDataBuilder(),
      minResourceFee: "100",
    },
    { ...simulationFixture(), minResourceFee: "1.5" },
    { ...simulationFixture(), latestLedger: "100" },
  ])("rejects missing/malformed response fields", async (value) => {
    const built = await draft(),
      reader = phase4Reader();
    reader.simulateTransaction.mockResolvedValue(value);
    const result = await simulateUnsigned(
      built.draft.unsignedXdr,
      "TESTNET",
      config,
      reader,
      clock,
    );
    expect(result.status).toBe("UNAVAILABLE");
    expect(result.prepared).toBeNull();
  });
  it("classifies unsupported response structure explicitly", () => {
    const result = normalizeSimulation(
      { _parsed: true, latestLedger: 100, events: [] },
      now,
    ).result;
    expect(result.status).toBe("UNSUPPORTED");
  });
  it("handles RPC outages without exposing exception internals", async () => {
    const built = await draft(),
      reader = phase4Reader();
    reader.simulateTransaction.mockRejectedValue(
      new Error("private upstream internal details"),
    );
    const result = await simulateUnsigned(
      built.draft.unsignedXdr,
      "TESTNET",
      config,
      reader,
      clock,
    );
    expect(result.status).toBe("UNAVAILABLE");
    expect(JSON.stringify(result)).not.toContain("private upstream");
  });
  it("enforces RPC timeouts", async () => {
    const built = await draft(),
      reader = phase4Reader();
    reader.simulateTransaction.mockRejectedValue(
      new BlockchainError(
        "RPC_TIMEOUT",
        "The blockchain request timed out.",
        true,
      ),
    );
    const result = await simulateUnsigned(
      built.draft.unsignedXdr,
      "TESTNET",
      config,
      reader,
      clock,
    );
    expect(result.error?.code).toBe("RPC_TIMEOUT");
    expect(result.status).toBe("UNAVAILABLE");
  });
  it("does not simulate signed, classic, unknown-contract, malformed or expired envelopes", async () => {
    const built = await draft();
    const signed = TransactionBuilder.fromXdr(
      built.draft.unsignedXdr,
      Networks.TESTNET,
    ) as Transaction;
    signed.sign(Keypair.random());
    const reader = phase4Reader();
    for (const input of [signed.toXdr(), transaction().toXdr(), "!!!"]) {
      const result = await simulateUnsigned(
        input,
        "TESTNET",
        config,
        reader,
        clock,
      );
      expect(result.status).toBe("UNSUPPORTED");
    }
    const expired = await simulateUnsigned(
      built.draft.unsignedXdr,
      "TESTNET",
      config,
      reader,
      () => new Date(now.getTime() + 300001),
    );
    expect(expired.error?.code).toBe("TRANSACTION_EXPIRED");
    expect(reader.simulateTransaction).not.toHaveBeenCalled();
  });
  it("rejects signed authorization/prepared input while preserving structural inspection", async () => {
    const built = await draft(),
      reader = phase4Reader();
    const result = await simulateUnsigned(
      built.draft.unsignedXdr,
      "TESTNET",
      config,
      reader,
      clock,
    );
    expect(() =>
      validateSimulationTransaction(
        result.prepared!.unsignedXdr,
        "TESTNET",
        now.getTime(),
      ),
    ).toThrow(/authorization/);
  });
  it("reports preparation failure without changing successful simulation classification", async () => {
    const built = await draft(),
      reader = phase4Reader();
    reader.simulateTransaction.mockResolvedValue({
      ...simulationFixture(),
      minResourceFee: "4294967296",
    });
    const result = await simulateUnsigned(
      built.draft.unsignedXdr,
      "TESTNET",
      config,
      reader,
      clock,
    );
    expect(result.status).toBe("SUCCESS");
    expect(result.prepared).toBeNull();
    expect(result.preparationError?.code).toBe(
      "TRANSACTION_PREPARATION_FAILED",
    );
  });
  it("never double counts an existing resource fee during reassembly", async () => {
    const built = await draft(),
      tx = TransactionBuilder.fromXdr(
        built.draft.unsignedXdr,
        Networks.TESTNET,
      ) as Transaction;
    const existing = TransactionBuilder.cloneFrom(tx, {
      fee: "100",
      sorobanData: new SorobanDataBuilder().setResourceFee(300n).build(),
    }).build();
    const simulation = simulationFixture();
    if (!("transactionData" in simulation)) throw new Error();
    const result = prepareUnsigned(existing, simulation);
    expect(result.fee).toBe("1100");
    expect(existing.fee).toBe("400");
  });
  it("bounds oversized evidence before recursive serialization", () => {
    const value = {
      ...simulationFixture(),
      events: Array(129).fill(simulationFixture().events[0]),
    };
    expect(() => normalizeSimulation(value, now)).toThrow();
  });
});
