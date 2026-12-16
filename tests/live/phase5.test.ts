import { describe, it, expect, vi } from "vitest";
import { getStellarConfig } from "@/config/stellar";
import { buildTransfer } from "@/core/transactions/builder";
import { NATIVE_ASSET_ID } from "@/core/transactions/input";
import { createSorobanReader } from "@/core/stellar/soroban";
import { analyzeTransaction } from "@/core/analysis/service";
vi.mock("server-only", () => ({}));
const source = process.env.STELLAR_TEST_ACCOUNT,
  recipient = process.env.STELLAR_TEST_RECIPIENT;
if (!source || !recipient)
  console.log(
    "Phase 5 live intelligence pending: configure public funded source and controlled recipient. No funding/signing/submission.",
  );
describe("opt-in real Phase 5 Testnet intelligence", () => {
  it.skipIf(!source || !recipient)(
    "corroborates a genuine transfer and decodes recorded source authorization",
    async () => {
      const config = getStellarConfig(),
        reader = createSorobanReader(config),
        spy = vi.spyOn(reader, "simulateTransaction");
      const built = await buildTransfer(
        {
          network: "TESTNET",
          sourceAccount: source!,
          recipient: recipient!,
          assetId: NATIVE_ASSET_ID,
          amount: "0.0000001",
        },
        config,
        reader,
      );
      const { simulation, report } = await analyzeTransaction(
        { xdr: built.draft.unsignedXdr, network: "TESTNET" },
        config,
        reader,
      );
      expect(spy).toHaveBeenCalledOnce();
      expect(simulation.status).toBe("SUCCESS");
      expect(report.movements).toHaveLength(1);
      expect(report.movements[0]).toMatchObject({
        from: source,
        to: recipient,
        amount: "1",
        confidence: "CORROBORATED",
      });
      expect(report.aggregates[0]?.predictedOutflow).toBe("1");
      expect(report.authorizations[0]).toMatchObject({
        authorizer: source,
        identitySource: "OPERATION_SOURCE",
      });
      expect(report.permissionActions[0]?.action).toBe("transfer");
      expect(
        report.coverage.find((c) => c.area === "ASSET_MOVEMENTS")?.status,
      ).toBe("SUPPORTED");
      expect(
        report.evidence.every(
          (e) => e.sourceSimulationId === simulation.simulationId,
        ),
      ).toBe(true);
      process.stdout.write(
        "Live Phase 5 success " +
          JSON.stringify({
            ledger: report.ledger,
            simulationId: report.simulationId,
            original: report.transactionHash,
            prepared: report.preparedTransactionHash,
            movements: report.movements.map((m) => ({
              amount: m.amount,
              confidence: m.confidence,
            })),
            outflow: report.aggregates[0]?.predictedOutflow,
            authorization: report.authorizations[0]?.credentialType,
            mode: report.authorizationMode,
            coverage: report.coverage.map((c) => ({
              area: c.area,
              status: c.status,
            })),
          }) +
          "\n",
      );
    },
    120000,
  );
  it.skipIf(!source || !recipient)(
    "preserves an actual failed transfer diagnostic without guessing contract numbers",
    async () => {
      const config = getStellarConfig(),
        built = await buildTransfer(
          {
            network: "TESTNET",
            sourceAccount: source!,
            recipient: recipient!,
            assetId: NATIVE_ASSET_ID,
            amount: "922337203685.4775807",
          },
          config,
        );
      const { simulation, report } = await analyzeTransaction(
        { xdr: built.draft.unsignedXdr, network: "TESTNET" },
        config,
      );
      expect(simulation.status).toBe("FAILED");
      expect(report.movements).toEqual([]);
      expect(report.diagnostics[0]).toMatchObject({
        category: "CONTRACT_EXECUTION_FAILURE",
        confidence: "UNVERIFIED",
      });
      expect(report.aggregates).toEqual([]);
      process.stdout.write(
        "Live Phase 5 expected failure " +
          JSON.stringify({
            ledger: report.ledger,
            status: simulation.status,
            diagnostic: report.diagnostics[0],
          }) +
          "\n",
      );
    },
    120000,
  );
});
