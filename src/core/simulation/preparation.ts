import {
  Networks,
  SorobanDataBuilder,
  type Transaction,
} from "@stellar/stellar-sdk/base";
import { assembleTransaction, Api } from "@stellar/stellar-sdk/rpc";
import { BlockchainError } from "@/core/stellar/errors";
import { fromBaseUnits } from "@/utils/amount";
import { rawXdr } from "./evidence";
export function prepareUnsigned(
  original: Transaction,
  simulation: Api.SimulateTransactionSuccessResponse,
) {
  try {
    if (
      original.networkPassphrase !== Networks.TESTNET ||
      original.signatures.length ||
      Api.isSimulationRestore(simulation)
    )
      throw new Error();
    const simulatedData = simulation.transactionData.build();
    if (
      simulatedData.ext.type === "resourceExt" &&
      simulatedData.ext.resourceExt.archivedSorobanEntries.length
    )
      throw new Error();
    const envelope = original.toEnvelope();
    if (envelope.type !== "envelopeTypeTx") throw new Error();
    const existing =
      envelope.v1.tx.ext.type === "sorobanData"
        ? envelope.v1.tx.ext.sorobanData.resourceFee
        : 0n;
    const inclusion = BigInt(original.fee) - existing,
      resource = BigInt(simulation.minResourceFee),
      expected = inclusion + resource;
    if (inclusion < 0n || resource < 0n || expected > 4294967295n)
      throw new Error();
    // Preserve original RPC data; explicitly set the quoted resource fee on the assembly copy.
    const data = new SorobanDataBuilder(
      simulation.transactionData.build(),
    ).setResourceFee(resource);
    const prepared = assembleTransaction(original, {
      ...simulation,
      transactionData: data,
    }).build();
    if (
      prepared.networkPassphrase !== Networks.TESTNET ||
      prepared.signatures.length ||
      prepared.fee !== expected.toString() ||
      prepared.source !== original.source ||
      prepared.sequence !== original.sequence ||
      JSON.stringify(prepared.timeBounds) !==
        JSON.stringify(original.timeBounds)
    )
      throw new Error();
    const before = original.operations[0],
      after = prepared.operations[0];
    if (
      !before ||
      !after ||
      before.type !== "invokeHostFunction" ||
      after.type !== "invokeHostFunction" ||
      before.func.toXdr("base64") !== after.func.toXdr("base64") ||
      before.source !== after.source
    )
      throw new Error();
    const hash = Buffer.from(prepared.hash()).toString("hex");
    return {
      unsignedXdr: rawXdr(prepared.toEnvelope()),
      hash,
      fee: prepared.fee,
      feeXlm: fromBaseUnits(prepared.fee, 7),
      requiresSecurityReview: true as const,
      changes: [
        "Soroban resource/footprint data copied from simulation.",
        "Resource fee set to the simulated minimum on a separate assembly copy.",
        "Recorded requested authorization entries inserted; no authorization signatures obtained.",
        `Fee changed from ${original.fee} to ${prepared.fee} stroops; the original hash and XDR remain recorded.`,
        "No security review or signing approval is implied.",
      ],
    };
  } catch {
    throw new BlockchainError(
      "TRANSACTION_PREPARATION_FAILED",
      "Simulation completed, but unsigned assembly could not be validated.",
      false,
      undefined,
      "Keep the original evidence; do not treat this transaction as ready to sign.",
    );
  }
}
