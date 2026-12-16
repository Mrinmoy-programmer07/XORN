import {
  Networks,
  Transaction,
  TransactionBuilder,
  xdr,
} from "@stellar/stellar-sdk/base";
import { stellarNetworkSchema, baseUnitAmountSchema } from "../shared";
import type { DecodedTransaction } from "../transaction";
import { fromBaseUnits } from "../../utils/amount";
import { BlockchainError } from "./errors";
import { decodeOperation } from "./operations";
import { checkXdrResources } from "./resource-limits";

export const DEFAULT_MAX_XDR_BYTES = 65536;
function boundStructure(value: unknown, depth = 0, budget = { nodes: 0 }) {
  if (++budget.nodes > 20000 || depth > 64)
    throw new BlockchainError(
      "VALUE_LIMIT_EXCEEDED",
      "The envelope structure exceeds the supported nesting or node limit.",
    );
  if (value && typeof value === "object")
    for (const child of Object.values(value))
      boundStructure(child, depth + 1, budget);
}
export function decodeTransaction(
  input: string,
  network: unknown,
  maxBytes = DEFAULT_MAX_XDR_BYTES,
): DecodedTransaction {
  if (!stellarNetworkSchema.safeParse(network).success)
    throw new BlockchainError(
      "NETWORK_MISMATCH",
      "An explicit TESTNET network context is required.",
    );
  if (
    !Number.isInteger(maxBytes) ||
    maxBytes < 1024 ||
    maxBytes > DEFAULT_MAX_XDR_BYTES
  )
    throw new BlockchainError(
      "XDR_SIZE_LIMIT_EXCEEDED",
      "Invalid XDR size limit.",
    );
  if (typeof input !== "string")
    throw new BlockchainError(
      "INVALID_XDR",
      "Provide a Base64 transaction envelope.",
    );
  const maxEncoded = Math.ceil(maxBytes / 3) * 4;
  if (input.length > maxEncoded + 4096)
    throw new BlockchainError(
      "XDR_SIZE_LIMIT_EXCEEDED",
      "Transaction envelope exceeds the input limit.",
    );
  const base64 = input.replace(/[\r\n\t ]/g, "");
  if (base64.length > maxEncoded)
    throw new BlockchainError(
      "XDR_SIZE_LIMIT_EXCEEDED",
      "Transaction envelope exceeds the byte limit.",
    );
  if (
    !base64.length ||
    base64.length % 4 ||
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
      base64,
    )
  )
    throw new BlockchainError(
      "INVALID_XDR",
      "The envelope must use valid padded Base64 encoding.",
    );
  const bytes = Buffer.from(base64, "base64");
  if (bytes.length > maxBytes)
    throw new BlockchainError(
      "XDR_SIZE_LIMIT_EXCEEDED",
      "Transaction envelope exceeds the byte limit.",
    );
  if (bytes.toString("base64") !== base64)
    throw new BlockchainError(
      "INVALID_XDR",
      "The envelope must use canonical Base64 encoding.",
    );
  try {
    const envelope = xdr.TransactionEnvelope.fromXdr(bytes);
    if (envelope.type !== "envelopeTypeTx")
      throw new BlockchainError(
        "UNSUPPORTED_TRANSACTION",
        "Only v1 transaction envelopes are supported; fee-bump and v0 envelopes are inspection-unsupported.",
      );
    // Bound typed evidence before toJson recursively materializes it.
    checkXdrResources(envelope, { depth: 64, nodes: 20000, bytes: maxBytes });
    boundStructure(envelope.toJson());
    const tx = TransactionBuilder.fromXdr(envelope, Networks.TESTNET);
    if (!(tx instanceof Transaction))
      throw new BlockchainError(
        "UNSUPPORTED_TRANSACTION",
        "Unsupported transaction envelope.",
      );
    const raw = envelope.v1.tx;
    if (raw.operations.length === 0 || raw.operations.length > 100)
      throw new BlockchainError(
        "UNSUPPORTED_TRANSACTION",
        "Transactions must contain 1 through 100 operations.",
      );
    const operations = raw.operations.map(decodeOperation);
    const unsupportedOperations = operations.filter(
      (op) => op.kind === "UNSUPPORTED" || op.kind === "INVOKE_HOST_FUNCTION",
    ).length;
    const countUnsupportedValues = (value: unknown): number => {
      if (!value || typeof value !== "object") return 0;
      if (
        "supported" in value &&
        value.supported === false &&
        "rawXdr" in value
      )
        return 1;
      return Object.values(value).reduce<number>(
        (total, child) => total + countUnsupportedValues(child),
        0,
      );
    };
    const unsupportedValues = operations.reduce(
      (total, op) =>
        total +
        (op.kind === "CONTRACT_INVOCATION"
          ? countUnsupportedValues(op.arguments)
          : 0),
      0,
    );
    return {
      network: "TESTNET",
      envelopeType: "envelopeTypeTx",
      sourceAccount: tx.source,
      sequence: tx.sequence,
      fee: baseUnitAmountSchema.parse(tx.fee),
      feeXlm: fromBaseUnits(tx.fee, 7),
      hash: Buffer.from(tx.hash()).toString("hex"),
      operationCount: operations.length,
      operations,
      memo: raw.memo.toJson(),
      timeBounds: tx.timeBounds ?? null,
      ledgerBounds: tx.ledgerBounds ?? null,
      preconditions: raw.cond.toJson(),
      signatures: {
        present: tx.signatures.length > 0,
        count: tx.signatures.length,
        verified: false,
      },
      sorobanData:
        raw.ext.type === "sorobanData"
          ? {
              rawXdr: raw.ext.sorobanData.toXdr("base64"),
              details: raw.ext.sorobanData.toJson(),
            }
          : null,
      rawEnvelopeXdr: envelope.toXdr("base64"),
      coverage: {
        supportedOperations: operations.length - unsupportedOperations,
        unsupportedOperations,
        unsupportedValues,
        securityAnalysis: "NOT_RUN",
        simulation: "NOT_RUN",
      },
      limitations: [
        "Structural inspection only; decoding does not validate transaction execution or safety.",
        "TESTNET is supplied by the caller; unsigned XDR does not independently prove its network. The supplied context determines the hash.",
        "Signatures and authorization entries are retained but not verified. Signed envelopes are inspection-only.",
        "Declared operations and transfer-like arguments do not prove predicted or actual asset movements.",
        "Simulation, authorization security analysis and intent verification have not run.",
        ...(unsupportedValues
          ? [
              "Function arguments contain uninterpreted Soroban values; value coverage is partial and raw XDR is retained.",
            ]
          : []),
        ...(unsupportedOperations
          ? [
              "Unsupported semantics are retained as raw XDR; decoding coverage is partial.",
            ]
          : []),
      ],
    };
  } catch (error) {
    if (error instanceof BlockchainError) throw error;
    throw new BlockchainError(
      "INVALID_XDR",
      "The envelope could not be decoded as a supported Stellar transaction.",
    );
  }
}
