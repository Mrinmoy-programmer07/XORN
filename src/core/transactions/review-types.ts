import { z } from "zod";
import { Networks } from "@stellar/stellar-sdk/base";
import { securityIntentSchema } from "@/core/security/intent";
import { policyInputSchema } from "@/core/security/policy";
import { securityResponseSchema } from "@/core/security";
import {
  transferInputSchema,
  simulateInputSchema,
  publicAccountSchema,
} from "./input";
import { buildResultSchema } from "./contracts";
export const reviewRequestSchema = z.discriminatedUnion("mode", [
  z.strictObject({
    mode: z.literal("BUILD_AND_REVIEW"),
    input: transferInputSchema,
    intent: securityIntentSchema,
    policy: policyInputSchema.optional(),
    wallet: z.strictObject({
      account: publicAccountSchema,
      passphrase: z.literal(Networks.TESTNET),
    }),
  }),
  simulateInputSchema
    .extend({
      mode: z.literal("INSPECT_XDR"),
      intent: securityIntentSchema.optional(),
      reviewedAccount: publicAccountSchema.optional(),
      policy: policyInputSchema.optional(),
    })
    .strict(),
]);
export type ReviewRequest = z.infer<typeof reviewRequestSchema>;
export const artifactStringSchema = z.string().min(1).max(8192);
export const validateReviewRequestSchema = z.strictObject({
  artifact: artifactStringSchema,
  xdr: simulateInputSchema.shape.xdr,
  network: z.literal("TESTNET"),
  intent: securityIntentSchema,
  policy: policyInputSchema.optional(),
});
export const reviewResultSchema = z
  .object({
    reviewId: z.uuid(),
    mode: z.enum(["BUILD_AND_REVIEW", "INSPECT_XDR"]),
    draft: buildResultSchema.shape.draft.nullable(),
    originalXdr: simulateInputSchema.shape.xdr,
    preparedXdr: simulateInputSchema.shape.xdr.nullable(),
    analysis: securityResponseSchema,
    eligibility: z.object({
      eligibleForSigningReview: z.boolean(),
      blockingReasons: z.array(z.string()),
    }),
    artifact: artifactStringSchema.nullable(),
    expiresAt: z.iso.datetime().nullable(),
    limitations: z.array(z.string()),
  })
  .superRefine((r, c) => {
    if (
      r.expiresAt !== r.analysis.security.expiresAt ||
      r.preparedXdr !==
        (r.analysis.intelligence.simulation.prepared?.unsignedXdr ?? null) ||
      (r.mode === "BUILD_AND_REVIEW" &&
        (!r.draft ||
          r.originalXdr !== r.draft.unsignedXdr ||
          r.draft.hash !== r.analysis.security.originalTransactionHash)) ||
      (r.mode === "INSPECT_XDR" &&
        (r.draft !== null ||
          r.artifact !== null ||
          r.eligibility.eligibleForSigningReview)) ||
      !!r.artifact !== r.eligibility.eligibleForSigningReview ||
      (r.eligibility.eligibleForSigningReview &&
        (!r.analysis.security.eligibility.eligibleForSigningReview ||
          r.eligibility.blockingReasons.length))
    )
      c.addIssue({
        code: "custom",
        message: "Unified review identities and eligibility must agree.",
      });
  });
export type ReviewResult = z.infer<typeof reviewResultSchema>;
export const validationResultSchema = z.object({
  valid: z.literal(true),
  reviewId: z.uuid(),
  preparedHash: z.string().regex(/^[a-f0-9]{64}$/),
  expiresAt: z.iso.datetime(),
  latestLedger: z.number().int().positive(),
  limitations: z.array(z.string()),
});
