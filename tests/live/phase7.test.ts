import { describe, it, expect, vi } from "vitest";
import { randomBytes } from "node:crypto";
import { Networks, TransactionBuilder, xdr } from "@stellar/stellar-sdk/base";
import { getStellarConfig } from "@/config/stellar";
import {
  createTransactionReviewService,
  validateTransactionReview,
} from "@/server/review-service";
import { captureIntent } from "@/core/transactions/intent";
import { transferInputSchema } from "@/core/transactions/input";
import { securityIntentSchema } from "@/core/security/intent";
vi.mock("server-only", () => ({}));
const source = process.env.STELLAR_TEST_ACCOUNT,
  recipient = process.env.STELLAR_TEST_RECIPIENT;
describe("Phase 7 genuine Testnet review (no signing/submission)", () => {
  it.skipIf(!source || !recipient)(
    "reviews, authenticates, validates and rejects changed prepared bytes/intent and expiry",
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
      const intent = securityIntentSchema.parse(captureIntent(input));
      const service = createTransactionReviewService(config, undefined, secret);
      const result = await service.review({
        mode: "BUILD_AND_REVIEW",
        input,
        intent,
        wallet: { account: source, passphrase: Networks.TESTNET },
      });
      expect(result.analysis.intelligence.simulation.status).toBe("SUCCESS");
      expect(result.analysis.security.verdict).toBe("NO_FLAGS");
      expect(result.eligibility.eligibleForSigningReview).toBe(true);
      expect(result.artifact).toBeTruthy();
      const validation = {
        artifact: result.artifact,
        xdr: result.preparedXdr,
        network: "TESTNET",
        intent,
      };
      const [encoded, tag] = result.artifact!.split(".") as [string, string];
      for (const artifact of [
        `${encoded}.${tag[0] === "A" ? "B" : "A"}${tag.slice(1)}`,
        `${encoded.slice(0, -1)}${encoded.endsWith("A") ? "B" : "A"}.${tag}`,
      ]) {
        await expect(
          validateTransactionReview(
            { ...validation, artifact },
            config,
            undefined,
            secret,
          ),
        ).rejects.toMatchObject({ code: "INVALID_REVIEW_ARTIFACT" });
      }
      expect(
        (await validateTransactionReview(validation, config, undefined, secret))
          .valid,
      ).toBe(true);
      const wire = TransactionBuilder.fromXdr(
        result.preparedXdr!,
        Networks.TESTNET,
      )
        .toEnvelope()
        .toXdrObject();
      if (wire.type !== 2) throw new Error("Expected v1 envelope");
      wire.v1.tx.fee += 1;
      await expect(
        validateTransactionReview(
          {
            ...validation,
            xdr: xdr.TransactionEnvelope.fromXdrObject(wire).toXdr("base64"),
          },
          config,
          undefined,
          secret,
        ),
      ).rejects.toMatchObject({ code: "REVIEW_BINDING_MISMATCH" });
      await expect(
        validateTransactionReview(
          { ...validation, intent: { ...intent, maximumFee: "100001" } },
          config,
          undefined,
          secret,
        ),
      ).rejects.toMatchObject({ code: "REVIEW_BINDING_MISMATCH" });
      // Genuine live artifact/evidence; only the expiry boundary uses an injected clock.
      await expect(
        validateTransactionReview(
          validation,
          config,
          undefined,
          secret,
          () => new Date(Date.parse(result.expiresAt!) + 1),
        ),
      ).rejects.toMatchObject({ code: "REVIEW_EXPIRED" });
      const highRisk = await service.review({
        mode: "BUILD_AND_REVIEW",
        input,
        intent,
        policy: { maximumTransfer: "1" },
        wallet: { account: source, passphrase: Networks.TESTNET },
      });
      expect(highRisk.analysis.security.verdict).toBe("HIGH_RISK");
      expect(highRisk.artifact).toBeNull();
      const inspector = await service.review({
        mode: "INSPECT_XDR",
        xdr: result.originalXdr,
        network: "TESTNET",
        intent,
      });
      expect(inspector.analysis.security.verdict).toBe("NO_FLAGS");
      expect(inspector.artifact).toBeNull();
      expect(inspector.eligibility.eligibleForSigningReview).toBe(false);
      process.stdout.write(
        JSON.stringify({
          event: "phase7_live_verified",
          modifiedPayloadAndTagRejected: true,
          timestamp: new Date().toISOString(),
          simulationLedger: result.analysis.security.simulationLedger,
          validationLedger: (
            await validateTransactionReview(
              validation,
              config,
              undefined,
              secret,
            )
          ).latestLedger,
          originalHash: result.analysis.security.originalTransactionHash,
          preparedHash: result.analysis.security.preparedTransactionHash,
          verdict: result.analysis.security.verdict,
          highRiskVerdict: highRisk.analysis.security.verdict,
          inspectorArtifact: false,
          modifiedPreparedRejected: true,
          alteredIntentRejected: true,
          injectedClockExpiryRejected: true,
        }) + "\n",
      );
    },
    60000,
  );
});
