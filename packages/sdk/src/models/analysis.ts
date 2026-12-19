// Generated from src/core/analysis.ts. Run npm run sdk:sync; do not hand-edit.
// Schemas only: no security rules, RPC adapter, wallet or execution issuer.
import { z } from "zod";
import { baseUnitAmountSchema, evidenceReferenceSchema } from "./shared.js";
import { assetIdentitySchema } from "./transaction.js";
import { scValueSchema, simulationResultSchema } from "./simulation.js";
export const evidenceClasses = [
  "CORROBORATED",
  "SUPPORTED",
  "PARTIAL",
  "UNVERIFIED",
  "UNSUPPORTED",
] as const;
export const coverageStatuses = [
  "SUPPORTED",
  "PARTIAL",
  "UNAVAILABLE",
  "UNSUPPORTED",
  "NOT_APPLICABLE",
] as const;
const text = z.string().max(1000),
  id = z.string().max(200);
const units: z.ZodType<string> = baseUnitAmountSchema;
const signed = z
  .string()
  .max(128)
  .regex(/^-?(0|[1-9][0-9]*)$/)
  .refine((v) => v !== "-0");
export const analysisEvidenceSchema = evidenceReferenceSchema.extend({
  type: z.enum([
    "TRANSACTION_OPERATION",
    "SIMULATION_EVENT",
    "DIAGNOSTIC_EVENT",
    "LEDGER_STATE_CHANGE",
    "AUTHORIZATION_ENTRY",
    "CONTRACT_RETURN_VALUE",
    "RESOURCE_FEE",
    "VERIFIED_ASSET_METADATA",
    "RPC_ERROR",
    "NETWORK_OBSERVATION",
    "LEDGER_OBSERVATION",
    "INDEPENDENT_INTENT",
    "SECURITY_POLICY",
  ]),
  sourceSimulationId: id.nullable(),
  transactionHash: id.nullable(),
  ledger: z.number().int().nonnegative().nullable(),
  interpretation: z.enum(evidenceClasses),
  sourceReliability: z.enum([
    "RPC_OBSERVATION",
    "VERIFIED_PROTOCOL_IDENTITY",
    "UNTRUSTED_CONTRACT_EVENT",
    "LOCAL_STRUCTURE",
  ]),
  limitations: z.array(text).max(12),
});
export type AnalysisEvidence = z.infer<typeof analysisEvidenceSchema>;
export const analysisAssetSchema = z.object({
  contractId: id,
  identity: assetIdentitySchema,
  symbol: z.string().max(128),
  issuer: id.nullable(),
  decimals: z.number().int().min(0).max(38),
  eventFormat: z.enum(["SAC", "SEP41"]),
  assetString: z.string().max(256).nullable(),
  evidenceId: id,
});
export type AnalysisAsset = z.infer<typeof analysisAssetSchema>;
export const assetMovementSchema = z.object({
  id,
  type: z.enum(["TRANSFER", "MINT", "BURN", "CLAWBACK", "UNKNOWN"]),
  asset: analysisAssetSchema,
  from: id,
  to: id,
  amount: units,
  humanAmount: text,
  direction: z.enum(["OUTFLOW", "INFLOW", "SELF", "OTHER"]),
  basis: z.literal("PREDICTED_EXECUTION"),
  evidence: z.array(id).max(132),
  confidence: z.enum(evidenceClasses),
  explanation: text,
});
export type AssetMovement = z.infer<typeof assetMovementSchema>;
export const balanceDifferenceSchema = z.object({
  id,
  asset: analysisAssetSchema,
  account: id,
  before: units,
  after: units,
  delta: signed,
  evidence: z.array(id).max(2),
});
export type BalanceDifference = z.infer<typeof balanceDifferenceSchema>;
export const assetAggregateSchema = z.object({
  asset: analysisAssetSchema,
  reviewedAccount: id,
  supportedInflow: units,
  supportedOutflow: units,
  supportedNet: signed,
  predictedInflow: units.nullable(),
  predictedOutflow: units.nullable(),
  predictedNet: signed.nullable(),
  movementCount: z.number().int().nonnegative(),
  uniqueRecipients: z.array(id).max(128),
  uniqueSenders: z.array(id).max(128),
  completeness: z.enum(["SUPPORTED", "PARTIAL"]),
  limitations: z.array(text).max(12),
});
export type AssetAggregate = z.infer<typeof assetAggregateSchema>;
export interface AuthorizationNode {
  id: string;
  parentId: string | null;
  invocationType: string;
  authorizer: string | null;
  contractId: string | null;
  functionName: string | null;
  arguments: z.infer<typeof scValueSchema>[];
  children: AuthorizationNode[];
  evidence: string[];
  support: "SUPPORTED" | "UNSUPPORTED";
  limitations: string[];
}
export const authorizationNodeSchema: z.ZodType<AuthorizationNode> = z.lazy(
  () =>
    z.object({
      id,
      parentId: id.nullable(),
      invocationType: text,
      authorizer: id.nullable(),
      contractId: id.nullable(),
      functionName: z.string().max(128).nullable(),
      arguments: z.array(scValueSchema).max(16),
      children: z.array(authorizationNodeSchema).max(128),
      evidence: z.array(id).max(2),
      support: z.enum(["SUPPORTED", "UNSUPPORTED"]),
      limitations: z.array(text).max(12),
    }),
);
export const authorizationEntrySchema = z.object({
  id,
  credentialType: text,
  authorizer: id.nullable(),
  identitySource: z.enum(["OPERATION_SOURCE", "ADDRESS_CREDENTIAL", "UNKNOWN"]),
  authorization: z.literal("REQUESTED"),
  signatureState: z.enum([
    "SOURCE_ACCOUNT_REQUIRED",
    "ABSENT",
    "PRESENT_UNVERIFIED",
    "UNSUPPORTED",
  ]),
  nonce: signed.nullable(),
  expirationLedger: z.number().int().nonnegative().nullable(),
  root: authorizationNodeSchema.nullable(),
  support: z.enum(["SUPPORTED", "UNSUPPORTED"]),
  evidence: z.array(id).max(2),
  limitations: z.array(text).max(12),
});
export type AuthorizationEntry = z.infer<typeof authorizationEntrySchema>;
export const permissionActionSchema = z.object({
  id,
  action: z.literal("transfer"),
  contractId: id,
  owner: id,
  recipient: id,
  amount: units,
  evidence: z.array(id).max(2),
  state: z.literal("REQUESTED_INVOCATION_ONLY"),
});
export type PermissionAction = z.infer<typeof permissionActionSchema>;
export const diagnosticSchema = z.object({
  id,
  category: text,
  summary: text,
  original: z.string().max(4096).nullable(),
  contractId: id.nullable(),
  functionName: text.nullable(),
  action: text,
  confidence: z.enum(evidenceClasses),
  evidence: z.array(id).max(4),
});
export type DiagnosticEvent = z.infer<typeof diagnosticSchema>;
export const analysisCoverageSchema = z.object({
  area: z.enum([
    "DECODING",
    "ASSET_IDENTITY",
    "ASSET_MOVEMENTS",
    "LEDGER_STATE",
    "AUTHORIZATIONS",
    "DIAGNOSTICS",
    "FEES",
    "FRESHNESS",
    "PREPARED_BINDING",
  ]),
  status: z.enum(coverageStatuses),
  explanation: text,
  limitations: z.array(text).max(12),
  evidence: z.array(id).max(256),
});
export type AnalysisCoverage = z.infer<typeof analysisCoverageSchema>;
export const intelligenceReportSchema = z.object({
  schemaVersion: z.literal("1.0"),
  id,
  network: z.literal("TESTNET"),
  simulationId: id.nullable(),
  simulationStatus: simulationResultSchema.shape.status,
  transactionHash: id.nullable(),
  preparedTransactionHash: id.nullable(),
  ledger: z.number().int().nonnegative().nullable(),
  simulationTimestamp: z.iso.datetime(),
  generatedAt: z.iso.datetime(),
  validUntil: z.iso.datetime().nullable(),
  reviewedAccount: id.nullable(),
  reviewedAccountSource: z.enum([
    "EXPLICIT",
    "TRANSACTION_SOURCE",
    "UNAVAILABLE",
  ]),
  transactionSource: id.nullable(),
  operationSource: id.nullable(),
  authorizationMode: simulationResultSchema.shape.authorizationMode,
  analyzedPayload: z.enum(["ORIGINAL_SIMULATION", "NOT_SIMULATED"]),
  assets: z.array(analysisAssetSchema).max(16),
  movements: z.array(assetMovementSchema).max(128),
  aggregates: z.array(assetAggregateSchema).max(16),
  balanceDifferences: z.array(balanceDifferenceSchema).max(128),
  authorizations: z.array(authorizationEntrySchema).max(64),
  permissionActions: z.array(permissionActionSchema).max(128),
  authorizationSummary: z.object({
    entryCount: z.number().int().nonnegative().nullable(),
    identities: z.array(id).max(64),
    contracts: z.array(id).max(128),
    recognizedActions: z.array(z.string()).max(8),
    roots: z.number().int().nonnegative(),
    nestedNodes: z.number().int().nonnegative(),
    unsupportedCount: z.number().int().nonnegative(),
    completeness: z.enum(coverageStatuses),
    limitations: z.array(text).max(12),
  }),
  diagnostics: z.array(diagnosticSchema).max(160),
  evidence: z.array(analysisEvidenceSchema).max(520),
  coverage: z.array(analysisCoverageSchema).length(9),
  fees: simulationResultSchema.shape.fees,
  inconsistencies: z.array(text).max(128),
  limitations: z.array(text).max(30),
  allowanceAnalysis: z.literal("UNSUPPORTED"),
  intentComparison: z.literal("NOT_RUN"),
  policyEvaluation: z.literal("NOT_RUN"),
});
export type TransactionIntelligenceReport = z.infer<
  typeof intelligenceReportSchema
