// Generated from src/core/security/policy.ts. Run npm run sdk:sync; do not hand-edit.
// Schemas only: no security rules, RPC adapter, wallet or execution issuer.
import { z } from "zod";
import { amountUnits, feeUnits, contractAddress } from "./intent.js";
import { publicAccountSchema } from "./input.js";
export const requiredCoverage = [
  "DECODING",
  "ASSET_IDENTITY",
  "ASSET_MOVEMENTS",
  "LEDGER_STATE",
  "AUTHORIZATIONS",
  "FEES",
  "FRESHNESS",
  "PREPARED_BINDING",
] as const;
export const policyInputSchema = z
  .strictObject({
    maximumTransfer: amountUnits.optional(),
    maximumFee: feeUnits.optional(),
    allowedRecipients: z.array(publicAccountSchema).min(1).max(16).optional(),
    allowedAssets: z.array(contractAddress).min(1).max(16).optional(),
    allowedContracts: z.array(contractAddress).min(1).max(16).optional(),
    allowedAuthorizationActions: z
      .array(z.enum(["transfer"]))
      .min(1)
      .max(1)
      .optional(),
    maximumAgeMs: z.number().int().min(1000).max(60000).optional(),
    maximumLedgerDrift: z.number().int().min(0).max(12).optional(),
    requiredCoverage: z
      .array(z.enum([...requiredCoverage, "DIAGNOSTICS"]))
      .min(8)
      .max(9)
      .optional(),
  })
  .superRefine((p, c) => {
    if (
      p.requiredCoverage &&
      (new Set(p.requiredCoverage).size !== p.requiredCoverage.length ||
        requiredCoverage.some((a) => !p.requiredCoverage!.includes(a)))
    )
      c.addIssue({
        code: "custom",
        message: "Mandatory coverage cannot be disabled.",
      });
  });
export type PolicyInput = z.infer<typeof policyInputSchema>;
export function resolvePolicy(input: unknown = {}) {
  const p = policyInputSchema.parse(input);
  return {
    ...p,
    id: "xorn-direct-native-transfer",
    version: "1.0",
    network: "TESTNET" as const,
    maximumAgeMs: p.maximumAgeMs ?? 60000,
    maximumLedgerDrift: p.maximumLedgerDrift ?? 12,
    requiredCoverage: p.requiredCoverage ?? [...requiredCoverage],
  };
}
export type SecurityPolicy = ReturnType<typeof resolvePolicy>;
