// Generated from src/core/stellar/asset-model.ts. Run npm run sdk:sync; do not hand-edit.
// Schemas only: no security rules, RPC adapter, wallet or execution issuer.
import { z } from "zod";
export const supportedAssetSchema = z.object({
  id: z.literal("testnet-xlm-sac"),
  network: z.literal("TESTNET"),
  name: z.string().max(200),
  symbol: z.literal("XLM"),
  assetType: z.literal("STELLAR_ASSET_CONTRACT"),
  contractId: z.string().regex(/^C[A-Z2-7]{55}$/),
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
export type SupportedAsset = z.infer<typeof supportedAssetSchema>;
