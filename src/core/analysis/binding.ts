import {
  Networks,
  Transaction,
  TransactionBuilder,
  SorobanDataBuilder,
  xdr,
} from "@stellar/stellar-sdk/base";
import type { SimulationResult } from "@/core/simulation";
import { BlockchainError } from "@/core/stellar/errors";
export function verifyPreparedBinding(
  originalXdr: string,
  sim: SimulationResult,
) {
  if (!sim.prepared) return "NOT_APPLICABLE" as const;
  try {
    const original = TransactionBuilder.fromXdr(originalXdr, Networks.TESTNET),
      prepared = TransactionBuilder.fromXdr(
        sim.prepared.unsignedXdr,
        Networks.TESTNET,
      );
    if (
      !(original instanceof Transaction) ||
      !(prepared instanceof Transaction) ||
      prepared.signatures.length ||
      Buffer.from(prepared.hash()).toString("hex") !== sim.prepared.hash ||
      sim.prepared.hash === sim.originalHash
    )
      throw new Error();
    const originalEnvelope = original.toEnvelope();
    if (
      originalEnvelope.type !== "envelopeTypeTx" ||
      sim.fees.minimumResource === null
    )
      throw new Error();
    const existing =
      originalEnvelope.v1.tx.ext.type === "sorobanData"
        ? originalEnvelope.v1.tx.ext.sorobanData.resourceFee
        : 0n;
    const expected =
      BigInt(original.fee) - existing + BigInt(sim.fees.minimumResource);
    if (
      expected < 0n ||
      expected > 4294967295n ||
      prepared.fee !== expected.toString() ||
      prepared.fee !== sim.prepared.fee ||
      prepared.fee !== sim.fees.prepared
    )
      throw new Error();
    const a = original.toEnvelope().toXdrObject(),
      b = prepared.toEnvelope().toXdrObject();
    if (
      a.type !== 2 ||
      b.type !== 2 ||
      a.v1.tx.operations.length !== 1 ||
      b.v1.tx.operations.length !== 1
    )
      throw new Error();
    const aOp = a.v1.tx.operations[0]!,
      bOp = b.v1.tx.operations[0]!;
    if (
      aOp.body.type !== 24 ||
      bOp.body.type !== 24 ||
      !sim.evidence.transactionData ||
      sim.fees.minimumResource === null
    )
      throw new Error();
    const requested = sim.evidence.authorizations;
    if (
      !requested ||
      bOp.body.invokeHostFunctionOp.auth.length !== requested.length ||
      bOp.body.invokeHostFunctionOp.auth.some(
        (entry, i) =>
          xdr.SorobanAuthorizationEntry.fromXdrObject(entry).toXdr("base64") !==
          requested[i]!.rawXdr,
      )
    )
      throw new Error();
    const data = new SorobanDataBuilder(sim.evidence.transactionData)
      .setResourceFee(BigInt(sim.fees.minimumResource))
      .build();
    if (
      b.v1.tx.ext.v !== 1 ||
      xdr.SorobanTransactionData.fromXdrObject(b.v1.tx.ext.sorobanData).toXdr(
        "base64",
      ) !== data.toXdr("base64")
    )
      throw new Error();
    // Comparison-only wire copies: restore only the documented assembly changes.
    b.v1.tx.fee = a.v1.tx.fee;
    b.v1.tx.ext = a.v1.tx.ext;
    bOp.body.invokeHostFunctionOp.auth = aOp.body.invokeHostFunctionOp.auth;
    if (
      xdr.TransactionEnvelope.fromXdrObject(b).toXdr("base64") !==
      original.toXdr()
    )
      throw new Error();
    return "SUPPORTED" as const;
  } catch {
    throw new BlockchainError(
      "INVALID_REQUEST",
      "Prepared transaction evidence does not bind to the original simulation.",
    );
  }
}
