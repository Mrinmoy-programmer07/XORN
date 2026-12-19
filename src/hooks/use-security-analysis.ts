"use client";
import { useCallback } from "react";
import type { PolicyInput } from "@/core/security/policy";
import { useTransactionReview } from "./use-transaction-review";
export interface SecurityRequest {
  xdr: string;
  expectedHash: string;
  intent?: unknown;
  policy?: PolicyInput;
  reviewedAccount?: string;
  wallet?: { account: string; passphrase: string };
}
export function useSecurityAnalysis() {
  const review = useTransactionReview();
  const runReview = review.run;
  const run = useCallback(
    async (input: SecurityRequest) => {
      const value = await runReview(
        {
          mode: "INSPECT_XDR",
          xdr: input.xdr,
          network: "TESTNET",
          intent: input.intent,
          policy: input.policy,
          reviewedAccount: input.reviewedAccount,
        },
        input.expectedHash,
      );
      return value?.analysis ?? null;
    },
    [runReview],
  );
  return { ...review, run };
}
