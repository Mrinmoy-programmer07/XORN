// Generated from src/core/transaction.ts. Run npm run sdk:sync; do not hand-edit.
// Schemas only: no security rules, RPC adapter, wallet or execution issuer.
import { z } from "zod";
import {
  baseUnitAmountSchema,
  identifierSchema,
  stellarNetworkSchema,
  type BaseUnitAmount,
  type StellarNetwork,
} from "./shared.js";

export const assetIdentitySchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("NATIVE") }),
  z.strictObject({
    kind: z.literal("CLASSIC"),
    code: identifierSchema,
    issuer: identifierSchema,
  }),
  z.strictObject({ kind: z.literal("CONTRACT"), contractId: identifierSchema }),
]);
export type AssetIdentity = z.infer<typeof assetIdentitySchema>;

/** This must be supplied independently by the user, never inferred from XDR. */
export const transactionIntentSchema = z.strictObject({
  action: z.enum(["PAYMENT", "CONTRACT_INVOCATION", "OTHER"]),
  network: stellarNetworkSchema,
  sourceAccount: identifierSchema,
  expectedAsset: assetIdentitySchema,
  maximumOutflow: baseUnitAmountSchema,
  expectedRecipients: z.array(identifierSchema).max(100),
  permittedContracts: z.array(identifierSchema).max(100).optional(),
  permittedAuthorizationActions: z.array(identifierSchema).max(100).optional(),
  maximumFee: baseUnitAmountSchema.optional(),
});
export type TransactionIntent = z.infer<typeof transactionIntentSchema>;

/** Internal normalized contract, deliberately independent of SDK operation names. */
export type TransactionOperation =
  | {
      kind: "PAYMENT";
      index: number;
      sourceAccount?: string;
      destination: string;
      asset: AssetIdentity;
      amount: BaseUnitAmount;
    }
  | {
      kind: "CONTRACT_INVOCATION";
      index: number;
      sourceAccount?: string;
      contractId: string;
      functionName: string;
      arguments: readonly unknown[];
      authorizationEntries?: readonly { rawXdr: string; details: unknown }[];
    }
  | {
      kind:
        | "CREATE_ACCOUNT"
        | "CHANGE_TRUST"
        | "SET_OPTIONS"
        | "ACCOUNT_MERGE"
        | "INVOKE_HOST_FUNCTION"
        | "EXTEND_FOOTPRINT_TTL"
        | "RESTORE_FOOTPRINT";
      index: number;
      sourceAccount?: string;
      details: unknown;
    }
  | {
      kind: "UNSUPPORTED";
      index: number;
      operationType: string;
      reason: string;
      sourceAccount?: string;
    };

export type InspectedOperation = TransactionOperation & {
  rawXdr: string;
  operationType: string;
};

export interface DecodedTransaction {
  network: StellarNetwork;
  sourceAccount: string;
  fee: BaseUnitAmount;
  sequence: string;
  operations: readonly InspectedOperation[];
  limitations: readonly string[];
  envelopeType: "envelopeTypeTx";
  hash: string;
  feeXlm: string;
  operationCount: number;
  memo: unknown;
  timeBounds: { minTime: string; maxTime: string } | null;
  ledgerBounds: { minLedger: number; maxLedger: number } | null;
  preconditions: unknown;
  signatures: { present: boolean; count: number; verified: false };
  sorobanData: unknown;
  rawEnvelopeXdr: string;
  coverage: {
    supportedOperations: number;
    unsupportedOperations: number;
    /** Uninterpreted argument leaves; not a security-analysis result. */
    unsupportedValues: number;
    securityAnalysis: "NOT_RUN";
    simulation: "NOT_RUN";
  };
}
