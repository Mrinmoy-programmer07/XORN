import { xdr } from "@stellar/stellar-sdk/base";
import { BlockchainError } from "./errors";

/** Inspect generated XDR objects before their recursive JSON/binary serialization. */
export function checkXdrResources(
  input: unknown,
  limits: {
    depth: number;
    nodes: number;
    bytes: number;
    scValDepth?: number;
    scValNodes?: number;
  },
) {
  let nodes = 0,
    bytes = 0,
    scValNodes = 0;
  function fail(): never {
    throw new BlockchainError(
      "VALUE_LIMIT_EXCEEDED",
      "The XDR evidence exceeds the supported depth, node or byte limit.",
    );
  }
  function visit(value: unknown, depth: number, scValDepth: number) {
    if (++nodes > limits.nodes || depth > limits.depth) fail();
    if (xdr.ScVal.is(value)) {
      if (
        ++scValNodes > (limits.scValNodes ?? Infinity) ||
        scValDepth > (limits.scValDepth ?? Infinity)
      )
        fail();
      scValDepth++;
    }
    // Byte payloads are leaves, not one graph node per byte.
    if (ArrayBuffer.isView(value)) {
      bytes += value.byteLength;
      if (bytes > limits.bytes) fail();
      return;
    }
    if (value && typeof value === "object") {
      if (Array.isArray(value) && value.length > limits.nodes - nodes) fail();
      for (const child of Object.values(value))
        visit(child, depth + 1, scValDepth);
    }
  }
  visit(input, 0, 0);
}
