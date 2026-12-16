import { z } from "zod";
import { supportedAssetSchema as assetSchema } from "@/core/stellar/asset-model";
import { intentSnapshotSchema } from "./intent";
import { transferInputSchema } from "./input";
export const buildInputSchema = z.strictObject({
  input: transferInputSchema,
  intent: intentSnapshotSchema,
});
import { nativeContractId, publicAccountSchema } from "./input";
export const supportedAssetSchema = assetSchema.extend({
  contractId: z.string().refine((value) => value === nativeContractId()),
});
const hash = z.string().regex(/^[a-f0-9]{64}$/),
  integer = z
    .string()
    .max(40)
    .regex(/^(0|[1-9][0-9]*)$/);
export const buildResultSchema = z.object({
  intent: intentSnapshotSchema,
  draft: z.object({
    id: z.uuid(),
    intentId: z.uuid(),
    network: z.literal("TESTNET"),
    sourceAccount: publicAccountSchema,
    recipient: publicAccountSchema,
    asset: supportedAssetSchema,
    amount: integer,
    unsignedXdr: z.string().min(1).max(90000),
    hash,
    accountSequence: integer,
    transactionSequence: integer,
    createdAt: z.iso.datetime(),
    expiresAt: z.iso.datetime(),
    timeBounds: z.object({ minTime: integer, maxTime: integer }),
    preliminaryFee: integer,
    status: z.literal("BUILT"),
  }),
});
export const registrySchema = z.object({
  network: z.literal("TESTNET"),
  assets: z.array(supportedAssetSchema).max(1),
  error: z.unknown().nullable(),
});
