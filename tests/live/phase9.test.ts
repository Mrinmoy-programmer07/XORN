import { describe, it, expect, vi } from "vitest";
import { getStellarConfig } from "@/config/stellar";
import { getDemoConfig } from "@/config/playground";
import { createPlaygroundService } from "@/core/playground/service";
import { scenarios } from "@/core/playground/registry";
import { playgroundResultSchema } from "@/core/playground/transport";
import { apiRequest } from "@/lib/api-client";
vi.mock("server-only", () => ({}));
const enabled = process.env.XORN_PLAYGROUND_LIVE === "1";
describe("Phase 9 real Testnet unsigned simulation (no signing/submission)", () => {
  it.skipIf(!enabled || !process.env.XORN_TEST_BASE_URL)(
    "accepts actual HTTP evidence through the frontend runtime schema",
    async () => {
      const result = await apiRequest(
        `${process.env.XORN_TEST_BASE_URL}/api/playground/run`,
        playgroundResultSchema,
        { body: { scenarioId: "excessive-transfer" }, timeoutMs: 120000 },
      );
      expect(result.comparison.match).toBe(true);
      expect(result.analysis.security.verdict).toBe("HIGH_RISK");
      expect(result.execution.artifact).toBeNull();
      expect(result.provenance.mode).toBe("LIVE_TESTNET");
    },
    180000,
  );
  it.skipIf(!enabled).each(scenarios)(
    "$id",
    async (scenario) => {
      const demo = getDemoConfig();
      expect(
        demo,
        "Configure public demo accounts and native SAC",
      ).not.toBeNull();
      const result = await createPlaygroundService(
        getStellarConfig(),
        demo,
      ).run({ scenarioId: scenario.id });
      process.stdout.write(
        JSON.stringify({
          event: "playground_live_result",
          scenario: scenario.id,
          provenance: result.provenance,
          simulation: result.analysis.intelligence.simulation.status,
          comparison: result.comparison,
          hash: result.decoded.hash,
          preparedHash: result.analysis.security.preparedTransactionHash,
          tampering: result.tampering
            ? {
                baselineValid: result.tampering.baselineValid,
                modifiedValid: result.tampering.modifiedValid,
                modifiedHash: result.tampering.modifiedHash,
              }
            : null,
          blocking: result.analysis.security.blockingReasons,
        }) + "\n",
      );
      expect(result.execution.enabled).toBe(false);
      expect(result.execution.artifact).toBeNull();
      expect(result.provenance.mode).toBe("LIVE_TESTNET");
      expect(result.provenance.rpcVerified).toBe(true);
      expect(result.decoded.signatures.present).toBe(false);
      expect(result.comparison.match).toBe(true);
    },
    180000,
  );
});
