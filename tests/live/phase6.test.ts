import { describe, it, expect, vi } from "vitest";
import { getStellarConfig } from "@/config/stellar";
import { buildTransfer } from "@/core/transactions/builder";
import {
  captureIntent,
  intentSnapshotSchema,
} from "@/core/transactions/intent";
import { transferInputSchema } from "@/core/transactions/input";
import { securityIntentSchema } from "@/core/security/intent";
import { analyzeSecurity } from "@/core/security/service";
import { validateReviewBinding } from "@/core/security/integrity";
import { createReviewContext } from "@/core/security/engine";
vi.mock("server-only", () => ({}));
const source = process.env.STELLAR_TEST_ACCOUNT,
  recipient = process.env.STELLAR_TEST_RECIPIENT;
describe("Phase 6 real Testnet security scenarios (no signing/submission)", () => {
  it.skipIf(!source || !recipient)(
    "A/B/C/E: matching intent, excessive gross outflow, unexpected recipient and modified review binding",
    async () => {
      const config = getStellarConfig(),
        form = transferInputSchema.parse({
          network: "TESTNET",
          sourceAccount: source,
          recipient,
          assetId: "testnet-xlm-sac",
          amount: "0.0000002",
          maximumFee: "100000",
        });
      const independent = securityIntentSchema.parse(captureIntent(form));
      const built = await buildTransfer(
        form,
        config,
        undefined,
        new Date(),
        intentSnapshotSchema.parse(independent),
      );
      const cases = [
        { name: "A", intent: independent, verdict: "NO_FLAGS" },
        {
          name: "B",
          intent: securityIntentSchema.parse({
            ...independent,
            expectedAmount: "1",
            maximumOutflow: "1",
          }),
          verdict: "HIGH_RISK",
        },
        {
          name: "C",
          intent: securityIntentSchema.parse({
            ...independent,
            expectedRecipients: [source!],
          }),
          verdict: "HIGH_RISK",
        },
      ];
      for (const scenario of cases) {
        const r = await analyzeSecurity(
          {
            xdr: built.draft.unsignedXdr,
            network: "TESTNET",
            intent: scenario.intent,
          },
          config,
        );
        expect(r.intelligence.simulation.status).toBe("SUCCESS");
        if (r.security.verdict !== scenario.verdict)
          process.stdout.write(
            JSON.stringify({
              event: "live_security_unexpected_verdict",
              scenario: scenario.name,
              verdict: r.security.verdict,
              findings: r.security.findings,
              simulationLedger: r.security.simulationLedger,
              latestLedger: r.security.latestLedger,
              ledgerCloseTime: r.security.ledgerCloseTime,
            }) + "\n",
          );
        expect(r.security.verdict).toBe(scenario.verdict);
        expect(r.security.eligibility.eligibleForSigningReview).toBe(
          scenario.name === "A",
        );
        if (scenario.name === "A") {
          const context = createReviewContext({
            originalXdr: built.draft.unsignedXdr,
            intelligence: r.intelligence,
            intent: scenario.intent,
            latestLedger: r.security.latestLedger,
            ledgerCloseTime: r.security.ledgerCloseTime,
            rpcVerified: r.security.rpcVerified,
          });
          expect(validateReviewBinding(r.security, context)).toBe(true);
          const modified = await buildTransfer(
            { ...form, amount: "0.0000003" },
            config,
          );
          context.decoded.hash = modified.draft.hash;
          expect(validateReviewBinding(r.security, context)).toBe(false);
        }
        process.stdout.write(
          "Live Phase 6 " +
            JSON.stringify({
              scenario: scenario.name,
              ledger: r.security.simulationLedger,
              latestLedger: r.security.latestLedger,
              verdict: r.security.verdict,
              eligible: r.security.eligibility.eligibleForSigningReview,
              original: r.security.originalTransactionHash,
              prepared: r.security.preparedTransactionHash,
              findings: r.security.findings.map((f) => ({
                rule: f.ruleId,
                outcome: f.outcome,
              })),
            }) +
            "\n",
        );
      }
    },
    120000,
  );
  it.skipIf(!source || !recipient)(
    "D: preserves a real failed simulation and blocks eligibility",
    async () => {
      const config = getStellarConfig(),
        form = transferInputSchema.parse({
          network: "TESTNET",
          sourceAccount: source,
          recipient,
          assetId: "testnet-xlm-sac",
          amount: "922337203685.4775807",
          maximumFee: "100000",
        }),
        intent = securityIntentSchema.parse(captureIntent(form)),
        built = await buildTransfer(
          form,
          config,
          undefined,
          new Date(),
          intentSnapshotSchema.parse(intent),
        ),
        r = await analyzeSecurity(
          { xdr: built.draft.unsignedXdr, network: "TESTNET", intent },
          config,
        );
      expect(r.intelligence.simulation.status).toBe("FAILED");
      expect(r.security.verdict).toBe("SIMULATION_FAILED");
      expect(r.security.eligibility.eligibleForSigningReview).toBe(false);
      process.stdout.write(
        "Live Phase 6 " +
          JSON.stringify({
            scenario: "D",
            ledger: r.security.simulationLedger,
            verdict: r.security.verdict,
            error: r.intelligence.simulation.error,
          }) +
          "\n",
      );
    },
    120000,
  );
});
