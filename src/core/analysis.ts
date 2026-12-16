import type { AssetIdentity } from "./transaction";
import type { BaseUnitAmount, EvidenceReference } from "./shared";

export interface AssetMovement {
  id: string;
  asset: AssetIdentity;
  from: string;
  to: string;
  amount: BaseUnitAmount;
  basis: "DECLARED_OPERATION" | "PREDICTED_EXECUTION";
  evidence: readonly EvidenceReference[];
}

/** Authorization request/grant evidence is not a complete execution trace. */
export interface AuthorizationNode {
  id: string;
  authorization: "REQUESTED" | "GRANTED";
  authorizer?: string;
  contractId: string;
  action: string;
  arguments: readonly unknown[];
  children: readonly AuthorizationNode[];
  evidence: readonly EvidenceReference[];
}

export interface DiagnosticEvent {
  id: string;
  level: "INFO" | "WARNING" | "ERROR";
  message: string;
  origin: "RPC" | "CONTRACT_EVENT" | "ANALYZER";
  /** Contract events remain untrusted claims, even after normalization. */
  trust: "UNTRUSTED" | "VALIDATED_STRUCTURE";
  evidence: readonly EvidenceReference[];
}

export type AnalysisArea =
  | "DECODING"
  | "SIMULATION"
  | "ASSET_MOVEMENTS"
  | "AUTHORIZATIONS"
  | "INTENT"
  | "POLICY";
export interface AnalysisCoverage {
  area: AnalysisArea;
  status: "COMPLETE" | "PARTIAL" | "UNSUPPORTED" | "NOT_RUN";
  limitations: readonly string[];
  evidence: readonly EvidenceReference[];
}
