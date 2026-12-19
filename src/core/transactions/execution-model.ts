import { z } from "zod";
import { validateReviewRequestSchema } from "./review-types";
import { publicAccountSchema, nativeContractId } from "./input";
export const transactionHashSchema = z.string().regex(/^[a-f0-9]{64}$/);
// SDK 17.5.0 declares numbers but preserves the RPC wire's decimal strings in practice.
export const rpcTimestampSchema = z
  .union([
    z.number().int().nonnegative().max(253402300799),
    z
      .string()
      .max(12)
      .regex(/^(0|[1-9][0-9]*)$/)
      .refine((value) => Number(value) <= 253402300799),
  ])
  .transform(Number);
export const signedRequestSchema = validateReviewRequestSchema
  .omit({ xdr: true })
  .extend({ signedXdr: z.string().min(1).max(91480) })
  .strict();
export const submitRequestSchema = signedRequestSchema
  .extend({ retry: z.boolean().default(false) })
  .strict();
export const executionSummarySchema = z.object({
  source: publicAccountSchema,
  recipient: publicAccountSchema,
  contract: z.literal(nativeContractId()),
  amount: z.string().regex(/^[1-9][0-9]*$/),
  fee: z.string().regex(/^[0-9]+$/),
});
export const signingValidationSchema = z.object({
  valid: z.literal(true),
  hash: transactionHashSchema,
  reviewId: z.uuid(),
  expiresAt: z.iso.datetime(),
  latestLedger: z.number().int().positive(),
  summary: executionSummarySchema,
  signer: publicAccountSchema,
  limitations: z.array(z.string()),
});
export const receiptSchema = z.object({
  hash: transactionHashSchema,
  network: z.literal("TESTNET"),
  status: z.literal("CONFIRMED"),
  ledger: z.number().int().positive(),
  ledgerCloseTime: z.iso.datetime(),
  feeCharged: z
    .string()
    .regex(/^[0-9]+$/)
    .nullable(),
  declared: executionSummarySchema.nullable(),
  observedTransfer: z
    .object({
      from: publicAccountSchema,
      to: publicAccountSchema,
      contract: z.string(),
      amount: z.string().regex(/^[0-9]+$/),
    })
    .nullable(),
  reviewId: z.uuid().nullable(),
  explorerUrl: z.url(),
  limitations: z.array(z.string()),
});
export const transactionStatusSchema = z
  .object({
    hash: transactionHashSchema,
    network: z.literal("TESTNET"),
    sourceAccount: publicAccountSchema.nullable().optional(),
    status: z.enum([
      "CONFIRMED",
      "FAILED",
      "NOT_FOUND",
      "UNKNOWN",
      "RPC_UNAVAILABLE",
    ]),
    ledger: z.number().int().positive().nullable(),
    latestLedger: z.number().int().positive().nullable(),
    observedAt: z.iso.datetime(),
    receipt: receiptSchema.nullable(),
    errorCode: z.string().nullable(),
    errorResultXdr: z.string().max(90000).nullable(),
    diagnosticEventsXdr: z.array(z.string().max(90000)).max(64).optional(),
    limitations: z.array(z.string()),
  })
  .superRefine((value, context) => {
    if (
      (value.status === "CONFIRMED" && (!value.receipt || !value.ledger)) ||
      (value.receipt &&
        (value.status !== "CONFIRMED" ||
          value.receipt.hash !== value.hash ||
          value.receipt.ledger !== value.ledger)) ||
      (value.status === "FAILED" && (!value.ledger || !value.errorResultXdr))
    )
      context.addIssue({
        code: "custom",
        message:
          "Confirmation evidence does not match the transaction status, hash or ledger.",
      });
  });
export const submissionResultSchema = z
  .object({
    hash: transactionHashSchema,
    network: z.literal("TESTNET"),
    state: z.enum([
      "PENDING_CONFIRMATION",
      "CONFIRMED",
      "FAILED",
      "UNKNOWN_OUTCOME",
    ]),
    submissionStatus: z
      .enum(["PENDING", "DUPLICATE", "TRY_AGAIN_LATER", "ERROR", "UNKNOWN"])
      .nullable(),
    submittedAt: z.iso.datetime(),
    latestLedger: z.number().int().positive().nullable(),
    errorResultXdr: z.string().max(90000).nullable(),
    diagnosticEventsXdr: z.array(z.string().max(90000)).max(64).optional(),
    status: transactionStatusSchema.nullable(),
    reviewId: z.uuid(),
    limitations: z.array(z.string()),
  })
  .superRefine((value, context) => {
    if (
      (value.status && value.status.hash !== value.hash) ||
      (value.state === "CONFIRMED" && value.status?.status !== "CONFIRMED") ||
      (value.state === "FAILED" &&
        value.status?.status !== "FAILED" &&
        !(value.submissionStatus === "ERROR" && value.errorResultXdr))
    )
      context.addIssue({
        code: "custom",
        message: "Submission outcome requires matching network evidence.",
      });
  });
export type TransactionStatus = z.infer<typeof transactionStatusSchema>;
export type SubmissionResult = z.infer<typeof submissionResultSchema>;
export type ExecutionSummary = z.infer<typeof executionSummarySchema>;
export type TransactionReceipt = z.infer<typeof receiptSchema>;
export const executionLimitations = [
  "Only one native XLM SAC transfer and a single master-key account without additional signers are supported.",
  "Source-account Soroban credentials rely on envelope signing; independent address/delegate authorization signatures are unsupported.",
  "Review and signature validation do not guarantee safety or successful execution. The network performs final protocol validation.",
];
