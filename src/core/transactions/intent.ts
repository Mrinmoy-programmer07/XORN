import type { TransferInput } from "./input";
import {
  nativeContractId,
  transferAmount,
  validateTransferInput,
} from "./input";
import { transactionIntentSchema } from "@/core/transaction";
import { z } from "zod";
export const intentSnapshotSchema = transactionIntentSchema.extend({
  schemaVersion: z.literal("1.1").optional(),
  expiresAt: z.iso.datetime().optional(),
  id: z.uuid(),
  createdAt: z.iso.datetime(),
  intendedAction: z.literal("TOKEN_TRANSFER"),
  expectedAmount: z
    .string()
    .max(19)
    .regex(/^[1-9][0-9]*$/),
  tokenDecimals: z.literal(7),
});
export function captureIntent(
  input: TransferInput,
  now = new Date(),
  id = crypto.randomUUID(),
) {
  const form = validateTransferInput(input),
    amount = transferAmount(form.amount),
    contractId = nativeContractId();
  const declared = transactionIntentSchema.parse({
    network: "TESTNET",
    sourceAccount: form.sourceAccount,
    action: "CONTRACT_INVOCATION",
    expectedAsset: { kind: "CONTRACT", contractId },
    maximumOutflow: amount,
    expectedRecipients: [form.recipient],
    permittedContracts: [contractId],
    ...(form.maximumFee ? { maximumFee: form.maximumFee } : {}),
  });
  return Object.freeze({
    ...declared,
    expectedAsset: Object.freeze(declared.expectedAsset),
    expectedRecipients: Object.freeze([...declared.expectedRecipients]),
    permittedContracts: Object.freeze([contractId]),
    id,
    schemaVersion: "1.1" as const,
    expiresAt: new Date(now.getTime() + 300000).toISOString(),
    permittedAuthorizationActions: Object.freeze(["transfer"]),
    createdAt: now.toISOString(),
    intendedAction: "TOKEN_TRANSFER" as const,
    expectedAmount: amount,
    tokenDecimals: 7 as const,
  });
}
export type IntentSnapshot = Readonly<
  Omit<
    z.infer<typeof intentSnapshotSchema>,
    | "expectedRecipients"
    | "permittedContracts"
    | "permittedAuthorizationActions"
  > & {
    expectedRecipients: readonly string[];
    permittedContracts?: readonly string[];
    permittedAuthorizationActions?: readonly string[];
  }
>;
