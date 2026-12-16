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

export interface EvidenceReference {
  id: string;
  source: "TRANSACTION" | "SIMULATION" | "USER_INTENT" | "POLICY";
  /** Location within a normalized evidence document, not an SDK response contract. */
  path: string;
  description: string;
}
