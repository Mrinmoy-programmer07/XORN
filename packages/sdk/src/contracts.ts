import { z } from "zod";
import { securityIntentSchema } from "./models/intent.js";
import { policyInputSchema } from "./models/policy.js";
import {
  securityReportSchema,
  securityResponseSchema,
} from "./models/security.js";
import { simulationResultSchema } from "./models/simulation.js";
import { intelligenceReportSchema } from "./models/analysis.js";

export const API_VERSION = "1" as const;
export const MAX_REQUEST_BYTES = 110000;
export const MAX_RESPONSE_BYTES = 2097152;
export const analysisBoundary = Object.freeze({
  mode: "ANALYSIS_ONLY" as const,
  executionEnabled: false as const,
  artifact: null,
});
export const boundarySchema = z
  .object({
    mode: z.literal("ANALYSIS_ONLY"),
    executionEnabled: z.literal(false),
    artifact: z.null(),
  })
  .strict();
export const xdrSchema = z
  .string()
  .min(4)
  .max(87384)
  .transform((s) => s.replace(/[\r\n\t ]/g, ""))
  .refine(
    (s) =>
      s.length >= 4 &&
      s.length % 4 === 0 &&
      (s.length / 4) * 3 - (s.endsWith("==") ? 2 : s.endsWith("=") ? 1 : 0) <=
        65536 &&
      /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
        s,
      ),
    "Use bounded Base64 XDR.",
  );
export const decodeRequestSchema = z.strictObject({
  network: z.literal("TESTNET").default("TESTNET"),
  xdr: xdrSchema,
});
export const simulateRequestSchema = decodeRequestSchema;
export const analyzeRequestSchema = decodeRequestSchema
  .extend({
    intent: securityIntentSchema,
    policy: policyInputSchema.optional(),
  })
  .strict();

export const publicSecurityReportSchema = securityReportSchema
  .omit({ eligibility: true, walletContext: true, id: true })
  .extend({
    engineReportFingerprint: z.string().regex(/^[a-f0-9]{64}$/),
    boundary: boundarySchema,
  })
  .strict();
export const decodeResponseSchema = z.object({
  boundary: boundarySchema,
  transaction: z
    .object({
      network: z.literal("TESTNET"),
      hash: z.string().regex(/^[a-f0-9]{64}$/),
      sourceAccount: z.string().min(1),
      fee: z.string().regex(/^\d+$/),
      sequence: z.string().regex(/^\d+$/),
      envelopeType: z.literal("envelopeTypeTx"),
      operationCount: z.number().int().min(0).max(100),
      operations: z
        .array(
          z
            .object({ kind: z.string().min(1), index: z.number().int().min(0) })
            .passthrough(),
        )
        .max(100),
      signatures: z.object({
        present: z.boolean(),
        count: z.number().int().nonnegative(),
        verified: z.literal(false),
      }),
      rawEnvelopeXdr: z.string().max(91480),
      limitations: z.array(z.string()),
    })
    .passthrough()
    .superRefine((tx, ctx) => {
      if (
        tx.operationCount !== tx.operations.length ||
        tx.operations.some((op, index) => op.index !== index) ||
        tx.signatures.present !== tx.signatures.count > 0
      )
        ctx.addIssue({
          code: "custom",
          message: "Structural transaction counts are inconsistent.",
        });
    }),
});
export const simulateResponseSchema = z.object({
  boundary: boundarySchema,
  simulation: simulationResultSchema,
});
export const analyzeResponseSchema = z
  .object({
    boundary: boundarySchema,
    report: publicSecurityReportSchema,
    simulation: simulationResultSchema,
    intelligence: intelligenceReportSchema,
  })
  .superRefine((v, c) => {
    const r = v.report,
      s = v.simulation,
      i = v.intelligence;
    if (
      (s.originalHash !== null &&
        r.originalTransactionHash !== s.originalHash) ||
      r.originalTransactionHash !== i.transactionHash ||
      r.simulationId !== s.simulationId ||
      r.simulationId !== i.simulationId ||
      r.simulationLedger !== s.ledger ||
      r.simulationLedger !== i.ledger ||
      r.simulationStatus !== s.status ||
      r.simulationStatus !== i.simulationStatus ||
      r.preparedTransactionHash !== (s.prepared?.hash ?? null) ||
      r.simulationTimestamp !== s.timestamp
    )
      c.addIssue({
        code: "custom",
        message: "Analysis context is inconsistent.",
      });
    // Reuse canonical response consistency validation; reconstructed metadata never grants eligibility.
    const checked = securityResponseSchema.safeParse({
      intelligence: { simulation: s, report: i },
      security: {
        ...r,
        id: r.engineReportFingerprint,
        walletContext: null,
        eligibility: {
          eligibleForSigningReview: false,
          blockingReasons: r.blockingReasons,
          requiredActions: [],
          reviewedTransactionHash: r.preparedTransactionHash,
          intentFingerprint: r.intentFingerprint,
          reviewExpiration: r.expiresAt,
        },
      },
    });
    if (!checked.success)
      c.addIssue({
        code: "custom",
        message: "Rule/report evidence is inconsistent.",
      });
  });
export const healthResponseSchema = z.object({
  apiVersion: z.literal(API_VERSION),
  network: z.literal("TESTNET"),
  available: z.literal(true),
  readiness: z
    .object({
      rpcVerified: z.boolean(),
      latestLedger: z.number().int().positive().nullable(),
      status: z.enum(["READY", "UNAVAILABLE"]),
    })
    .superRefine((value, ctx) => {
      if (
        value.status === "READY" &&
        (!value.rpcVerified || value.latestLedger === null)
      )
        ctx.addIssue({
          code: "custom",
          message: "Ready status requires verified RPC and ledger evidence.",
        });
    }),
  timestamp: z.iso.datetime(),
  boundary: boundarySchema,
  limitations: z.array(z.string()),
});
export const capabilitiesSchema = z.object({
  apiVersion: z.literal(API_VERSION),
  network: z.literal("TESTNET"),
  engineVersion: z.literal("1.0.0"),
  ruleSetVersion: z.literal("1.0"),
  boundary: boundarySchema,
  envelopes: z.array(z.string()),
  decodingOperations: z.array(z.string()),
  simulationOperations: z.array(z.string()),
  assets: z.array(z.string()),
  categories: z.array(z.string()),
  rules: z
    .array(
      z.object({
        id: z.string(),
        version: z.string(),
        name: z.string(),
        category: z.string(),
        requiredEvidence: z.array(z.string()),
      }),
    )
    .length(16),
  limits: z.object({
    requestBytes: z.number().int().positive(),
    responseBytes: z.number().int().positive(),
    xdrBytes: z.number().int().positive(),
    concurrent: z.number().int().positive(),
    startsPerMinute: z.number().int().positive(),
  }),
  limitations: z.array(z.string()),
});
export type DecodeRequest = z.input<typeof decodeRequestSchema>;
export type SimulateRequest = z.input<typeof simulateRequestSchema>;
export type AnalyzeRequest = z.input<typeof analyzeRequestSchema>;
export type TransactionIntent = z.input<typeof securityIntentSchema>;
export type SecurityPolicy = z.input<typeof policyInputSchema>;
export type SecurityReport = z.infer<typeof publicSecurityReportSchema>;
export type AnalyzeResponse = z.infer<typeof analyzeResponseSchema>;
export type ApiCapabilities = z.infer<typeof capabilitiesSchema>;
