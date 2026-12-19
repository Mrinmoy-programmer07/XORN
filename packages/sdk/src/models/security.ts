// Generated from src/core/security.ts. Run npm run sdk:sync; do not hand-edit.
// Schemas only: no security rules, RPC adapter, wallet or execution issuer.
import { z } from "zod";
import {
  analysisEvidenceSchema,
  intelligenceReportSchema,
  intelligenceResponseSchema,
} from "./analysis.js";
import { securityIntentSchema } from "./intent.js";

export const verdictSchema = z.enum([
  "NO_FLAGS",
  "WARNING",
  "HIGH_RISK",
  "SIMULATION_FAILED",
  "INCONCLUSIVE",
]);
export type SecurityVerdict = z.infer<typeof verdictSchema>;
const hash = z.string().regex(/^[a-f0-9]{64}$/);
export const ruleResultSchema = z.object({
  ruleId: z.string(),
  ruleVersion: z.literal("1.0"),
  name: z.string(),
  category: z.string(),
  severity: z.enum(["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"]),
  requiredEvidence: z.array(z.string()),
  outcome: z.enum(["PASS", "FAIL", "INCONCLUSIVE", "NOT_APPLICABLE"]),
  expected: z.string().max(3000),
  observed: z.string().max(5000),
  reason: z.string().max(3000),
  evidence: z.array(z.string()).max(520),
  blocking: z.boolean(),
});
export const riskFindingSchema = ruleResultSchema.extend({
  id: z.string(),
  title: z.string(),
  explanation: z.string(),
  expectedBehavior: z.string(),
  observedBehavior: z.string(),
  recommendedAction: z.string(),
});
export type RiskFinding = z.infer<typeof riskFindingSchema>;
export type RuleResult = z.infer<typeof ruleResultSchema>;
export const eligibilitySchema = z.object({
  eligibleForSigningReview: z.boolean(),
  blockingReasons: z.array(z.string()),
  requiredActions: z.array(z.string()),
  reviewedTransactionHash: hash.nullable(),
  intentFingerprint: hash.nullable(),
  reviewExpiration: z.iso.datetime().nullable(),
});
export const securityReportSchema = z.object({
  id: hash,
  schemaVersion: z.literal("1.0"),
  engineVersion: z.literal("1.0.0"),
  ruleSetVersion: z.literal("1.0"),
  policyVersion: z.literal("1.0"),
  network: z.literal("TESTNET"),
  policyFingerprint: hash,
  intentFingerprint: hash.nullable(),
  originalTransactionHash: hash,
  simulatedTransactionHash: hash.nullable(),
  preparedTransactionHash: hash.nullable(),
  simulationId: z.uuid().nullable(),
  simulationFingerprint: hash,
  walletContext: z
    .object({ account: z.string(), passphrase: z.string() })
    .nullable(),
  reviewedSourceAccount: z.string(),
  simulationLedger: z.number().int().nullable(),
  latestLedger: z.number().int().nullable(),
  ledgerCloseTime: z.string().nullable(),
  rpcVerified: z.boolean(),
  simulationTimestamp: z.iso.datetime(),
  generatedAt: z.iso.datetime(),
  expiresAt: z.iso.datetime().nullable(),
  intent: securityIntentSchema.nullable(),
  policy: z.record(z.string(), z.unknown()),
  simulationStatus: intelligenceReportSchema.shape.simulationStatus,
  rules: z.array(ruleResultSchema).length(16),
  findings: z.array(riskFindingSchema).max(16),
  verdict: verdictSchema,
  verdictLabel: z.string(),
  eligibility: eligibilitySchema,
  blockingReasons: z.array(z.string()),
  assetMovements: intelligenceReportSchema.shape.movements,
  authorizations: intelligenceReportSchema.shape.authorizations,
  diagnostics: intelligenceReportSchema.shape.diagnostics,
  coverage: intelligenceReportSchema.shape.coverage,
  evidence: z.array(analysisEvidenceSchema).max(524),
  limitations: z.array(z.string()).max(40),
});
export type SecurityReport = z.infer<typeof securityReportSchema>;
export const securityResponseSchema = z
  .object({
    intelligence: intelligenceResponseSchema,
    security: securityReportSchema,
  })
  .superRefine(({ intelligence: { simulation, report }, security: s }, c) => {
    const ids = new Set(s.rules.map((r) => r.ruleId));
    const outcomes = s.rules.every(
      (r) =>
        r.outcome === "PASS" ||
        (r.ruleId === "XORN-006" && r.outcome === "NOT_APPLICABLE"),
    );
    const refs = new Set(s.evidence.map((e) => e.id));
    if (
      ids.size !== 16 ||
      s.rules.some(
        (r, i) =>
          r.ruleId !== `XORN-${String(i + 1).padStart(3, "0")}` ||
          r.blocking !==
            (r.outcome === "FAIL" || r.outcome === "INCONCLUSIVE") ||
          r.evidence.some((id) => !refs.has(id)),
      ) ||
      (s.verdict === "NO_FLAGS" &&
        (!outcomes ||
          !s.rpcVerified ||
          !s.intent ||
          !s.preparedTransactionHash ||
          s.simulationStatus !== "SUCCESS")) ||
      s.findings.some(
        (f) =>
          !s.rules.some(
            (r) => r.ruleId === f.ruleId && r.outcome === f.outcome,
          ) || f.evidence.some((id) => !refs.has(id)),
      )
    )
      c.addIssue({
        code: "custom",
        message:
          "Rule outcomes, evidence references and verdict must be consistent.",
      });
    if (
      s.simulationId !== simulation.simulationId ||
      s.originalTransactionHash !== report.transactionHash ||
      s.preparedTransactionHash !== report.preparedTransactionHash ||
      s.simulationLedger !== simulation.ledger ||
      s.simulationTimestamp !== simulation.timestamp ||
      s.simulationStatus !== simulation.status ||
      s.reviewedSourceAccount !== report.transactionSource ||
      s.eligibility.reviewedTransactionHash !== s.preparedTransactionHash ||
      s.eligibility.intentFingerprint !== s.intentFingerprint ||
      s.eligibility.reviewExpiration !== s.expiresAt ||
      (s.eligibility.eligibleForSigningReview &&
        (s.verdict !== "NO_FLAGS" || s.blockingReasons.length || !s.intent))
    )
      c.addIssue({
        code: "custom",
        message: "Security report context is inconsistent.",
      });
  });
export type SecurityResponse = z.infer<typeof securityResponseSchema>;
