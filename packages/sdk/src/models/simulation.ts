// Generated from src/core/simulation.ts. Run npm run sdk:sync; do not hand-edit.
// Schemas only: no security rules, RPC adapter, wallet or execution issuer.
import { z } from "zod";
import { supportedAssetSchema } from "./asset-model.js";
export const simulationStatuses = [
  "SUCCESS",
  "FAILED",
  "RESTORE_REQUIRED",
  "UNSUPPORTED",
  "UNAVAILABLE",
] as const;
export type SimulationStatus = (typeof simulationStatuses)[number];
const integer = z
  .string()
  .max(19)
  .regex(/^(0|[1-9][0-9]*)$/)
  .refine(
    (value) => /^[0-9]{1,19}$/.test(value) && BigInt(value) <= (1n << 63n) - 1n,
  );
const raw = z.string().max(90000);
export const scValueSchema = z.object({
  type: z.string().max(80),
  supported: z.boolean(),
  value: z.unknown(),
  rawXdr: raw.optional(),
});
const evidence = z.object({
  returnValue: scValueSchema.nullable(),
  transactionData: raw.nullable(),
  authorizations: z
    .array(
      z.object({
        credentialType: z.string(),
        rootInvocationXdr: raw,
        rawXdr: raw,
        authorization: z.literal("REQUESTED"),
      }),
    )
    .max(64)
    .nullable(),
  diagnostics: z
    .array(
      z.object({
        type: z.string(),
        contractId: z.string().nullable(),
        inSuccessfulContractCall: z.boolean(),
        topics: z.array(scValueSchema).max(16),
        data: scValueSchema,
        rawXdr: raw,
        trust: z.literal("UNTRUSTED"),
      }),
    )
    .max(128)
    .nullable(),
  stateChanges: z
    .array(
      z.object({
        type: z.union([
          z.number().int(),
          z.enum(["created", "updated", "deleted"]),
        ]),
        keyXdr: raw,
        beforeXdr: raw.nullable(),
        afterXdr: raw.nullable(),
      }),
    )
    .max(128)
    .nullable(),
  restore: z
    .object({
      mode: z.enum(["SEPARATE_RESTORATION", "ARCHIVED_ENTRIES"]),
      archivedEntryIndices: z.array(z.number().int().nonnegative()).max(128),
      transactionData: raw,
      minResourceFee: integer,
    })
    .nullable(),
});
const prepared = z.object({
  unsignedXdr: raw,
  hash: z.string().regex(/^[a-f0-9]{64}$/),
  fee: integer,
  feeXlm: z.string(),
  changes: z.array(z.string()).max(12),
  requiresSecurityReview: z.literal(true),
});
export const simulationResultSchema = z
  .object({
    simulationId: z.uuid().nullable().default(null),
    authorizationMode: z
      .enum(["RECORD", "ENFORCE", "UNKNOWN"])
      .default("UNKNOWN"),
    verifiedAsset: supportedAssetSchema.nullable().default(null),
    transaction: z
      .object({
        sourceAccount: z.string(),
        recipient: z.string(),
        amount: integer,
        contractId: z.string(),
        decimals: z.literal(7),
      })
      .nullable(),
    status: z.enum(simulationStatuses),
    network: z.literal("TESTNET"),
    ledger: z.number().int().positive().max(4294967295).nullable(),
    timestamp: z.iso.datetime(),
    validUntil: z.iso.datetime().nullable(),
    expiresAt: z.iso.datetime().nullable(),
    originalHash: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .nullable(),
    evidence,
    fees: z.object({
      preliminary: integer.nullable(),
      minimumResource: integer.nullable(),
      prepared: integer.nullable(),
      preliminaryXlm: z.string().nullable(),
      minimumResourceXlm: z.string().nullable(),
      preparedXlm: z.string().nullable(),
    }),
    prepared: prepared.nullable(),
    preparationError: z
      .object({
        code: z.string(),
        message: z.string(),
        retryable: z.boolean(),
        action: z.string().optional(),
      })
      .nullable(),
    error: z
      .object({
        code: z.string(),
        message: z.string().max(4096),
        retryable: z.boolean(),
        action: z.string().optional(),
      })
      .nullable(),
    limitations: z.array(z.string().max(1000)).max(30),
    analysis: z.object({
      security: z.literal("NOT_RUN"),
      intent: z.literal("NOT_RUN"),
      movements: z.literal("NOT_RUN"),
    }),
  })
  .superRefine((value, ctx) => {
    const reject = (message: string) =>
      ctx.addIssue({ code: "custom", message });
    const observed = ["SUCCESS", "FAILED", "RESTORE_REQUIRED"].includes(
      value.status,
    );
    if (
      observed &&
      (!value.ledger ||
        !value.originalHash ||
        !value.transaction ||
        !value.expiresAt ||
        !value.validUntil ||
        value.fees.preliminary === null ||
        value.evidence.diagnostics === null)
    )
      reject(
        "Observed simulation requires transaction identity, ledger, fees, diagnostics and bounded freshness.",
      );
    if (value.validUntil) {
      const timestamp = Date.parse(value.timestamp),
        end = Date.parse(value.validUntil);
      if (
        !value.expiresAt ||
        end <= timestamp ||
        end > timestamp + 60000 ||
        end > Date.parse(value.expiresAt)
      )
        reject(
          "Simulation freshness must be bounded by sixty seconds and transaction expiration.",
        );
    }
    if (
      (value.status === "SUCCESS" || value.status === "RESTORE_REQUIRED") &&
      (!value.evidence.transactionData ||
        !value.evidence.returnValue ||
        value.evidence.authorizations === null ||
        value.fees.minimumResource === null)
    )
      reject(
        "Successful invocation evidence must include resources, return value and requested authorizations.",
      );
    if (value.status === "SUCCESS" && (value.error || value.evidence.restore))
      reject(
        "A successful simulation cannot contain failure or restoration requirements.",
      );
    if (
      value.status === "RESTORE_REQUIRED" &&
      (!value.error || !value.evidence.restore)
    )
      reject("Restoration classification requires restoration evidence.");
    if (value.status === "FAILED" && !value.error)
      reject("Failed simulation requires an actual RPC error.");
    if (value.prepared && value.preparationError)
      reject("Preparation cannot both succeed and fail.");
    if (value.prepared && value.prepared.hash === value.originalHash)
      reject("Prepared and original payloads must have distinct hashes.");
    if (value.prepared && value.prepared.fee !== value.fees.prepared)
      reject("Prepared fee evidence must match the assembled fee.");
    if (value.status !== "SUCCESS" && value.prepared)
      ctx.addIssue({
        code: "custom",
        message: "Only successful simulation may have a prepared transaction.",
      });
  });
