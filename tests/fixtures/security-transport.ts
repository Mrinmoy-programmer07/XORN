import { emptySimulation } from "@/core/simulation";
import { intelligenceTransport } from "./intelligence-transport";
import { resolvePolicy } from "@/core/security/policy";
import type { SecurityResponse, RuleResult } from "@/core/security";
import { SOURCE, RECIPIENT } from "./stellar";
// Synthetic presentation/transport data only. Core and injected RPC tests do
// not use this helper to establish evidence correctness or NO_FLAGS.
export function securityTransport(hash = "a".repeat(64)): SecurityResponse {
  const sim = emptySimulation("UNAVAILABLE");
  sim.originalHash = hash;
  sim.transaction = {
    sourceAccount: SOURCE,
    recipient: RECIPIENT,
    amount: "1",
    contractId: "C".repeat(56),
    decimals: 7,
  };
  const intelligence = intelligenceTransport(sim),
    expiresAt = new Date(Date.now() + 60000).toISOString();
  const rules: RuleResult[] = Array.from({ length: 16 }, (_, i) => ({
    ruleId: `XORN-${String(i + 1).padStart(3, "0")}`,
    ruleVersion: "1.0",
    name: `Synthetic check ${i + 1}`,
    category: "EVIDENCE",
    severity: "INFO",
    requiredEvidence: ["synthetic fixture"],
    outcome: "INCONCLUSIVE",
    expected: "Complete independent evidence",
    observed: "Unavailable synthetic evidence",
    reason: "Obtain fresh evidence.",
    evidence: [],
    blocking: true,
  }));
  return {
    intelligence,
    security: {
      id: "b".repeat(64),
      schemaVersion: "1.0",
      engineVersion: "1.0.0",
      ruleSetVersion: "1.0",
      policyVersion: "1.0",
      network: "TESTNET",
      policyFingerprint: "c".repeat(64),
      intentFingerprint: null,
      originalTransactionHash: hash,
      simulatedTransactionHash: hash,
      preparedTransactionHash: null,
      simulationId: sim.simulationId,
      simulationFingerprint: "d".repeat(64),
      walletContext: null,
      reviewedSourceAccount: SOURCE,
      simulationLedger: null,
      latestLedger: null,
      ledgerCloseTime: null,
      rpcVerified: false,
      simulationTimestamp: sim.timestamp,
      generatedAt: sim.timestamp,
      expiresAt,
      intent: null,
      policy: resolvePolicy(),
      simulationStatus: "UNAVAILABLE",
      rules,
      findings: [],
      verdict: "INCONCLUSIVE",
      verdictLabel: "Review blocked: required verification is incomplete.",
      eligibility: {
        eligibleForSigningReview: false,
        blockingReasons: ["Missing independent intent."],
        requiredActions: ["Declare independent expectations."],
        reviewedTransactionHash: null,
        intentFingerprint: null,
        reviewExpiration: expiresAt,
      },
      blockingReasons: ["Missing independent intent."],
      assetMovements: [],
      authorizations: [],
      diagnostics: [],
      coverage: intelligence.report.coverage,
      evidence: [],
      limitations: ["Synthetic presentation fixture; not blockchain evidence."],
    },
  };
}

// Phase 7 unified observational transport; still synthetic and never an approval.
export function inspectorReviewTransport(analysis = securityTransport()) {
  return {
    reviewId: "10000000-0000-4000-8000-000000000007",
    mode: "INSPECT_XDR" as const,
    draft: null,
    originalXdr: "synthetic",
    preparedXdr: null,
    analysis,
    eligibility: {
      eligibleForSigningReview: false,
      blockingReasons: ["Inspector is inspection-only."],
    },
    artifact: null,
    expiresAt: analysis.security.expiresAt,
    limitations: ["Synthetic UI fixture"],
  };
}
