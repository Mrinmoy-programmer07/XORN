// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  Address,
  Networks,
  Operation,
  StrKey,
  Transaction,
  xdr,
} from "@stellar/stellar-sdk/base";
import { decodeScVal } from "@/core/stellar/scval";
import { decodeTransaction } from "@/core/stellar/decoder";
import { readLimitedJson } from "@/server/stellar-http";
import { CONTRACT, SOURCE, payment, transaction } from "../fixtures/stellar";
vi.mock("server-only", () => ({}));
afterEach(() => vi.useRealTimers());

describe("independent Phase 2 review regressions", () => {
  it("preserves a valid leading UTF-8 BOM and bounds bytes before serialization", () => {
    const text = xdr.ScVal.scvString(new Uint8Array([239, 187, 191, 65]));
    expect(decodeScVal(text).value).toBe("\ufeffA");
    const large = xdr.ScVal.scvBytes(new Uint8Array(65537));
    const serialize = vi.spyOn(large, "toXdr");
    expect(() => decodeScVal(large)).toThrow(
      expect.objectContaining({ code: "VALUE_LIMIT_EXCEEDED" }),
    );
    expect(serialize).not.toHaveBeenCalled();
  });
  it("rejects v0 envelopes explicitly instead of treating them as v1", () => {
    const envelope = xdr.TransactionEnvelope.envelopeTypeTxV0(
      new xdr.TransactionV0Envelope({
        tx: new xdr.TransactionV0({
          sourceAccountEd25519: StrKey.decodeEd25519PublicKey(SOURCE),
          fee: 100,
          seqNum: 1n,
          timeBounds: null,
          memo: xdr.Memo.memoNone(),
          operations: [payment()],
          ext: xdr.TransactionV0Ext.v0(),
        }),
        signatures: [],
      }),
    );
    expect(() =>
      decodeTransaction(envelope.toXdr("base64"), "TESTNET"),
    ).toThrow(expect.objectContaining({ code: "UNSUPPORTED_TRANSACTION" }));
  });
  it("bounds a stalled request and classifies a broken client stream as bad input", async () => {
    vi.useFakeTimers();
    const makeRequest = (body: ReadableStream<Uint8Array>) =>
      new Request("http://localhost", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
        duplex: "half",
      } as RequestInit & { duplex: "half" });
    const pending = readLimitedJson(
      makeRequest(new ReadableStream()),
      10,
    ).catch((error) => error.code);
    await vi.advanceTimersByTimeAsync(8001);
    expect(await pending).toBe("INVALID_REQUEST");
    await expect(
      readLimitedJson(
        makeRequest(
          new ReadableStream({
            start(controller) {
              controller.error(new Error("client-body-failure"));
            },
          }),
        ),
        10,
      ),
    ).rejects.toMatchObject({ code: "INVALID_REQUEST" });
  });
  it.each(["scvString", "scvSymbol"] as const)(
    "retains invalid UTF-8 %s as unsupported raw evidence",
    (type) => {
      const value = xdr.ScVal[type](new Uint8Array([255]));
      expect(decodeScVal(value)).toMatchObject({
        supported: false,
        value: null,
        rawXdr: value.toXdr("base64"),
      });
    },
  );
  it("propagates unsupported nested values and reports partial value coverage", () => {
    const value = xdr.ScVal.scvVec([xdr.ScVal.scvLedgerKeyContractInstance()]);
    expect(decodeScVal(value).supported).toBe(false);
    const op = Operation.invokeHostFunction({
      func: xdr.HostFunction.hostFunctionTypeInvokeContract(
        new xdr.InvokeContractArgs({
          contractAddress: Address.fromString(CONTRACT).toScAddress(),
          functionName: "inspect",
          args: [value],
        }),
      ),
    });
    const decoded = decodeTransaction(transaction([op]).toXdr(), "TESTNET");
    expect(decoded.coverage).toMatchObject({
      unsupportedValues: 1,
      simulation: "NOT_RUN",
      securityAnalysis: "NOT_RUN",
    });
    expect(decoded.limitations.join(" ")).toContain("uninterpreted Soroban");
  });
  it("does not present a lossy contract function name as decoded text", () => {
    const op = Operation.invokeHostFunction({
      func: xdr.HostFunction.hostFunctionTypeInvokeContract(
        new xdr.InvokeContractArgs({
          contractAddress: Address.fromString(CONTRACT).toScAddress(),
          functionName: new Uint8Array([255]),
          args: [],
        }),
      ),
    });
    const decoded = decodeTransaction(transaction([op]).toXdr(), "TESTNET");
    expect(decoded.operations[0]).toMatchObject({
      kind: "UNSUPPORTED",
      rawXdr: op.toXdr("base64"),
    });
  });
  it("checks semantic recursion limits before allocating SDK serialization", () => {
    let value: xdr.ScVal = xdr.ScVal.scvVoid();
    for (let depth = 0; depth < 34; depth++) value = xdr.ScVal.scvVec([value]);
    const serialize = vi.spyOn(value, "toXdr");
    expect(() => decodeScVal(value)).toThrow(
      expect.objectContaining({ code: "VALUE_LIMIT_EXCEEDED" }),
    );
    expect(serialize).not.toHaveBeenCalled();
  });
  it("does not wait indefinitely for an oversized request's cancellation", async () => {
    vi.useFakeTimers();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(11));
      },
      cancel() {
        return new Promise<void>(() => {});
      },
    });
    const request = new Request("http://localhost", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: stream,
      duplex: "half",
    } as RequestInit & { duplex: "half" });
    const result = readLimitedJson(request, 10).then(
      () => "RESOLVED",
      (error: { code: string }) => error.code,
    );
    await vi.advanceTimersByTimeAsync(8001);
    expect(await Promise.race([result, Promise.resolve("STILL_PENDING")])).toBe(
      "XDR_SIZE_LIMIT_EXCEEDED",
    );
  });
  it("derives the transaction hash from explicit context rather than proving a network", () => {
    const tx = transaction([payment()]);
    const publicHash = Buffer.from(
      new Transaction(tx.toXdr(), Networks.PUBLIC).hash(),
    ).toString("hex");
    const decoded = decodeTransaction(tx.toXdr(), "TESTNET");
    expect(decoded.hash).toBe(Buffer.from(tx.hash()).toString("hex"));
    expect(decoded.hash).not.toBe(publicHash);
    expect(() => decodeTransaction(tx.toXdr(), "PUBLIC")).toThrow(
      expect.objectContaining({ code: "NETWORK_MISMATCH" }),
    );
  });
});
