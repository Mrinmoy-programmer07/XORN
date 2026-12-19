// @vitest-environment node
import { describe, it, expect, vi } from "vitest";
import { mkdirSync, writeFileSync } from "node:fs";
import { phase6Fixture } from "../fixtures/phase6";
import { evaluateSecurity } from "@/core/security/engine";
import {
  analyzeResponseSchema,
  analysisBoundary,
  publicSecurityReportSchema,
} from "@xorn/sdk";
import { XornClient } from "@xorn/sdk";
import { developerCapabilities } from "@/server/developer-service";
import { decodeTransaction } from "@/core/stellar/decoder";
import {
  Account,
  Asset,
  Networks,
  Operation,
  TransactionBuilder,
} from "@stellar/stellar-sdk";
import { emptySimulation } from "@/core/simulation";
import { buildIntelligenceReport } from "@/core/analysis/intelligence";
vi.mock("server-only", () => ({}));
function expose(
  analysis: ReturnType<typeof evaluateSecurity>,
  f: Pick<Awaited<ReturnType<typeof phase6Fixture>>, "simulation" | "report">,
) {
  const { id, eligibility, walletContext, ...rest } = analysis;
  void eligibility;
  void walletContext;
  return {
    boundary: analysisBoundary,
    report: publicSecurityReportSchema.parse({
      ...rest,
      engineReportFingerprint: id,
      boundary: analysisBoundary,
    }),
    simulation: f.simulation,
    intelligence: f.report,
  };
}
describe("Phase 10 canonical engine to public SDK contract (offline synthetic evidence)", () => {
  it("preserves real rule outcomes and strips internal execution metadata", async () => {
    const f = await phase6Fixture();
    const classic = new TransactionBuilder(
      new Account(f.intent.sourceAccount, "100"),
      { fee: "100", networkPassphrase: Networks.TESTNET },
    )
      .addOperation(
        Operation.payment({
          destination: f.intent.expectedRecipients[0]!,
          asset: Asset.native(),
          amount: "0.0000001",
        }),
      )
      .setTimeout(60)
      .build()
      .toXDR();
    const missing = emptySimulation("UNSUPPORTED", f.input.now);
    const unsupportedReport = buildIntelligenceReport(
      classic,
      missing,
      undefined,
      f.input.now,
    );
    const cases = [
      { name: "matching", input: f.input },
      {
        name: "unsupported",
        input: {
          ...f.input,
          originalXdr: classic,
          intelligence: { simulation: missing, report: unsupportedReport },
        },
      },
      {
        name: "high-risk",
        input: {
          ...f.input,
          intent: { ...f.intent, expectedAmount: "1", maximumOutflow: "1" },
        },
      },
      {
        name: "inconclusive",
        input: { ...f.input, rpcVerified: false, latestLedger: null },
      },
    ];
    const fixtures: Record<string, unknown> = {
      capabilities: developerCapabilities(),
      decoded: {
        boundary: analysisBoundary,
        transaction: decodeTransaction(f.built.draft.unsignedXdr, "TESTNET"),
      },
    };
    for (const item of cases) {
      const report = evaluateSecurity(item.input),
        value = expose(report, {
          simulation: item.input.intelligence.simulation,
          report: item.input.intelligence.report,
        });
      expect(analyzeResponseSchema.safeParse(value).success).toBe(true);
      expect(value.report).not.toHaveProperty("eligibility");
      expect(value.report).not.toHaveProperty("walletContext");
      if (item.name === "unsupported") {
        expect(value.simulation.status).toBe("UNSUPPORTED");
        expect(value.simulation.originalHash).toBeNull();
        expect(value.simulation.prepared).toBeNull();
        expect(value.report.verdict).toBe("SIMULATION_FAILED");
      }
      const request = {
        network: "TESTNET" as const,
        xdr: item.input.originalXdr,
        intent: report.intent!,
      };
      const client = new XornClient({
        baseUrl: "http://localhost:3000",
        fetch: vi.fn().mockResolvedValue(
          Response.json({
            apiVersion: "1",
            schemaVersion: "1.0",
            requestId: crypto.randomUUID(),
            success: true,
            data: value,
          }),
        ),
      });
      expect((await client.analyze(request)).report.verdict).toBe(
        report.verdict,
      );
      fixtures[item.name] = {
        label:
          "TEST_FIXTURE: synthetic SDK-built evidence; never a live observation",
        request,
        response: value,
      };
    }
    if (process.env.XORN_REFRESH_SDK_FIXTURES === "1") {
      mkdirSync("packages/sdk/tests/fixtures", { recursive: true });
      writeFileSync(
        "packages/sdk/tests/fixtures/analysis.json",
        JSON.stringify(fixtures, null, 2) + "\n",
      );
    }
  });
});
