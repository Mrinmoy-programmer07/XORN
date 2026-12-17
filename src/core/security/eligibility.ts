import type { RuleResult, SecurityVerdict } from "@/core/security";
export function evaluateEligibility(
  verdict: SecurityVerdict,
  rules: readonly RuleResult[],
  hash: string | null,
  intentFingerprint: string | null,
  expiration: string | null,
  now: number,
) {
  const reasons = rules
      .filter((r) => r.blocking)
      .map((r) => `${r.ruleId}: ${r.name} (${r.outcome})`),
    actions = [
      ...new Set(rules.filter((r) => r.blocking).map((r) => r.reason)),
    ];
  const complete =
    rules.length === 16 &&
    new Set(rules.map((r) => r.ruleId)).size === 16 &&
    rules.every(
      (r) =>
        r.outcome === "PASS" ||
        (r.ruleId === "XORN-006" && r.outcome === "NOT_APPLICABLE"),
    );
  if (!complete)
    reasons.push("Every mandatory rule must pass within the supported scope.");
  const fresh = !!expiration && Date.parse(expiration) > now;
  if (!fresh) reasons.push("The review has no future validity window.");
  if (!hash) reasons.push("No bound prepared transaction is available.");
  if (!intentFingerprint)
    reasons.push("Independent intent is required for signing review.");
  return {
    eligibleForSigningReview: verdict === "NO_FLAGS" && reasons.length === 0,
    blockingReasons: reasons,
    requiredActions: actions,
    reviewedTransactionHash: hash,
    intentFingerprint,
    reviewExpiration: expiration,
  };
}
