import { describe, it, expect, vi } from "vitest";
import { mkdirSync, writeFileSync } from "node:fs";
import { XornClient } from "@xorn/sdk";
import { getStellarConfig } from "@/config/stellar";
import { getDemoConfig } from "@/config/playground";
import { buildTransfer } from "@/core/transactions/builder";
import { transferInputSchema } from "@/core/transactions/input";
import { captureIntent } from "@/core/transactions/intent";
import { securityIntentSchema } from "@/core/security/intent";
vi.mock("server-only", () => ({}));
describe("Phase 10 actual compiled SDK over HTTP to real Testnet (no signing/submission)", () => {
  it.skipIf(
    process.env.XORN_SDK_LIVE !== "1" || !process.env.XORN_TEST_BASE_URL,
  )(
    "health/capabilities/decode/simulate and matching/amount/recipient analysis",
    async () => {
      const demo = getDemoConfig();
      expect(
        demo?.alternate,
        "Configure the three controlled public Testnet accounts",
      ).toBeTruthy();
      const client = new XornClient({
        baseUrl: process.env.XORN_TEST_BASE_URL!,
        network: "TESTNET",
        timeoutMs: 120000,
      });
      const health = await client.health(),
        capabilities = await client.getCapabilities();
      expect(health.readiness.rpcVerified).toBe(true);
      expect(capabilities.rules).toHaveLength(16);
      expect(capabilities.boundary.executionEnabled).toBe(false);
      const form = transferInputSchema.parse({
        network: "TESTNET",
        sourceAccount: demo!.source,
        recipient: demo!.recipient,
        assetId: "testnet-xlm-sac",
        amount: "10",
        maximumFee: "1000000",
      });
      const intent = securityIntentSchema.parse(captureIntent(form));
      const normal = await buildTransfer(form, getStellarConfig());
      const decoded = await client.decode({ xdr: normal.draft.unsignedXdr });
      expect(decoded.transaction.hash).toBe(normal.draft.hash);
      expect(decoded.transaction.signatures.present).toBe(false);
      const simulated = await client.simulate({
        xdr: normal.draft.unsignedXdr,
      });
      expect(simulated.simulation.status).toBe("SUCCESS");
      const summaries = [];
      for (const scenario of [
        { id: "matching", form, verdict: "NO_FLAGS", rule: null },
        {
          id: "excessive",
          form: { ...form, amount: "100" },
          verdict: "HIGH_RISK",
          rule: "XORN-001",
        },
        {
          id: "recipient",
          form: { ...form, recipient: demo!.alternate! },
          verdict: "HIGH_RISK",
          rule: "XORN-002",
        },
      ]) {
        const built =
          scenario.id === "matching"
            ? normal
            : await buildTransfer(scenario.form, getStellarConfig());
        const result = await client.analyze({
          xdr: built.draft.unsignedXdr,
          intent,
        });
        const summary = {
          scenario: scenario.id,
          verdict: result.report.verdict,
          ledger: result.report.simulationLedger,
          timestamp: result.report.simulationTimestamp,
          hash: result.report.originalTransactionHash,
          preparedHash: result.report.preparedTransactionHash,
          rules: result.report.findings.map((f) => ({
            id: f.ruleId,
            outcome: f.outcome,
          })),
          simulation: result.simulation.status,
        };
        summaries.push(summary);
        process.stdout.write(
          JSON.stringify({ event: "sdk_live_analysis", ...summary }) + "\n",
        );
        expect(result.report.verdict).toBe(scenario.verdict);
        if (scenario.rule)
          expect(
            result.report.rules.find((r) => r.ruleId === scenario.rule)
              ?.outcome,
          ).toBe("FAIL");
        expect(result.report.intent).toEqual(intent);
        expect(result.boundary.artifact).toBeNull();
        expect(result.report).not.toHaveProperty("eligibility");
      }
      mkdirSync(".impeccable/review/phase-10", { recursive: true });
      writeFileSync(
        ".impeccable/review/phase-10/sdk-live.json",
        JSON.stringify(
          {
            mode: "LIVE_TESTNET",
            health,
            capabilities,
            request: { xdr: normal.draft.unsignedXdr, intent },
            summaries,
          },
          null,
          2,
        ),
      );
    },
    180000,
  );
});
