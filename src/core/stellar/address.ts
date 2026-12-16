import { StrKey } from "@stellar/stellar-sdk/base";
import { BlockchainError } from "./errors";

export type AddressClassification =
  "ACCOUNT" | "CONTRACT" | "MUXED_ACCOUNT" | "UNSUPPORTED" | "INVALID";
export function classifyAddress(value: unknown): AddressClassification {
  if (typeof value !== "string" || value.length > 200) return "INVALID";
  if (StrKey.isValidEd25519PublicKey(value)) return "ACCOUNT";
  if (StrKey.isValidContract(value)) return "CONTRACT";
  if (StrKey.isValidMed25519PublicKey(value)) return "MUXED_ACCOUNT";
  // Recognize checksum-valid public identifiers; do not classify secret seeds.
  if (
    StrKey.isValidSignedPayload(value) ||
    StrKey.isValidClaimableBalance(value) ||
    StrKey.isValidLiquidityPool(value) ||
    StrKey.isValidMuxedContract(value)
  )
    return "UNSUPPORTED";
  for (const decode of [StrKey.decodePreAuthTx, StrKey.decodeSha256Hash]) {
    try {
      if (decode(value).length === 32) return "UNSUPPORTED";
    } catch {
      /* Wrong public identifier type/checksum. */
    }
  }
  return "INVALID";
}
export function requireStandardAccount(value: unknown): string {
  const kind = classifyAddress(value);
  if (kind !== "ACCOUNT")
    throw new BlockchainError(
      kind === "INVALID" ? "INVALID_ADDRESS" : "UNSUPPORTED_ADDRESS_TYPE",
      "Provide a checksum-valid standard Stellar public account address.",
    );
  return value as string;
}
