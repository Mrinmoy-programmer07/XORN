import type { DecodedTransaction } from "@/core/transaction";
import type { IntelligenceResponse, AuthorizationNode } from "@/core/analysis";
import type { SecurityIntent } from "./intent";
import type { SecurityPolicy } from "./policy";
export type RuleOutcome = "PASS" | "FAIL" | "INCONCLUSIVE" | "NOT_APPLICABLE";
export type RiskSeverity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFO";
export interface ReviewContext extends IntelligenceResponse {
  decoded: DecodedTransaction;
  originalXdr: string;
  intent: SecurityIntent | null;
  policy: SecurityPolicy;
  now: number;
  latestLedger: number | null;
  ledgerCloseTime: string | null;
  rpcVerified: boolean;
  wallet?: { account: string; passphrase: string };
  integrity: boolean;
  supported: boolean;
}
export interface RuleDecision {
  outcome: RuleOutcome;
  expected: string;
  observed: string;
  evidence: string[];
  reason: string;
}
export interface SecurityRule {
  id: string;
  version: "1.0";
  name: string;
  description: string;
  category: string;
  requiredEvidence: readonly string[];
  defaultSeverity: RiskSeverity;
  applicable: (c: ReviewContext) => boolean;
  evaluate: (c: ReviewContext) => RuleDecision;
}
export const decision = (
  outcome: RuleOutcome,
  expected: string,
  observed: string,
  reason: string,
  evidence: string[] = [],
): RuleDecision => ({ outcome, expected, observed, reason, evidence });
export const flattenScopes = (
  nodes: readonly AuthorizationNode[],
): AuthorizationNode[] =>
  nodes.flatMap((n) => [n, ...flattenScopes(n.children)]);
export function refs(c: ReviewContext, ...types: string[]) {
  return c.report.evidence
    .filter((e) => types.includes(e.type))
    .map((e) => e.id);
}
export const effectsAvailable = (c: ReviewContext) =>
  c.simulation.status === "SUCCESS" &&
  c.report.aggregates.length > 0 &&
  c.report.aggregates.every(
    (a) => a.predictedOutflow !== null && a.completeness === "SUPPORTED",
  ) &&
  c.report.movements.length > 0 &&
  c.report.movements.every((m) => m.confidence === "CORROBORATED");
export const uncertain = (
  expected: string,
  observed = "Required evidence is unavailable.",
) =>
  decision(
    "INCONCLUSIVE",
    expected,
    observed,
    "Obtain complete supported evidence and analyze again.",
  );
