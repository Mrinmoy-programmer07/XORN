import "server-only";
import { z } from "zod";
import { xdr } from "@stellar/stellar-sdk/base";
import { getStellarConfig, type StellarConfig } from "@/config/stellar";
import { reviewSecret } from "@/config/review";
import { ApiError } from "@/core/api/errors";
import { authenticateReviewArtifact } from "@/core/security/review-artifact";
import { verifyReview } from "@/core/security/review-verifier";
import { immutableIntent } from "@/core/security/intent";
import { resolvePolicy } from "@/core/security/policy";
import { fingerprint } from "@/core/security/canonical";
import { validateReviewRequestSchema } from "@/core/transactions/review-types";
import {
  parseExecutionTransaction,
  unsignedBody,
  executionScope,
  verifySourceSignature,
} from "@/core/transactions/execution-scope";
import { verifySigningAccount } from "@/core/transactions/signing-account";
import {
  createExecutionRpc,
  type ExecutionRpc,
} from "@/core/transactions/execution-rpc";
import {
  executionLimitations,
  rpcTimestampSchema,
  signingValidationSchema,
  signedRequestSchema,
  submitRequestSchema,
  submissionResultSchema,
  type SubmissionResult,
} from "@/core/transactions/execution-model";
import { getTransactionStatus } from "@/core/transactions/confirmation";
import { boundedRequest, createStellarClient } from "@/core/stellar/client";
import {
  createSorobanReader,
  assertTestnetConfig,
  type SorobanReader,
} from "@/core/stellar/soroban";
import { checkXdrResources } from "@/core/stellar/resource-limits";
type Context = {
  config?: StellarConfig;
  reader?: SorobanReader;
  rpc?: ExecutionRpc;
  secret?: Buffer | null;
  clock?: () => Date;
};
function dependencies(options: Context) {
  const config = options.config ?? getStellarConfig();
  assertTestnetConfig(config);
  return {
    config,
    reader: options.reader ?? createSorobanReader(config),
    rpc: options.rpc ?? createExecutionRpc(config),
    secret: options.secret === undefined ? reviewSecret() : options.secret,
    clock: options.clock ?? (() => new Date()),
  };
}
/** One trusted gate reused before a popup, after signing and immediately before broadcast. */
export async function validateExecution(
  input: unknown,
  signed: boolean,
  options: Context = {},
) {
  const d = dependencies(options);
  const request = signed
    ? signedRequestSchema.parse(input)
    : validateReviewRequestSchema.parse(input);
  const payload = authenticateReviewArtifact(
    request.artifact,
    d.secret,
    d.clock(),
  );
  const envelope = "signedXdr" in request ? request.signedXdr : request.xdr;
  const tx = parseExecutionTransaction(envelope, d.config.maxXdrBytes),
    hash = Buffer.from(tx.hash()).toString("hex");
  if (hash !== payload.preparedHash || tx.source !== payload.sourceAccount)
    throw new ApiError(
      "REVIEW_BINDING_MISMATCH",
      "The transaction body differs from the authenticated review.",
      409,
    );
  const summary = executionScope(tx);
  if (signed) verifySourceSignature(tx);
  else if (tx.signatures.length)
    throw new ApiError(
      "INVALID_REQUEST",
      "Pre-signing validation requires unsigned prepared XDR.",
    );
  const account = await verifySigningAccount(
    tx.source,
    tx.sequence,
    d.config,
    d.reader,
  );
  const valid = await verifyReview(
    {
      artifact: request.artifact,
      xdr: unsignedBody(tx),
      network: "TESTNET",
      intent: request.intent,
      policy: request.policy,
    },
    d.secret,
    () => createStellarClient(d.config, d.reader).getLatestLedger(),
    d.clock,
  );
  return {
    transaction: tx,
    validation: signingValidationSchema.parse({
      valid: true,
      hash,
      reviewId: valid.reviewId,
      expiresAt: valid.expiresAt,
      latestLedger: valid.latestLedger,
      summary,
      signer: account.signer,
      limitations: executionLimitations,
    }),
  };
}
/** Process-local duplicate controls only. Records contain hash/results, never signed envelopes or tokens. */
export function createSecureExecutionService(options: Context = {}) {
  const records = new Map<string, { at: number; result: SubmissionResult }>(),
    active = new Set<string>();
  return {
    async submit(input: unknown): Promise<SubmissionResult> {
      const request = submitRequestSchema.parse(input),
        d = dependencies(options);
      const payload = authenticateReviewArtifact(
        request.artifact,
        d.secret,
        d.clock(),
      );
      const tx = parseExecutionTransaction(
          request.signedXdr,
          d.config.maxXdrBytes,
        ),
        hash = Buffer.from(tx.hash()).toString("hex");
      const intent = immutableIntent(request.intent),
        policy = resolvePolicy(request.policy);
      if (
        hash !== payload.preparedHash ||
        tx.source !== payload.sourceAccount ||
        intent.sourceAccount !== payload.sourceAccount ||
        fingerprint(intent) !== payload.intentFingerprint ||
        fingerprint(policy) !== payload.policyFingerprint ||
        policy.id !== payload.policyId ||
        policy.version !== payload.policyVersion
      )
        throw new ApiError(
          "REVIEW_BINDING_MISMATCH",
          "The signed body, intent or policy differs from the reviewed transaction.",
          409,
        );
      verifySourceSignature(tx);
      executionScope(tx);
      if (active.has(hash))
        throw new ApiError(
          "SUBMISSION_IN_PROGRESS",
          "This exact transaction is already being processed. Check its hash.",
          409,
          true,
        );
      for (const [key, value] of records)
        if (d.clock().getTime() - value.at > 600000) records.delete(key);
      const prior = records.get(hash);
      if (
        prior &&
        (!request.retry ||
          prior.result.state === "CONFIRMED" ||
          prior.result.state === "FAILED")
      )
        return prior.result;
      if (records.size + active.size >= 256)
        throw new ApiError(
          "EXECUTION_CAPACITY",
          "Execution requests are busy. Check existing transaction status and retry later.",
          429,
          true,
        );
      active.add(hash);
      try {
        // An already confirmed body can be looked up without inventing a replacement transaction.
        const existing = await getTransactionStatus(
          hash,
          d.config,
          d.reader,
          d.rpc,
          d.clock,
        );
        if (
          existing.status === "RPC_UNAVAILABLE" ||
          existing.status === "UNKNOWN"
        )
          throw new ApiError(
            "RPC_UNAVAILABLE",
            "Transaction status cannot be established before broadcast.",
            503,
            true,
          );
        let result: SubmissionResult;
        if (existing.status === "CONFIRMED" || existing.status === "FAILED") {
          verifySourceSignature(tx);
          executionScope(tx);
          result = {
            hash,
            network: "TESTNET",
            state: existing.status,
            submissionStatus: "DUPLICATE",
            submittedAt: d.clock().toISOString(),
            latestLedger: existing.latestLedger,
            errorResultXdr: existing.errorResultXdr,
            status: existing,
            reviewId: payload.reviewId,
            limitations: [
              "This exact transaction is already recorded by Testnet; no broadcast was made.",
            ],
          };
        } else {
          const { transaction, validation } = await validateExecution(
            {
              artifact: request.artifact,
              signedXdr: request.signedXdr,
              network: request.network,
              intent: request.intent,
              policy: request.policy,
            },
            true,
            d,
          );
          result = {
            hash,
            network: "TESTNET",
            state: "UNKNOWN_OUTCOME",
            submissionStatus: "UNKNOWN",
            submittedAt: d.clock().toISOString(),
            latestLedger: validation.latestLedger,
            errorResultXdr: null,
            status: null,
            reviewId: validation.reviewId,
            limitations: [
              ...executionLimitations,
              "Process-local duplicate controls are not durable single-use enforcement; an unchanged artifact can be reused until expiry.",
            ],
          };
          try {
            const response = z
              .object({
                hash: z.string(),
                status: z.enum([
                  "PENDING",
                  "DUPLICATE",
                  "TRY_AGAIN_LATER",
                  "ERROR",
                ]),
                latestLedger: z.number().int().positive(),
                latestLedgerCloseTime: rpcTimestampSchema,
                errorResult: z
                  .custom<xdr.TransactionResult>(
                    (v) => v instanceof xdr.TransactionResult,
                  )
                  .optional(),
                diagnosticEvents: z
                  .array(
                    z.custom<xdr.DiagnosticEvent>(
                      (v) => v instanceof xdr.DiagnosticEvent,
                    ),
                  )
                  .max(64)
                  .optional(),
              })
              .parse(
                await boundedRequest(
                  () => d.rpc.sendTransaction(transaction),
                  d.config.timeoutMs,
                ),
              );
            if (
              response.hash !== hash ||
              (response.status === "ERROR" &&
                (!response.errorResult ||
                  response.errorResult.result.type === "txSuccess")) ||
              (response.status !== "ERROR" && !!response.errorResult)
            )
              throw new Error("Unverified submission response");
            if (response.errorResult)
              checkXdrResources(response.errorResult, {
                depth: 48,
                nodes: 8192,
                bytes: 65536,
              });
            const diagnostics = response.diagnosticEvents?.map((event) => {
              checkXdrResources(event, {
                depth: 32,
                nodes: 2048,
                bytes: 65536,
              });
              return event.toXdr("base64");
            });
            result = {
              ...result,
              state:
                response.status === "ERROR"
                  ? "FAILED"
                  : response.status === "TRY_AGAIN_LATER"
                    ? "UNKNOWN_OUTCOME"
                    : "PENDING_CONFIRMATION",
              submissionStatus: response.status,
              latestLedger: response.latestLedger,
              errorResultXdr: response.errorResult?.toXdr("base64") ?? null,
              diagnosticEventsXdr: diagnostics,
            };
          } catch {
            const status = await getTransactionStatus(
              hash,
              d.config,
              d.reader,
              d.rpc,
              d.clock,
            );
            result = {
              ...result,
              status,
              state:
                status.status === "CONFIRMED" || status.status === "FAILED"
                  ? status.status
                  : "UNKNOWN_OUTCOME",
              limitations: [
                ...result.limitations,
                "Broadcast may have occurred. Check this original hash; no replacement payment or automatic broadcast retry was made.",
              ],
            };
          }
        }
        const checked = submissionResultSchema.parse(result);
        records.set(hash, { at: d.clock().getTime(), result: checked });
        return checked;
      } finally {
        active.delete(hash);
      }
    },
  };
}
// One coordinator per Node process, not one per request.
export const secureExecutionService = createSecureExecutionService();
