import { z } from "zod";
import { intentSnapshotSchema } from "./intent";
import { transferInputSchema } from "./input";
export const buildInputSchema = z.strictObject({
  input: transferInputSchema,
  intent: intentSnapshotSchema,
});
import {
  NATIVE_ASSET_ID,
  nativeContractId,
  publicAccountSchema,
} from "./input";
export const supportedAssetSchema = z.object({
  id: z.literal(NATIVE_ASSET_ID),
  network: z.literal("TESTNET"),
  name: z.string().max(200),
  symbol: z.literal("XLM"),
  assetType: z.literal("STELLAR_ASSET_CONTRACT"),
  contractId: z.string().refine((value) => value === nativeContractId()),
  issuer: z.null(),
  decimals: z.literal(7),
  verification: z.enum(["VERIFIED", "UNAVAILABLE"]),
  support: z.enum(["SUPPORTED", "UNAVAILABLE"]),
  metadataSource: z.string().max(500),
  ledger: z.number().int().positive().nullable(),
  verifiedAt: z.iso.datetime().nullable(),
  rawMetadata: z
    .object({
      name: z.literal("native"),
      symbol: z.literal("native"),
      decimal: z.literal(7),
    })
    .nullable(),
  reason: z.string().max(1000).nullable(),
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
