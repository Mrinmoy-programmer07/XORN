import type { RuleResult, SecurityVerdict } from "@/core/security";
export function determineVerdict(
  rules: readonly RuleResult[],
): SecurityVerdict {
  if (
    rules.some(
      (r) =>
        r.outcome === "FAIL" &&
        (r.severity === "CRITICAL" || r.severity === "HIGH"),
    )
  )
    return "HIGH_RISK";
  if (rules.some((r) => r.ruleId === "XORN-009" && r.outcome === "FAIL"))
    return "SIMULATION_FAILED";
  if (rules.length !== 16 || new Set(rules.map((r) => r.ruleId)).size !== 16)
    return "INCONCLUSIVE";
  if (rules.some((r) => r.outcome === "INCONCLUSIVE")) return "INCONCLUSIVE";
  if (rules.some((r) => r.outcome === "FAIL")) return "WARNING";
  return "NO_FLAGS";
}
export const verdictLabels: Record<SecurityVerdict, string> = {
  NO_FLAGS: "No risk flags detected within the supported analysis scope.",
  WARNING: "Review blocked by warnings.",
  HIGH_RISK: "Review blocked by confirmed high-risk findings.",
  SIMULATION_FAILED: "Review blocked: simulation did not succeed.",
  INCONCLUSIVE: "Review blocked: required verification is incomplete.",
};
