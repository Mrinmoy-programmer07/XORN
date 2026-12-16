import {
  intelligenceReportSchema,
  type AnalysisAsset,
  type TransactionIntelligenceReport,
} from "@/core/analysis";
import {
  simulationResultSchema,
  type SimulationResult,
} from "@/core/simulation";
import { decodeTransaction } from "@/core/stellar/decoder";
import { validateSimulationTransaction } from "@/core/simulation/validation";
import {
  nativeContractId,
  publicAccountSchema,
} from "@/core/transactions/input";
import { BlockchainError } from "@/core/stellar/errors";
import { evidenceIndex } from "./evidence";
import { analyzeTokenEvents } from "./token-events";
import { analyzeLedgerChanges } from "./ledger-changes";
import { corroborateMovements } from "./asset-movement";
import { aggregateMovements } from "./asset-aggregation";
import { analyzeAuthorizations } from "./authorization";
import { decodePermissionActions } from "./permissions";
import { analyzeDiagnostics } from "./diagnostics";
import { analyzeCoverage } from "./coverage";
import { verifyPreparedBinding } from "./binding";
export function buildIntelligenceReport(
  originalXdr: string,
  input: SimulationResult,
  reviewed?: string,
  now = new Date(),
): TransactionIntelligenceReport {
  const sim = simulationResultSchema.parse(input),
    decoded = decodeTransaction(originalXdr, "TESTNET");
  if (sim.originalHash && sim.originalHash !== decoded.hash)
    throw new BlockchainError(
      "INVALID_REQUEST",
      "Simulation belongs to a different transaction.",
    );
  if (["SUCCESS", "FAILED", "RESTORE_REQUIRED"].includes(sim.status)) {
    const actual = validateSimulationTransaction(
      originalXdr,
      "TESTNET",
      Date.parse(sim.timestamp),
    );
    if (
      actual.decoded.hash !== sim.originalHash ||
      sim.transaction?.sourceAccount !== actual.transaction.source ||
      sim.transaction.recipient !== actual.recipient ||
      sim.transaction.amount !== actual.amount ||
      sim.transaction.contractId !== nativeContractId()
    )
      throw new BlockchainError(
        "INVALID_REQUEST",
        "Simulated invocation summary does not match the original XDR.",
      );
  }
  const reviewedAccount = reviewed
    ? publicAccountSchema.parse(reviewed)
    : decoded.sourceAccount;
  const index = evidenceIndex(sim, decoded.hash),
    operationSource =
      decoded.operations[0]?.sourceAccount ?? decoded.sourceAccount;
  const opRef = index.add(
    "TRANSACTION_OPERATION",
    "operation:0",
    "transaction.operations[0]",
    "Original transaction operation, not independent user intent.",
    "LOCAL_STRUCTURE",
  );
  const assets: AnalysisAsset[] = [];
  const verified = sim.verifiedAsset;
  if (
    verified &&
    index.metadata &&
    verified.verification === "VERIFIED" &&
    verified.support === "SUPPORTED" &&
    verified.contractId === nativeContractId() &&
    verified.rawMetadata?.decimal === 7 &&
    verified.ledger
  ) {
    assets.push({
      contractId: verified.contractId,
      identity: { kind: "NATIVE" },
      symbol: verified.symbol,
      issuer: null,
      decimals: verified.decimals,
      eventFormat: "SAC",
      assetString: "native",
      evidenceId: index.metadata,
    });
  }
  const event = analyzeTokenEvents(sim, assets, reviewedAccount, index.events),
    state = analyzeLedgerChanges(sim, assets, index.state);
  const corroborated = corroborateMovements(
    event.movements,
    state.differences,
    state.available && state.unsupported === 0,
  );
  const fresh = !!sim.validUntil && Date.parse(sim.validUntil) > now.getTime();
  const complete = corroborated.complete && event.unsupported === 0 && fresh;
  const authorization = analyzeAuthorizations(sim, operationSource, index.auth);
  const permissions = decodePermissionActions(authorization.nodes, assets);
  authorization.summary.recognizedActions = [
    ...new Set(permissions.map((p) => p.action)),
  ];
  const preparedBinding = verifyPreparedBinding(originalXdr, sim);
  const coverage = analyzeCoverage({
    sim,
    decoded: true,
    decodingPartial:
      decoded.coverage.unsupportedOperations > 0 ||
      decoded.coverage.unsupportedValues > 0,
    assets: assets.length > 0,
    movementsComplete: complete,
    movementsAvailable: event.available,
    stateAvailable: state.available,
    stateUnsupported: state.unsupported,
    authorizationStatus: authorization.summary.completeness,
    diagnosticsAvailable: sim.evidence.diagnostics !== null,
    preparedBinding,
    now,
    movementLimitations: event.limitations,
    stateLimitations: state.limitations,
  });
  for (const row of coverage) {
    row.evidence =
      row.area === "DECODING"
        ? [opRef]
        : row.area === "ASSET_IDENTITY"
          ? assets.map((a) => a.evidenceId)
          : row.area === "ASSET_MOVEMENTS"
            ? index.events
            : row.area === "LEDGER_STATE"
              ? index.state
              : row.area === "AUTHORIZATIONS"
                ? index.auth
                : row.area === "DIAGNOSTICS"
                  ? [...index.events, ...(index.error ? [index.error] : [])]
                  : row.area === "FRESHNESS" || row.area === "PREPARED_BINDING"
                    ? [opRef]
                    : row.area === "FEES" && index.fees
                      ? [index.fees]
                      : [];
  }
  return intelligenceReportSchema.parse({
    schemaVersion: "1.0",
    id: `${sim.simulationId ?? decoded.hash}:${reviewedAccount}:v1`,
    network: "TESTNET",
    simulationId: sim.simulationId,
    simulationStatus: sim.status,
    transactionHash: decoded.hash,
    preparedTransactionHash: sim.prepared?.hash ?? null,
    ledger: sim.ledger,
    simulationTimestamp: sim.timestamp,
    generatedAt: now.toISOString(),
    validUntil: sim.validUntil,
    reviewedAccount,
    reviewedAccountSource: reviewed ? "EXPLICIT" : "TRANSACTION_SOURCE",
    transactionSource: decoded.sourceAccount,
    operationSource,
    authorizationMode: sim.authorizationMode,
    analyzedPayload:
      sim.ledger !== null && sim.originalHash
        ? "ORIGINAL_SIMULATION"
        : "NOT_SIMULATED",
    assets,
    movements: corroborated.movements,
    aggregates: aggregateMovements(
      corroborated.movements,
      reviewedAccount,
      complete,
    ),
    balanceDifferences: state.differences,
    authorizations: authorization.entries,
    permissionActions: permissions,
    authorizationSummary: authorization.summary,
    diagnostics: analyzeDiagnostics(sim, index.events, index.error),
    evidence: index.records,
    coverage,
    fees: sim.fees,
    inconsistencies: corroborated.inconsistencies,
    limitations: [
      "Evidence-based intelligence only: independent intent comparison and security policy evaluation have not run.",
      "Coverage is limited to verified native SAC transfers and native G-account balance pairs; fees are separate estimates.",
      "No supported movements is not proof of zero effects. Incomplete totals remain unknown.",
      "Recorded authorization scopes are not granted permissions, verified signatures or complete internal execution traces.",
      "The original payload was simulated; a prepared transaction has not been independently simulated or security-reviewed.",
      "Allowance state, mint/burn/clawback, contract storage balances and classic trustline analysis are unsupported.",
      "Legacy SAC event layouts and muxed event-data maps are unsupported in this G-account-only pipeline.",
      "Evidence expires with the simulation. Wallet/account/network/intent/XDR changes invalidate the client report.",
      ...(sim.status !== "SUCCESS"
        ? [
            "Failed or restoration-dependent events are diagnostic evidence, not successful balance effects.",
          ]
        : []),
      ...(!fresh
        ? ["This report is stale or has no valid evidence freshness window."]
        : []),
    ],
    allowanceAnalysis: "UNSUPPORTED",
    intentComparison: "NOT_RUN",
    policyEvaluation: "NOT_RUN",
  });
}
