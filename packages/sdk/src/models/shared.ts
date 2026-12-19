// Generated from src/core/shared.ts. Run npm run sdk:sync; do not hand-edit.
// Schemas only: no security rules, RPC adapter, wallet or execution issuer.
import { z } from "zod";

/** A resource-bounded, canonical, non-negative integer string. No token precision implied. */
export const baseUnitAmountSchema = z
  .string()
  .max(128)
  .regex(
    /^(0|[1-9][0-9]*)$/,
    "Use a canonical non-negative decimal integer string",
  )
  .brand<"BaseUnitAmount">();

export type BaseUnitAmount = z.infer<typeof baseUnitAmountSchema>;

/** Bounded shape identifier; chain-specific address validation lives in core/stellar. */
export const identifierSchema = z.string().trim().min(1).max(128);
export const stellarNetworkSchema = z.literal("TESTNET");
export type StellarNetwork = z.infer<typeof stellarNetworkSchema>;

/** Common evidence identity; analysis extends this rather than duplicating it. */
export const evidenceReferenceSchema = z.object({
  id: z.string().min(1).max(200),
  source: z.enum(["TRANSACTION", "SIMULATION", "USER_INTENT", "POLICY"]),
  path: z.string().min(1).max(1000),
  description: z.string().max(1000),
});
export type EvidenceReference = z.infer<typeof evidenceReferenceSchema>;
