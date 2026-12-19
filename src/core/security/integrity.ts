import {
  intelligenceResponseSchema,
  type IntelligenceResponse,
} from "@/core/analysis";
import { buildIntelligenceReport } from "@/core/analysis/intelligence";
import { verifyPreparedBinding } from "@/core/analysis/binding";
import { fingerprint } from "./canonical";
import type { ReviewContext } from "./rule";
import type { SecurityReport } from "@/core/security";
export function verifyAnalysisIntegrity(
  xdr: string,
  input: IntelligenceResponse,
) {
  try {
    const checked = intelligenceResponseSchema.parse(input);
    const rebuilt = buildIntelligenceReport(
      xdr,
      checked.simulation,
      checked.report.reviewedAccountSource === "EXPLICIT"
        ? (checked.report.reviewedAccount ?? undefined)
        : undefined,
      new Date(checked.report.generatedAt),
    );
    return (
      fingerprint(rebuilt) === fingerprint(checked.report) &&
      verifyPreparedBinding(xdr, checked.simulation) === "SUPPORTED"
    );
  } catch {
    return false;
  }
}
/** Local consistency only. Future execution MUST re-run trusted server analysis.
 * Neither this unkeyed fingerprint nor a browser-provided report authenticates a server. */
export function validateReviewBinding(
  report: SecurityReport,
  context: Pick<
    ReviewContext,
    | "decoded"
    | "simulation"
    | "intent"
    | "policy"
    | "now"
    | "latestLedger"
    | "wallet"
  >,
) {
  const { id, ...content } = report;
  return (
    id === fingerprint(content) &&
    report.originalTransactionHash === context.decoded.hash &&
    report.preparedTransactionHash ===
      (context.simulation.prepared?.hash ?? null) &&
    report.simulatedTransactionHash === context.simulation.originalHash &&
    report.simulationId === context.simulation.simulationId &&
    report.simulationLedger === context.simulation.ledger &&
    report.simulationTimestamp === context.simulation.timestamp &&
    report.simulationFingerprint === fingerprint(context.simulation) &&
    fingerprint(report.walletContext) === fingerprint(context.wallet ?? null) &&
    report.reviewedSourceAccount === context.decoded.sourceAccount &&
    context.decoded.network === "TESTNET" &&
    report.policyFingerprint === fingerprint(context.policy) &&
    report.intentFingerprint ===
      (context.intent ? fingerprint(context.intent) : null) &&
    !!report.expiresAt &&
    Date.parse(report.expiresAt) > context.now &&
    context.latestLedger !== null &&
    report.simulationLedger !== null &&
    context.latestLedger >= report.simulationLedger &&
    context.latestLedger - report.simulationLedger <=
      context.policy.maximumLedgerDrift
  );
}
