// Generated from src/core/security/intent.ts. Run npm run sdk:sync; do not hand-edit.
// Schemas only: no security rules, RPC adapter, wallet or execution issuer.
import { z } from "zod";
import { intentSnapshotSchema } from "./snapshot.js";
import { publicAccountSchema, nativeContractId } from "./input.js";

export const contractAddress = z.string().regex(/^C[A-Z2-7]{55}$/);
export const amountUnits = z
  .string()
  .max(19)
  .regex(/^(0|[1-9][0-9]*)$/)
  .refine(
    (v) =>
      /^(0|[1-9][0-9]*)$/.test(v) &&
      v.length <= 19 &&
      BigInt(v) <= (1n << 63n) - 1n,
  );
export const feeUnits = z
  .string()
  .max(10)
  .regex(/^(0|[1-9][0-9]*)$/)
  .refine(
    (v) =>
      /^(0|[1-9][0-9]*)$/.test(v) && v.length <= 10 && BigInt(v) <= 4294967295n,
  );
export const securityIntentSchema = intentSnapshotSchema
  .extend({
    schemaVersion: z.literal("1.1"),
    sourceAccount: publicAccountSchema,
    action: z.literal("CONTRACT_INVOCATION"),
    expectedAsset: z.discriminatedUnion("kind", [
      z.strictObject({ kind: z.literal("NATIVE") }),
      z.strictObject({
        kind: z.literal("CONTRACT"),
        contractId: contractAddress,
      }),
    ]),
    expectedRecipients: z.array(publicAccountSchema).min(1).max(16),
    expectedAmount: amountUnits.refine(
      (v) => /^[1-9][0-9]*$/.test(v) && BigInt(v) > 0n,
    ),
    maximumOutflow: amountUnits,
    minimumReceipt: amountUnits.optional(),
    maximumFee: feeUnits,
    permittedContracts: z.array(contractAddress).min(1).max(16),
    permittedAuthorizationActions: z.array(z.enum(["transfer"])).max(1),
    expiresAt: z.iso.datetime(),
  })
  .strict()
  .superRefine((v, c) => {
    if (
      ![v.expectedAmount, v.maximumOutflow, v.minimumReceipt ?? "0"].every(
        (x) => /^(0|[1-9][0-9]*)$/.test(x) && x.length <= 19,
      )
    )
      return;
    if (
      BigInt(v.expectedAmount) > BigInt(v.maximumOutflow) ||
      (v.minimumReceipt && BigInt(v.minimumReceipt) > BigInt(v.expectedAmount))
    )
      c.addIssue({
        code: "custom",
        message:
          "Expected amount must fit maximum outflow and minimum receipt.",
      });
    const start = Date.parse(v.createdAt),
      end = Date.parse(v.expiresAt);
    if (end <= start || end - start > 300000)
      c.addIssue({
        code: "custom",
        message: "Intent must expire within five minutes of creation.",
      });
    if (
      new Set(v.expectedRecipients).size !== v.expectedRecipients.length ||
      new Set(v.permittedContracts).size !== v.permittedContracts.length
    )
      c.addIssue({
        code: "custom",
        message: "Intent sets must not contain duplicates.",
      });
    const contract =
      v.expectedAsset.kind === "NATIVE"
        ? nativeContractId()
        : v.expectedAsset.contractId;
    if (!v.permittedContracts.includes(contract))
      c.addIssue({
        code: "custom",
        message: "Expected asset contract must be permitted.",
      });
  });
export type SecurityIntent = z.infer<typeof securityIntentSchema>;
export function immutableIntent(input: unknown): SecurityIntent {
  const value = securityIntentSchema.parse(input);
  Object.freeze(value.expectedAsset);
  Object.freeze(value.expectedRecipients);
  Object.freeze(value.permittedContracts);
  Object.freeze(value.permittedAuthorizationActions);
  return Object.freeze(value);
}
