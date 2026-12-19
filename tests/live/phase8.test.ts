import { describe, expect, it, vi } from "vitest";
import { randomBytes } from "node:crypto";
import { Networks } from "@stellar/stellar-sdk/base";
import { getStellarConfig } from "@/config/stellar";
import { createTransactionReviewService } from "@/server/review-service";
import { validateExecution } from "@/server/execution-service";
import { captureIntent } from "@/core/transactions/intent";
import { transferInputSchema } from "@/core/transactions/input";
import { getTransactionStatus } from "@/core/transactions/confirmation";
import { apiRequest } from "@/lib/api-client";
import { registrySchema } from "@/core/transactions/contracts";
vi.mock("server-only", () => ({}));
describe("Phase 8 real Testnet read-only pre-sign verification", () => {
  it.skipIf(!process.env.STELLAR_TEST_TRANSACTION_HASH)(
    "verifies an explicitly supplied confirmed native transfer without signing or broadcasting",
    async () => {
      const hash = process.env.STELLAR_TEST_TRANSACTION_HASH!;
      const status = await getTransactionStatus(hash);
      expect(status.status).toBe("CONFIRMED");
      expect(status.receipt?.hash).toBe(hash);
      expect(status.receipt?.declared?.amount).toBe(
        status.receipt?.observedTransfer?.amount,
      );
      expect(status.receipt?.observedTransfer).not.toBeNull();
      process.stdout.write(
        JSON.stringify({
          event: "phase8_live_confirmed_read",
          hash,
          ledger: status.ledger,
          closeTime: status.receipt?.ledgerCloseTime,
          feeCharged: status.receipt?.feeCharged,
          declaredAmount: status.receipt?.declared?.amount,
          observedAmount: status.receipt?.observedTransfer?.amount,
        }) + "\n",
      );
    },
    30000,
  );
  it.skipIf(!process.env.XORN_TEST_BASE_URL)(
    "accepts the actual asset HTTP envelope through the frontend client",
    async () => {
      const value = await apiRequest(
        `${process.env.XORN_TEST_BASE_URL}/api/stellar/assets`,
        registrySchema,
      );
      expect(value.assets[0]?.verification).toBe("VERIFIED");
    },
    30000,
  );
  it("obtains actual parsed NOT_FOUND without treating it as failure", async () => {
    const status = await getTransactionStatus("0".repeat(64));
    expect(status.status).toBe("NOT_FOUND");
    process.stdout.write(
      JSON.stringify({ event: "phase8_live_status", ...status }) + "\n",
    );
  }, 30000);
  const source = process.env.STELLAR_TEST_ACCOUNT,
    recipient = process.env.STELLAR_TEST_RECIPIENT;
  it.skipIf(!source || !recipient)(
    "reviews and verifies real source thresholds and sequence without opening a wallet or broadcasting",
    async () => {
      const config = getStellarConfig(),
        secret = randomBytes(32);
      const input = transferInputSchema.parse({
        network: "TESTNET",
        sourceAccount: source,
        recipient,
        assetId: "testnet-xlm-sac",
        amount: "0.0000002",
        maximumFee: "100000",
      });
      const intent = captureIntent(input);
      const review = await createTransactionReviewService(
        config,
        undefined,
        secret,
      ).review({
        mode: "BUILD_AND_REVIEW",
        input,
        intent,
        wallet: { account: source, passphrase: Networks.TESTNET },
      });
      if (!review.eligibility.eligibleForSigningReview)
        process.stdout.write(
          JSON.stringify({
            event: "phase8_live_blocked_presign",
            verdict: review.analysis.security.verdict,
            blockingReasons: review.eligibility.blockingReasons,
            findings: review.analysis.security.findings,
            simulationLedger: review.analysis.security.simulationLedger,
            latestLedger: review.analysis.security.latestLedger,
            ledgerCloseTime: review.analysis.security.ledgerCloseTime,
          }) + "\n",
        );
      expect(review.eligibility.eligibleForSigningReview).toBe(true);
      const result = await validateExecution(
        {
          artifact: review.artifact,
          xdr: review.preparedXdr,
          network: "TESTNET",
          intent,
        },
        false,
        { config, secret },
      );
      expect(result.validation.signer).toBe(source);
      process.stdout.write(
        JSON.stringify({ event: "phase8_live_presign", ...result.validation }) +
          "\n",
      );
    },
    60000,
  );
});
