import { z } from "zod";
import { Asset, Networks } from "@stellar/stellar-sdk/base";
import { classifyAddress } from "@/core/stellar/address";
import { stellarNetworkSchema, baseUnitAmountSchema } from "@/core/shared";
import { MAX_CLASSIC_AMOUNT, toBaseUnits } from "@/utils/amount";
import { BlockchainError } from "@/core/stellar/errors";
export const NATIVE_ASSET_ID = "testnet-xlm-sac";
export const nativeContractId = () =>
  Asset.native().contractId(Networks.TESTNET);
export const publicAccountSchema = z
  .string()
  .length(56)
  .refine(
    (value) => classifyAddress(value) === "ACCOUNT",
    "Use a checksum-valid standard G-account.",
  );
export const transferInputSchema = z.strictObject({
  network: stellarNetworkSchema,
  sourceAccount: publicAccountSchema,
  recipient: publicAccountSchema,
  assetId: z.literal(NATIVE_ASSET_ID),
  amount: z.string().min(1).max(128),
  maximumFee: baseUnitAmountSchema.optional(),
});
export type TransferInput = z.infer<typeof transferInputSchema>;
export function transferAmount(value: string) {
  try {
    const amount = toBaseUnits(value, 7, MAX_CLASSIC_AMOUNT);
    if (BigInt(amount) <= 0n) throw new Error();
    return amount;
  } catch {
    throw new BlockchainError(
      "INVALID_TRANSFER_AMOUNT",
      "Enter a positive XLM amount with at most seven decimals, within the supported account range.",
      false,
      undefined,
      "Correct the amount; no rounding is performed.",
    );
  }
}
export function validateTransferInput(input: unknown): TransferInput {
  const parsed = transferInputSchema.safeParse(input);
  if (!parsed.success)
    throw new BlockchainError(
      "INVALID_TRANSACTION_INPUT",
      "Provide a Testnet source, recipient, supported XLM asset and exact decimal amount only.",
      false,
      undefined,
      "Use standard G-accounts and the verified asset selector.",
    );
  transferAmount(parsed.data.amount);
  return parsed.data;
}
export const simulateInputSchema = z.strictObject({
  network: stellarNetworkSchema,
  xdr: z.string().min(1).max(91480),
});
export const SIMULATION_FRESHNESS_MS = 60000;
export const DRAFT_LIFETIME_SECONDS = 300;
