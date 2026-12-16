import { xdr } from "@stellar/stellar-sdk/base";
import { checkXdrResources } from "@/core/stellar/resource-limits";
import { BlockchainError } from "@/core/stellar/errors";
import { parseBaseUnits, MAX_TOKEN_AMOUNT } from "@/utils/amount";
export const ANALYSIS_LIMITS = {
  depth: 8,
  nodes: 128,
  arguments: 16,
  argumentBytes: 4096,
} as const;
export function readEvidence<T>(
  raw: string,
  parse: (bytes: Uint8Array) => T,
): T {
  if (!raw || raw.length > 90000 || !/^[A-Za-z0-9+/]*={0,2}$/.test(raw))
    throw new Error("Unsupported evidence encoding.");
  const bytes = Buffer.from(raw, "base64");
  if (bytes.length > 65536 || bytes.toString("base64") !== raw)
    throw new Error("Noncanonical or oversized evidence.");
  const value = parse(bytes);
  checkXdrResources(value, { depth: 64, nodes: 20000, bytes: 65536 });
  return value;
}
export function exactTokenAmount(value: xdr.ScVal) {
  if (value.type !== "scvI128")
    throw new Error("An exact i128 token quantity is required.");
  const wire = value.toJson();
  if (
    !wire ||
    typeof wire !== "object" ||
    !("i128" in wire) ||
    typeof wire.i128 !== "string"
  )
    throw new Error("Invalid i128.");
  return parseBaseUnits(wire.i128, MAX_TOKEN_AMOUNT).toString();
}
export function analysisLimit(): never {
  throw new BlockchainError(
    "VALUE_LIMIT_EXCEEDED",
    "Authorization analysis exceeds its depth, node or argument budget.",
  );
}
