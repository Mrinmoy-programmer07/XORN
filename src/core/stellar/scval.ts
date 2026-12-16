import { Address, scValToNative, xdr } from "@stellar/stellar-sdk/base";
import { BlockchainError } from "./errors";
import { checkXdrResources } from "./resource-limits";

export interface ScValue {
  type: string;
  supported: boolean;
  value: unknown;
  rawXdr?: string;
}
export const VALUE_LIMITS = { depth: 32, nodes: 2048, bytes: 65536 } as const;
export function decodeScVal(
  input: xdr.ScVal,
  limits: { depth: number; nodes: number; bytes: number } = VALUE_LIMITS,
): ScValue {
  if (
    !Number.isInteger(limits.depth) ||
    limits.depth < 0 ||
    limits.depth > 32 ||
    !Number.isInteger(limits.nodes) ||
    limits.nodes < 1 ||
    limits.nodes > 2048 ||
    !Number.isInteger(limits.bytes) ||
    limits.bytes < 1 ||
    limits.bytes > 65536
  )
    throw new BlockchainError(
      "VALUE_LIMIT_EXCEEDED",
      "Invalid Soroban decoding limits.",
    );
  let nodes = 0;
  function visit(value: xdr.ScVal, depth: number): ScValue {
    if (++nodes > limits.nodes || depth > limits.depth)
      throw new BlockchainError(
        "VALUE_LIMIT_EXCEEDED",
        "Soroban value exceeds the supported depth or node limit.",
      );
    const type = value.type;
    switch (type) {
      case "scvBool":
        return { type, supported: true, value: value.b };
      case "scvVoid":
        return { type, supported: true, value: null };
      case "scvU32":
      case "scvI32":
      case "scvU64":
      case "scvI64":
      case "scvU128":
      case "scvI128":
      case "scvU256":
      case "scvI256": {
        const integer: unknown = scValToNative(value);
        if (typeof integer !== "bigint" && typeof integer !== "number")
          throw new BlockchainError("INVALID_XDR", "Invalid integer ScVal.");
        return { type, supported: true, value: integer.toString() };
      }
      case "scvString":
      case "scvSymbol": {
        const bytes = type === "scvString" ? value.str.bytes : value.sym.bytes;
        try {
          return {
            type,
            supported: true,
            value: new TextDecoder("utf-8", {
              fatal: true,
              ignoreBOM: true,
            }).decode(bytes),
          };
        } catch {
          return {
            type,
            supported: false,
            value: null,
            rawXdr: value.toXdr("base64"),
          };
        }
      }
      case "scvAddress":
        return {
          type,
          supported: true,
          value: Address.fromScAddress(value.address).toString(),
        };
      case "scvBytes":
        return {
          type,
          supported: true,
          value: {
            encoding: "base64",
            data: Buffer.from(value.bytes.value).toString("base64"),
          },
        };
      case "scvVec": {
        const children =
          value.vec === null
            ? null
            : value.vec.map((child) => visit(child, depth + 1));
        return {
          type,
          supported: children?.every((child) => child.supported) ?? true,
          value: children,
        };
      }
      case "scvMap": {
        const children =
          value.map === null
            ? null
            : value.map.map((entry) => ({
                key: visit(entry.key, depth + 1),
                value: visit(entry.val, depth + 1),
              }));
        return {
          type,
          supported:
            children?.every(
              (entry) => entry.key.supported && entry.value.supported,
            ) ?? true,
          value: children,
        };
      }
      default:
        return {
          type,
          supported: false,
          value: null,
          rawXdr: value.toXdr("base64"),
        };
    }
  }
  try {
    if (!xdr.ScVal.is(input))
      throw new BlockchainError(
        "INVALID_XDR",
        "Provide a typed Soroban ScVal.",
      );
    checkXdrResources(input, {
      depth: limits.depth * 4 + 16,
      nodes: limits.nodes * 8 + 64,
      bytes: limits.bytes,
      scValDepth: limits.depth,
      scValNodes: limits.nodes,
    });
    // Encoded-size overhead is checked after a bounded object traversal.
    if (input.toXdr().length > limits.bytes)
      throw new BlockchainError(
        "VALUE_LIMIT_EXCEEDED",
        "Soroban value exceeds the byte limit.",
      );
    return visit(input, 0);
  } catch (error) {
    if (error instanceof BlockchainError) throw error;
    throw new BlockchainError(
      "INVALID_XDR",
      "The Soroban value could not be decoded.",
    );
  }
}