>;
export const intelligenceResponseSchema = z
  .object({
    simulation: simulationResultSchema,
    report: intelligenceReportSchema,
  })
  .superRefine(({ simulation, report }, ctx) => {
    if (
      (report.reviewedAccountSource === "TRANSACTION_SOURCE" &&
        report.reviewedAccount !== report.transactionSource) ||
      (simulation.transaction &&
        report.transactionSource !== simulation.transaction.sourceAccount)
    )
      ctx.addIssue({
        code: "custom",
        message:
          "Reviewed-account defaults and transaction source must agree with their context.",
      });
    if (
      report.simulationId !== simulation.simulationId ||
      report.simulationStatus !== simulation.status ||
      report.ledger !== simulation.ledger ||
      report.simulationTimestamp !== simulation.timestamp ||
      report.validUntil !== simulation.validUntil ||
      report.preparedTransactionHash !== (simulation.prepared?.hash ?? null) ||
      (simulation.originalHash !== null &&
        report.transactionHash !== simulation.originalHash)
    )
      ctx.addIssue({
        code: "custom",
        message:
          "Intelligence report and simulation context must match exactly.",
      });
    if (
      report.evidence.some(
        (item) =>
          item.sourceSimulationId !== report.simulationId ||
          item.transactionHash !== report.transactionHash ||
          item.ledger !== report.ledger,
      )
    )
      ctx.addIssue({
        code: "custom",
        message: "Evidence cannot cross simulation or transaction boundaries.",
      });
  });
export type IntelligenceResponse = z.infer<typeof intelligenceResponseSchema>;
