// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import {
  Keypair,
  Address,
  nativeToScVal,
  TransactionBuilder,
  Networks,
  xdr,
} from "@stellar/stellar-sdk/base";
import { executionFixture } from "../fixtures/execution";
import { CONTRACT, RECIPIENT } from "../fixtures/stellar";
import {
  validateExecution,
  createSecureExecutionService,
} from "@/server/execution-service";
import { normalizeTransactionStatus } from "@/core/transactions/confirmation";
import {
  executionScope,
  parseExecutionTransaction,
  verifySourceSignature,
} from "@/core/transactions/execution-scope";
import { signedRequestSchema } from "@/core/transactions/execution-model";
import { transitionExecutionStage } from "@/core/transactions/execution-state";
vi.mock("server-only", () => ({}));
describe("Phase 8 offline signature and execution enforcement", () => {
  it("rejects ledger/server clock discrepancy explicitly without relaxing the two-second guard", async () => {
    const f = executionFixture();
    f.reader.getLatestLedger.mockResolvedValue({
      id: "c".repeat(64),
      sequence: 100,
      protocolVersion: 30,
      closeTime: String(f.seconds + 4),
    });
    await expect(
      createSecureExecutionService(f.options).submit(f.request),
    ).rejects.toMatchObject({ code: "REVIEW_CLOCK_SKEW" });
    expect(f.rpc.sendTransaction).not.toHaveBeenCalled();
  });
  it.each([
    "amount",
    "recipient",
    "asset",
    "invocationSource",
    "authorization",
    "nestedAuthorization",
  ])(
    "rejects changed %s even when the altered body has a valid source signature",
    async (field) => {
      const f = executionFixture(),
        wire = f.tx.toEnvelope().toXdrObject();
      if (wire.type !== 2) throw new Error("Fixture envelope");
      wire.v1.signatures = [];
      const body = wire.v1.tx.operations[0]!.body;
      if (body.type !== 24 || body.invokeHostFunctionOp.hostFunction.type !== 0)
        throw new Error("Fixture invocation");
      const host = body.invokeHostFunctionOp;
      if (host.hostFunction.type !== 0)
        throw new Error("Fixture contract call");
      const call = host.hostFunction.invokeContract;
      if (field === "amount")
        call.args[2] = nativeToScVal(3n, { type: "i128" }).toXdrObject();
      if (field === "recipient")
        call.args[1] = new Address(f.source).toScVal().toXdrObject();
      if (field === "asset")
        call.contractAddress = new Address(CONTRACT)
          .toScAddress()
          .toXdrObject();
      if (field === "invocationSource")
        call.args[0] = new Address(RECIPIENT).toScVal().toXdrObject();
      if (field === "authorization") host.auth = [];
      if (field === "nestedAuthorization")
        host.auth[0]!.rootInvocation.subInvocations = [
          { ...host.auth[0]!.rootInvocation, subInvocations: [] },
        ];
      const tx = parseExecutionTransaction(
        xdr.TransactionEnvelope.fromXdrObject(wire).toXdr("base64"),
      );
      tx.sign(f.key);
      expect(() => verifySourceSignature(tx)).not.toThrow();
      await expect(
        createSecureExecutionService(f.options).submit({
          ...f.request,
          signedXdr: tx.toXDR(),
        }),
      ).rejects.toMatchObject({ code: "REVIEW_BINDING_MISMATCH" });
      expect(f.rpc.sendTransaction).not.toHaveBeenCalled();
      expect(() => executionScope(tx)).toThrow();
    },
  );
  it("treats contradictory ERROR/txSuccess acknowledgements as unknown without retrying broadcast", async () => {
    const f = executionFixture();
    f.rpc.sendTransaction.mockResolvedValue({
      hash: f.hash,
      status: "ERROR",
      latestLedger: 100,
      latestLedgerCloseTime: f.seconds,
      errorResult: new xdr.TransactionResult({
        feeCharged: 0n,
        result: xdr.TransactionResultResult.txSuccess([]),
        ext: xdr.TransactionResultExt.v0(),
      }),
    });
    expect(
      (await createSecureExecutionService(f.options).submit(f.request)).state,
    ).toBe("UNKNOWN_OUTCOME");
    expect(f.rpc.sendTransaction).toHaveBeenCalledOnce();
  });
  it("rejects direct review-to-signature, review-to-submit and invalidated-to-submit transitions", () => {
    expect(() =>
      transitionExecutionStage("REVIEW_ELIGIBLE", "AWAITING_WALLET_SIGNATURE"),
    ).toThrow();
    expect(() =>
      transitionExecutionStage("REVIEW_ELIGIBLE", "SUBMITTING"),
    ).toThrow();
    expect(() =>
      transitionExecutionStage("INVALIDATED", "SUBMITTING"),
    ).toThrow();
    expect(
      transitionExecutionStage(
        "VALIDATING_SIGNATURE",
        "AWAITING_SUBMISSION_APPROVAL",
      ),
    ).toBe("AWAITING_SUBMISSION_APPROVAL");
  });
  it("validates the exact Testnet signature and source account before and after signing", async () => {
    const f = executionFixture();
    expect(
      await validateExecution(
        { ...f.request, signedXdr: undefined, xdr: f.unsignedXdr },
        false,
        f.options,
      ).catch(() => null),
    ).toBeNull(); // strict schemas reject foreign fields
    const { signedXdr, ...common } = f.request;
    expect(
      (
        await validateExecution(
          { ...common, xdr: f.unsignedXdr },
          false,
          f.options,
        )
      ).validation.hash,
    ).toBe(f.hash);
    expect(
      (await validateExecution({ ...common, signedXdr }, true, f.options))
        .validation.signer,
    ).toBe(f.source);
    expect(f.rpc.sendTransaction).not.toHaveBeenCalled();
  });
  it("rejects missing, forged, extra, and wrong-network signatures", async () => {
    const f = executionFixture();
    await expect(
      validateExecution(
        { ...f.request, signedXdr: f.unsignedXdr },
        true,
        f.options,
      ),
    ).rejects.toMatchObject({ code: "INVALID_SIGNATURE" });
    const tx = parseExecutionTransaction(f.unsignedXdr);
    tx.sign(Keypair.random());
    expect(() => verifySourceSignature(tx)).toThrow();
    tx.sign(f.key);
    expect(() => verifySourceSignature(tx)).toThrow();
    const wrong = TransactionBuilder.fromXdr(f.unsignedXdr, Networks.PUBLIC);
    wrong.sign(f.key);
    await expect(
      validateExecution(
        { ...f.request, signedXdr: wrong.toXDR() },
        true,
        f.options,
      ),
    ).rejects.toMatchObject({ code: "INVALID_SIGNATURE" });
  });
  it.each(["fee", "seqNum", "sourceAccount", "operations", "cond", "ext"])(
    "rejects mutation of reviewed %s before broadcasting",
    async (field) => {
      const f = executionFixture(),
        wire = f.tx.toEnvelope().toXdrObject();
      if (wire.type !== 2) throw new Error();
      if (field === "fee") wire.v1.tx.fee++;
      if (field === "seqNum") wire.v1.tx.seqNum++;
      if (field === "sourceAccount")
        wire.v1.tx.sourceAccount = Keypair.random()
          .xdrMuxedAccount()
          .toXdrObject();
      if (field === "operations") wire.v1.tx.operations = [];
      if (field === "cond" && wire.v1.tx.cond.type === 1)
        wire.v1.tx.cond.timeBounds.maxTime++;
      if (field === "ext" && wire.v1.tx.ext.v === 1)
        wire.v1.tx.ext.sorobanData.resourceFee++;
      await expect(
        createSecureExecutionService(f.options).submit({
          ...f.request,
          signedXdr:
            xdr.TransactionEnvelope.fromXdrObject(wire).toXdr("base64"),
        }),
      ).rejects.toThrow();
      expect(f.rpc.sendTransaction).not.toHaveBeenCalled();
    },
  );
  it("blocks changed sequence, disabled or insufficient master and extra signers", async () => {
    const f = executionFixture();
    for (const val of [
      f.account(43n),
      f.account(42n, [0, 0, 0, 0]),
      f.account(42n, [1, 1, 2, 1]),
      f.account(
        42n,
        [1, 0, 0, 0],
        [
          new xdr.Signer({
            key: xdr.SignerKey.signerKeyTypeEd25519(
              Keypair.random().rawPublicKey(),
            ),
            weight: 1,
          }),
        ],
      ),
    ]) {
      f.reader.getLedgerEntries.mockImplementation(async (...keys) => ({
        latestLedger: 100,
        entries: keys.map((key) => ({ key, val })),
      }));
      await expect(
        validateExecution(f.request, true, f.options),
      ).rejects.toThrow();
    }
  });
  it("rejects fabricated approvals, altered intent/policy, missing artifact and unsupported network", async () => {
    const f = executionFixture(),
      service = createSecureExecutionService(f.options);
    for (const request of [
      { ...f.request, eligible: true },
      { ...f.request, artifact: "fake" },
      { ...f.request, artifact: undefined },
      { ...f.request, network: "PUBLIC" },
      { ...f.request, intent: { ...f.intent, expectedAmount: "1" } },
      { ...f.request, policy: { maximumAgeMs: 30000 } },
    ])
      await expect(service.submit(request)).rejects.toThrow();
    expect(f.rpc.sendTransaction).not.toHaveBeenCalled();
    expect(
      signedRequestSchema.safeParse({
        ...f.request,
        signedXdr: "a".repeat(91481),
      }).success,
    ).toBe(false);
  });
  it.each(["PENDING", "DUPLICATE", "TRY_AGAIN_LATER", "ERROR"] as const)(
    "classifies SDK send status %s without inventing confirmation",
    async (status) => {
      const f = executionFixture();
      const errorResult = new xdr.TransactionResult({
        feeCharged: 0n,
        result: xdr.TransactionResultResult.txBadSeq(),
        ext: xdr.TransactionResultExt.v0(),
      });
      f.rpc.sendTransaction.mockResolvedValue({
        hash: f.hash,
        status,
        latestLedger: 100,
        latestLedgerCloseTime: f.seconds,
        ...(status === "ERROR" ? { errorResult } : {}),
      });
      const service = createSecureExecutionService(f.options),
        result = await service.submit(f.request);
      expect(result.state).toBe(
        status === "ERROR"
          ? "FAILED"
          : status === "TRY_AGAIN_LATER"
            ? "UNKNOWN_OUTCOME"
            : "PENDING_CONFIRMATION",
      );
      expect((await service.submit(f.request)).hash).toBe(f.hash);
      expect(f.rpc.sendTransaction).toHaveBeenCalledOnce();
      await expect(
        service.submit({
          ...f.request,
          intent: { ...f.intent, expectedAmount: "1" },
        }),
      ).rejects.toThrow();
    },
  );
  it("keeps ambiguous writes to one attempt and the original hash, blocks concurrent duplicate", async () => {
    const f = executionFixture();
    let release!: () => void;
    f.rpc.sendTransaction.mockImplementation(
      () =>
        new Promise((_, reject) => {
          release = () => reject(new Error("timeout"));
        }),
    );
    const service = createSecureExecutionService(f.options),
      pending = service.submit(f.request);
    await vi.waitFor(() =>
      expect(f.rpc.sendTransaction).toHaveBeenCalledOnce(),
    );
    await expect(service.submit(f.request)).rejects.toMatchObject({
      code: "SUBMISSION_IN_PROGRESS",
    });
    release();
    expect(await pending).toMatchObject({
      hash: f.hash,
      state: "UNKNOWN_OUTCOME",
    });
    expect(f.rpc.sendTransaction).toHaveBeenCalledOnce();
  });
  it("blocks expired, stale and wrong RPC identity, without calling send", async () => {
    const f = executionFixture();
    await expect(
      createSecureExecutionService({
        ...f.options,
        clock: () => new Date(f.now.getTime() + 60001),
      }).submit(f.request),
    ).rejects.toMatchObject({ code: "REVIEW_EXPIRED" });
    f.reader.getLatestLedger.mockResolvedValue({
      id: "c".repeat(64),
      sequence: 113,
      protocolVersion: 30,
      closeTime: String(f.seconds),
    });
    f.reader.getLedgerEntries.mockImplementation(async (...keys) => ({
      latestLedger: 113,
      entries: keys.map((key) => ({ key, val: f.account() })),
    }));
    await expect(
      createSecureExecutionService(f.options).submit(f.request),
    ).rejects.toMatchObject({ code: "REVIEW_STALE" });
    f.reader.getNetwork.mockResolvedValue({
      passphrase: Networks.PUBLIC,
      protocolVersion: 30,
    });
    await expect(
      createSecureExecutionService(f.options).submit(f.request),
    ).rejects.toThrow();
    expect(f.rpc.sendTransaction).not.toHaveBeenCalled();
  });
  it("normalizes genuine-shaped confirmed/failed/not-found evidence and rejects inconsistent hashes", () => {
    const f = executionFixture();
    const success = {
      status: "SUCCESS",
      txHash: f.hash,
      latestLedger: 100,
      latestLedgerCloseTime: f.seconds,
      ledger: 100,
      createdAt: f.seconds,
      feeBump: false,
      envelopeXdr: f.tx.toEnvelope(),
      resultXdr: new xdr.TransactionResult({
        feeCharged: 1100n,
        result: xdr.TransactionResultResult.txSuccess([]),
        ext: xdr.TransactionResultExt.v0(),
      }),
    };
    expect(normalizeTransactionStatus(f.hash, success).receipt).toMatchObject({
      hash: f.hash,
      feeCharged: "1100",
      observedTransfer: null,
    });
    expect(
      normalizeTransactionStatus(f.hash, {
        ...success,
        status: "FAILED",
        resultXdr: new xdr.TransactionResult({
          feeCharged: 100n,
          result: xdr.TransactionResultResult.txFailed([]),
          ext: xdr.TransactionResultExt.v0(),
        }),
      }).status,
    ).toBe("FAILED");
    expect(
      normalizeTransactionStatus(f.hash, {
        status: "NOT_FOUND",
        txHash: f.hash,
        latestLedger: 100,
        latestLedgerCloseTime: String(f.seconds),
      }).status,
    ).toBe("NOT_FOUND");
    expect(() => normalizeTransactionStatus("a".repeat(64), success)).toThrow();
    expect(() =>
      executionScope(parseExecutionTransaction(f.unsignedXdr)),
    ).not.toThrow();
  });
});
