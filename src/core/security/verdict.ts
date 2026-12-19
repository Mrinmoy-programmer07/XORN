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
  const ids = new Set(rules.map((r) => r.ruleId));
  if (
    rules.length !== 16 ||
    ids.size !== 16 ||
    Array.from(
      { length: 16 },
      (_, i) => `XORN-${String(i + 1).padStart(3, "0")}`,
    ).some((id) => !ids.has(id)) ||
    rules.some((r) => r.outcome === "NOT_APPLICABLE" && r.ruleId !== "XORN-006")
  )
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
