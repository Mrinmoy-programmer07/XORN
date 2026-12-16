import { z } from "zod";
import { Networks } from "@stellar/stellar-sdk/base";
import { BlockchainError } from "./errors";

export const protocolSchema = z.union([
  z.number().int().nonnegative(),
  z.string().regex(/^[0-9]+$/),
]);
export const networkInfoSchema = z.object({
  passphrase: z.string(),
  protocolVersion: protocolSchema,
});
export const ledgerInfoSchema = z.object({
  id: z.string().regex(/^[a-fA-F0-9]{64}$/),
  sequence: z.number().int().positive().max(4294967295),
  protocolVersion: protocolSchema,
  closeTime: z.string().regex(/^[0-9]+$/),
});
export function validateResponse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success)
    throw new BlockchainError(
      "INVALID_RPC_RESPONSE",
      "The blockchain service returned an invalid response.",
    );
  return result.data;
}
export function verifyTestnet(passphrase: string) {
  if (passphrase !== Networks.TESTNET)
    throw new BlockchainError(
      "NETWORK_MISMATCH",
      "The service network does not match Stellar Testnet.",
    );
}
