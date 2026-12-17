import type { RuleResult, RiskFinding } from "@/core/security";
export function generateFindings(rules: readonly RuleResult[]): RiskFinding[] {
  return rules
    .filter((r) => r.outcome === "FAIL" || r.outcome === "INCONCLUSIVE")
    .map((r) => ({
      ...r,
      id: `${r.ruleId}:${r.ruleVersion}:${r.outcome}`,
      title: r.name,
      explanation: r.reason,
      expectedBehavior: r.expected,
      observedBehavior: r.observed,
      recommendedAction:
        r.outcome === "INCONCLUSIVE"
          ? `Resolve incomplete ${r.name.toLowerCase()} evidence and reanalyze.`
          : r.reason,
    }));
}
