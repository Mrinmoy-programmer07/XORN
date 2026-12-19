import "server-only";
import { randomUUID } from "node:crypto";
import { getStellarConfig, type StellarConfig } from "@/config/stellar";
import { reviewSecret } from "@/config/review";
import { TransactionReviewService } from "@/core/transactions/review-service";
import { buildTransfer } from "@/core/transactions/builder";
import { analyzeSecurity } from "@/core/security/service";
import { issueReviewArtifact } from "@/core/security/review-artifact";
import { verifyReview } from "@/core/security/review-verifier";
import {
  createSorobanReader,
  type SorobanReader,
  assertTestnetConfig,
} from "@/core/stellar/soroban";
import { createStellarClient } from "@/core/stellar/client";
import { ApiError } from "@/core/api/errors";
import { intentSnapshotSchema } from "@/core/transactions/intent";
/** Request-scoped immutable metadata reuse, never a cross-review simulation cache. */
function reviewReader(reader: SorobanReader): SorobanReader {
  let network: Promise<unknown> | undefined;
  const entries = new Map<string, Promise<unknown>>();
  return {
    ...reader,
    getNetwork: () => (network ??= reader.getNetwork()),
    getLedgerEntries: (...keys) => {
      const id = keys.map((k) => k.toXdr("base64")).join(":");
      let value = entries.get(id);
      if (!value) {
        value = reader.getLedgerEntries(...keys);
        entries.set(id, value);
      }
      return value;
    },
  };
}
export function createTransactionReviewService(
  config: StellarConfig = getStellarConfig(),
  reader: SorobanReader = createSorobanReader(config),
  secret = reviewSecret(),
  clock = () => new Date(),
) {
  assertTestnetConfig(config);
  return {
    review(input: unknown) {
      const scoped = reviewReader(reader);
      return new TransactionReviewService({
        id: randomUUID,
        build: (request) => {
          if (request.wallet.account !== request.input.sourceAccount)
            throw new ApiError(
              "WALLET_SOURCE_MISMATCH",
              "The wallet account must match the independently declared source.",
            );
          return buildTransfer(
            request.input,
            config,
            scoped,
            clock(),
            intentSnapshotSchema.parse(request.intent),
          );
        },
        analyze: (request, xdr) =>
          analyzeSecurity(
            {
              xdr,
              network: "TESTNET",
              intent: request.intent,
              policy: request.policy,
              ...(request.mode === "BUILD_AND_REVIEW"
                ? { wallet: request.wallet }
                : { reviewedAccount: request.reviewedAccount }),
            },
            config,
            scoped,
            clock,
          ),
        issue: (id, analysis) =>
          issueReviewArtifact(id, analysis, secret, clock()),
      }).review(input);
    },
  };
}
export function validateTransactionReview(
  input: unknown,
  config = getStellarConfig(),
  reader = createSorobanReader(config),
  secret = reviewSecret(),
  clock = () => new Date(),
) {
  assertTestnetConfig(config);
  return verifyReview(
    input,
    secret,
    () => createStellarClient(config, reader).getLatestLedger(),
    clock,
  );
}
