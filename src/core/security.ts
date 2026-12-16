import type {
  AnalysisCoverage,
  AssetMovement,
  AuthorizationNode,
  DiagnosticEvent,
} from "./analysis";
import type {
  BaseUnitAmount,
  EvidenceReference,
  StellarNetwork,
} from "./shared";
import type { SimulationStatus } from "./simulation";

export type RiskSeverity = "INFO" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type SecurityVerdict =
  "NO_FLAGS" | "WARNING" | "HIGH_RISK" | "SIMULATION_FAILED" | "INCONCLUSIVE";

export interface RiskFinding {
  ruleId: string;
  severity: RiskSeverity;
  title: string;
  explanation: string;
  expectedBehavior: string;
  observedBehavior: string;
  evidence: readonly EvidenceReference[];
  recommendedAction: string;
}

export interface SecurityPolicy {
  id: string;
  version: string;
  network: StellarNetwork;
  enabledRuleIds: readonly string[];
  onIncompleteEvidence: "INCONCLUSIVE";
  maximumFee?: BaseUnitAmount;
}

/** NO_FLAGS means no flags within recorded coverage; it never guarantees safety. */
export interface SecurityReport {
  schemaVersion: "1.0";
  network: StellarNetwork;
  simulationStatus: SimulationStatus;
  verdict: SecurityVerdict;
  findings: readonly RiskFinding[];
  assetMovements: readonly AssetMovement[];
  authorizations: readonly AuthorizationNode[];
  diagnostics: readonly DiagnosticEvent[];
  coverage: readonly AnalysisCoverage[];
  simulationLedger: number | null;
  limitations: readonly string[];
}
