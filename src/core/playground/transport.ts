import { z } from "zod";
import { scenarioIdSchema, executionDisabled } from "./registry";
import { securityIntentSchema } from "@/core/security/intent";
import { securityResponseSchema } from "@/core/security";
export const playgroundResultSchema = z.object({
  scenarioId: scenarioIdSchema,
  scenario: z.object({
    id: scenarioIdSchema,
    title: z.string(),
    category: z.string(),
    description: z.string(),
    expected: z.string(),
    ruleIds: z.array(z.string()),
  }),
  network: z.literal("TESTNET"),
  execution: z.object({
    enabled: z.literal(false),
    eligibleForSigningReview: z.literal(false),
    artifact: z.null(),
    reason: z.literal(executionDisabled.reason),
  }),
  provenance: z.object({
    mode: z.literal("LIVE_TESTNET"),
    source: z.string(),
    timestamp: z.iso.datetime(),
    ledger: z.number().int().nullable(),
    rpcVerified: z.boolean(),
  }),
  intent: securityIntentSchema,
  xdr: z.string().min(1).max(91480),
  analysis: securityResponseSchema,
  decoded: z
    .object({
      hash: z.string().regex(/^[a-f0-9]{64}$/),
      network: z.literal("TESTNET"),
      sourceAccount: z.string(),
      signatures: z.object({
        present: z.literal(false),
        count: z.literal(0),
        verified: z.literal(false),
      }),
    })
    .passthrough(),
  comparison: z.object({
    expected: z.string(),
    actual: z.string(),
    match: z.boolean(),
    expectedRuleIds: z.array(z.string()),
    failedRuleIds: z.array(z.string()),
  }),
  stages: z.array(z.string()).max(7),
  limitations: z.array(z.string()),
  balanceObservation: z
    .object({
      total: z.string(),
      attempted: z.string(),
      timestamp: z.iso.datetime(),
    })
    .nullable(),
  tampering: z
    .object({
      originalHash: z.string(),
      modifiedHash: z.string(),
      baselineValid: z.boolean(),
      modifiedValid: z.boolean(),
      modifiedXdr: z.string().max(91480),
    })
    .nullable(),
});
export type PlaygroundView = z.infer<typeof playgroundResultSchema>;
export const scenarioListSchema = z.object({
  network: z.literal("TESTNET"),
  scenarios: z
    .array(
      z.object({
        id: scenarioIdSchema,
        title: z.string(),
        category: z.string(),
        description: z.string(),
        expected: z.string(),
        ruleIds: z.array(z.string()),
        available: z.boolean(),
        unavailableReason: z.string().nullable(),
      }),
    )
    .length(6),
});
