import type {
  IntelligenceResponse,
  TransactionIntelligenceReport,
} from "@/core/analysis";
import type { SimulationResult } from "@/core/simulation";
// Explicit plain synthetic UI transport fixture; not blockchain evidence or decoder tests.
export function intelligenceTransport(
  simulation: SimulationResult,
): IntelligenceResponse {
  const areas = [
    "DECODING",
    "ASSET_IDENTITY",
    "ASSET_MOVEMENTS",
    "LEDGER_STATE",
    "AUTHORIZATIONS",
    "DIAGNOSTICS",
    "FEES",
    "FRESHNESS",
    "PREPARED_BINDING",
  ] as const;
  const report: TransactionIntelligenceReport = {
    schemaVersion: "1.0",
    id: "synthetic-ui-report",
    network: "TESTNET",
    simulationId: simulation.simulationId,
    simulationStatus: simulation.status,
    transactionHash: simulation.originalHash,
    preparedTransactionHash: simulation.prepared?.hash ?? null,
    ledger: simulation.ledger,
    simulationTimestamp: simulation.timestamp,
    generatedAt: simulation.timestamp,
    validUntil: simulation.validUntil,
    reviewedAccount: simulation.transaction?.sourceAccount ?? null,
    reviewedAccountSource: simulation.transaction
      ? "TRANSACTION_SOURCE"
      : "UNAVAILABLE",
    transactionSource: simulation.transaction?.sourceAccount ?? null,
    operationSource: simulation.transaction?.sourceAccount ?? null,
    authorizationMode: simulation.authorizationMode,
    analyzedPayload: simulation.ledger
      ? "ORIGINAL_SIMULATION"
      : "NOT_SIMULATED",
    assets: [],
    movements: [],
    aggregates: [],
    balanceDifferences: [],
    authorizations: [],
    permissionActions: [],
    authorizationSummary: {
      entryCount: simulation.evidence.authorizations?.length ?? null,
      identities: [],
      contracts: [],
      recognizedActions: [],
      roots: 0,
      nestedNodes: 0,
      unsupportedCount: 0,
      completeness: "UNAVAILABLE",
      limitations: ["Synthetic transport fixture."],
    },
    diagnostics: [],
    evidence: [],
    coverage: areas.map((area) => ({
      area,
      status: "PARTIAL",
      explanation: "Synthetic incomplete evidence for interface verification.",
      limitations: [],
      evidence: [],
    })),
    fees: simulation.fees,
    inconsistencies: [],
    limitations: ["Synthetic transport fixture; no chain execution occurred."],
    allowanceAnalysis: "UNSUPPORTED",
    intentComparison: "NOT_RUN",
    policyEvaluation: "NOT_RUN",
  };
  return { simulation, report };
}