export type SimulationResult = z.infer<typeof simulationResultSchema>;
export const SIMULATION_LIMITATIONS = [
  "Simulation predicts behavior at the returned ledger; it does not commit changes or guarantee future execution.",
  "The raw simulation service does not run analyzers. Supported movement and authorization analysis, when requested, appears separately in its bound intelligence report; security policy and intent comparison have not run.",
  "Requested authorizations are not granted permissions or complete execution traces. Contract events are untrusted evidence.",
  "Missing ledger changes or diagnostics do not prove that no changes or failures occur.",
  "Fees are estimates, not a promise of the final fee charged. Prepared unsigned transactions require future security review.",
  "Unsigned XDR does not prove its original network. Explicit Testnet context is used for simulation and hashing.",
] as const;
export function emptySimulation(
  status: SimulationStatus = "UNAVAILABLE",
  now = new Date(),
): SimulationResult {
  return {
    simulationId: crypto.randomUUID(),
    authorizationMode: "UNKNOWN",
    verifiedAsset: null,
    transaction: null,
    status,
    network: "TESTNET",
    ledger: null,
    timestamp: now.toISOString(),
    validUntil: null,
    expiresAt: null,
    originalHash: null,
    evidence: {
      returnValue: null,
      transactionData: null,
      authorizations: null,
      diagnostics: null,
      stateChanges: null,
      restore: null,
    },
    fees: {
      preliminary: null,
      minimumResource: null,
      prepared: null,
      preliminaryXlm: null,
      minimumResourceXlm: null,
      preparedXlm: null,
    },
    prepared: null,
    preparationError: null,
    error: null,
    limitations: [...SIMULATION_LIMITATIONS],
    analysis: { security: "NOT_RUN", intent: "NOT_RUN", movements: "NOT_RUN" },
  };
}
