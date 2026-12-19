import "server-only";
import {
  Networks,
  Transaction,
  TransactionBuilder,
} from "@stellar/stellar-sdk/base";
import { validateReviewRequestSchema } from "@/core/transactions/review-types";
import { decodeTransaction } from "@/core/stellar/decoder";
import { immutableIntent } from "./intent";
import { fingerprint } from "./canonical";
import { resolvePolicy } from "./policy";
import { authenticateReviewArtifact } from "./review-artifact";
import { ApiError } from "@/core/api/errors";
export interface ReviewLedger {
  sequence: number;
  closeTime: string;
}
export async function verifyReview(
  input: unknown,
  secret: Buffer | null,
  latest: () => Promise<ReviewLedger>,
  clock = () => new Date(),
) {
  const request = validateReviewRequestSchema.parse(input);
  const payload = authenticateReviewArtifact(request.artifact, secret, clock());
  const intent = immutableIntent(request.intent),
    policy = resolvePolicy(request.policy);
  const decoded = decodeTransaction(request.xdr, request.network);
  const tx = TransactionBuilder.fromXdr(
    decoded.rawEnvelopeXdr,
    Networks.TESTNET,
  );
  if (
    !(tx instanceof Transaction) ||
    decoded.signatures.present ||
    decoded.hash !== payload.preparedHash ||
    tx.source !== payload.sourceAccount ||
    intent.sourceAccount !== payload.sourceAccount ||
    fingerprint(intent) !== payload.intentFingerprint ||
    fingerprint(policy) !== payload.policyFingerprint ||
    policy.id !== payload.policyId ||
    policy.version !== payload.policyVersion
  ) {
    throw new ApiError(
      "REVIEW_BINDING_MISMATCH",
      "Transaction, source, intent or policy changed. Request a new review.",
      409,
    );
  }
  let ledger: ReviewLedger;
  try {
    ledger = await latest();
  } catch {
    throw new ApiError(
      "REVIEW_LEDGER_UNAVAILABLE",
      "A fresh verified Testnet ledger is required.",
      503,
      true,
    );
  }
  // Recheck authentication time after the upstream wait; never renew the artifact.
  authenticateReviewArtifact(request.artifact, secret, clock());
  const now = clock().getTime(),
    seconds = BigInt(Math.floor(now / 1000));
  const close = Number(ledger.closeTime) * 1000;
  if (
    Number.isSafeInteger(close) &&
    /^[0-9]+$/.test(ledger.closeTime) &&
    close > now + 2000
  )
    throw new ApiError(
      "REVIEW_CLOCK_SKEW",
      "The verified ledger timestamp is more than two seconds ahead of the server clock. Check server time and RPC observations; execution remains blocked.",
      409,
    );
  if (
    !Number.isSafeInteger(ledger.sequence) ||
    !/^[0-9]+$/.test(ledger.closeTime) ||
    !Number.isSafeInteger(close) ||
    ledger.sequence < payload.simulationLedger ||
    ledger.sequence - payload.simulationLedger > policy.maximumLedgerDrift ||
    now - Date.parse(payload.simulationTimestamp) >= policy.maximumAgeMs ||
    now - close >= policy.maximumAgeMs ||
    Date.parse(intent.expiresAt) <= now ||
    Date.parse(intent.createdAt) > now + 1000 ||
    !tx.timeBounds ||
    BigInt(tx.timeBounds.maxTime) === 0n ||
    BigInt(tx.timeBounds.maxTime) <= seconds ||
    BigInt(tx.timeBounds.minTime) > seconds ||
    (tx.ledgerBounds &&
      (ledger.sequence < tx.ledgerBounds.minLedger ||
        (tx.ledgerBounds.maxLedger !== 0 &&
          ledger.sequence >= tx.ledgerBounds.maxLedger)))
  ) {
    throw new ApiError(
      "REVIEW_STALE",
      "The review or transaction is stale or outside its validity bounds. Request a new review.",
      409,
    );
  }
  return {
    valid: true as const,
    reviewId: payload.reviewId,
    preparedHash: decoded.hash,
    expiresAt: payload.expiresAt,
    latestLedger: ledger.sequence,
    limitations: [
      "Integrity and freshness validation only; no wallet signature, ownership proof or execution permission.",
      "Reusable until expiration. Submission duplicate controls are process-local, not durable or distributed single-use enforcement.",
    ],
  };
}
