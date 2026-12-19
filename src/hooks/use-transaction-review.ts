"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiRequest } from "@/lib/api-client";
import {
  reviewRequestSchema,
  reviewResultSchema,
  validationResultSchema,
  type ReviewResult,
} from "@/core/transactions/review-types";
import { resolvePolicy } from "@/core/security/policy";
export type ReviewLifecycle =
  | "IDLE"
  | "REVIEWING"
  | "ELIGIBLE"
  | "BLOCKED"
  | "VALIDATING_ARTIFACT"
  | "STALE"
  | "EXPIRED"
  | "INVALIDATED"
  | "ERROR";
export function useTransactionReview() {
  const [review, setReview] = useState<ReviewResult | null>(null),
    [status, setStatus] = useState<ReviewLifecycle>("IDLE"),
    [error, setError] = useState(""),
    [validation, setValidation] = useState("");
  const active = useRef<AbortController | null>(null);
  const invalidate = useCallback((message = "") => {
    active.current?.abort();
    active.current = null;
    setReview(null);
    setError(message);
    setValidation("");
    setStatus(message.includes("expired") ? "EXPIRED" : "INVALIDATED");
  }, []);
  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => {
    if (!review?.expiresAt) return;
    const timer = setTimeout(
      () => invalidate("Review expired. Simulate and verify again."),
      Math.max(0, Date.parse(review.expiresAt) - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [review, invalidate]);
  const run = useCallback(async (input: unknown, expectedHash?: string) => {
    if (active.current) return null;
    const controller = new AbortController();
    active.current = controller;
    setReview(null);
    setError("");
    setValidation("");
    setStatus("REVIEWING");
    try {
      const request = reviewRequestSchema.parse(input);
      const value = await apiRequest(
        "/api/transactions/review",
        reviewResultSchema,
        { body: request, signal: controller.signal },
      );
      if (controller.signal.aborted || active.current !== controller)
        return null;
      const s = value.analysis.security;
      if (
        value.mode !== request.mode ||
        (expectedHash && s.originalTransactionHash !== expectedHash) ||
        JSON.stringify(s.intent) !== JSON.stringify(request.intent ?? null) ||
        JSON.stringify(s.policy) !==
          JSON.stringify(resolvePolicy(request.policy)) ||
        JSON.stringify(s.walletContext) !==
          JSON.stringify(
            request.mode === "BUILD_AND_REVIEW" ? request.wallet : null,
          ) ||
        !value.expiresAt ||
        Date.parse(value.expiresAt) <= Date.now() ||
        (request.mode === "INSPECT_XDR" &&
          (value.artifact ||
            value.eligibility.eligibleForSigningReview ||
            (request.reviewedAccount &&
              value.analysis.intelligence.report.reviewedAccount !==
                request.reviewedAccount))) ||
        (request.mode === "BUILD_AND_REVIEW" &&
          (!value.draft ||
            value.draft.intentId !== request.intent.id ||
            value.draft.sourceAccount !== request.input.sourceAccount ||
            value.draft.recipient !== request.input.recipient ||
            value.draft.amount !== request.intent.expectedAmount ||
            value.originalXdr !== value.draft.unsignedXdr ||
            s.originalTransactionHash !== value.draft.hash))
      )
        throw new Error(
          "Review is stale or does not match the transaction, independent intent or policy.",
        );
      setReview(value);
      setStatus(
        value.eligibility.eligibleForSigningReview ? "ELIGIBLE" : "BLOCKED",
      );
      return value;
    } catch (e) {
      if (!controller.signal.aborted && active.current === controller) {
        setError(e instanceof Error ? e.message : "Review failed.");
        setStatus("ERROR");
      }
      return null;
    } finally {
      if (active.current === controller) active.current = null;
    }
  }, []);
  const revalidate = useCallback(async () => {
    if (
      active.current ||
      !review?.artifact ||
      !review.preparedXdr ||
      !review.analysis.security.intent
    )
      return;
    const controller = new AbortController();
    active.current = controller;
    setStatus("VALIDATING_ARTIFACT");
    setValidation("");
    const policy = Object.fromEntries(
      Object.entries(review.analysis.security.policy).filter(
        ([key]) => !["id", "version", "network"].includes(key),
      ),
    );
    try {
      const value = await apiRequest(
        "/api/transactions/review/validate",
        validationResultSchema,
        {
          signal: controller.signal,
          body: {
            artifact: review.artifact,
            xdr: review.preparedXdr,
            network: "TESTNET",
            intent: review.analysis.security.intent,
            policy,
          },
        },
      );
      if (controller.signal.aborted || active.current !== controller) return;
      if (
        value.reviewId !== review.reviewId ||
        value.preparedHash !==
          review.analysis.security.preparedTransactionHash ||
        value.expiresAt !== review.expiresAt ||
        Date.parse(value.expiresAt) <= Date.now()
      )
        throw new Error("Review validation does not match this review.");
      setStatus("ELIGIBLE");
      setValidation(
        `Review integrity verified at Testnet ledger ${value.latestLedger}. No signing or submission permission granted.`,
      );
    } catch (e) {
      if (!controller.signal.aborted && active.current === controller) {
        setReview(null);
        setStatus("STALE");
        setError(
          e instanceof Error
            ? e.message
            : "Review validation failed. Review again.",
        );
      }
    } finally {
      if (active.current === controller) active.current = null;
    }
  }, [review]);
  return {
    review,
    response: review?.analysis ?? null,
    loading: status === "REVIEWING" || status === "VALIDATING_ARTIFACT",
    status,
    error,
    validation,
    run,
    revalidate,
    invalidate,
  };
}
