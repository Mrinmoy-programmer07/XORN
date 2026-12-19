import {
  securityReportSchema,
  type RuleResult,
  type SecurityReport,
} from "@/core/security";
import type { AnalysisEvidence, IntelligenceResponse } from "@/core/analysis";
import { decodeTransaction } from "@/core/stellar/decoder";
import { validateSimulationTransaction } from "@/core/simulation/validation";
import { securityRules } from "./registry";
import { immutableIntent } from "./intent";
import { resolvePolicy } from "./policy";
import { fingerprint } from "./canonical";
import { verifyAnalysisIntegrity } from "./integrity";
import { generateFindings } from "./findings";
import { determineVerdict, verdictLabels } from "./verdict";
import { evaluateEligibility } from "./eligibility";
import { flattenScopes, uncertain, type ReviewContext } from "./rule";
export interface SecurityEngineInput {
  originalXdr: string;
  intelligence: IntelligenceResponse;
  intent?: unknown;
  policy?: unknown;
  now?: Date;
  latestLedger: number | null;
  ledgerCloseTime: string | null;
  rpcVerified: boolean;
  wallet?: { account: string; passphrase: string };
}
export function createReviewContext(input: SecurityEngineInput): ReviewContext {
  const now = input.now ?? new Date(),
    decoded = decodeTransaction(input.originalXdr, "TESTNET"),
    intent = input.intent ? immutableIntent(input.intent) : null,
    policy = resolvePolicy(input.policy);
  let supported = false;
  try {
    const validated = validateSimulationTransaction(
      input.originalXdr,
      "TESTNET",
      Date.parse(input.intelligence.simulation.timestamp),
    );
    const entries = input.intelligence.report.authorizations,
      all = flattenScopes(entries.flatMap((a) => (a.root ? [a.root] : [])));
    supported =
      validated.transaction.minAccountSequence === undefined &&
      (validated.transaction.minAccountSequenceAge ?? 0n) === 0n &&
      (validated.transaction.minAccountSequenceLedgerGap ?? 0) === 0 &&
      (validated.transaction.extraSigners?.length ?? 0) === 0 &&
      entries.length === 1 &&
      entries[0]?.credentialType === "sorobanCredentialsSourceAccount" &&
      entries[0]?.authorizer === decoded.sourceAccount &&
      all.length === 1 &&
      all[0]?.functionName === "transfer" &&
      all.every((n) => n.support === "SUPPORTED") &&
      input.intelligence.report.movements.length === 1 &&
      input.intelligence.report.movements.every((m) => m.type === "TRANSFER");
  } catch {
    supported = false;
  }
  return {
    ...input.intelligence,
    decoded,
    originalXdr: input.originalXdr,
    intent,
    policy,
    now: now.getTime(),
    latestLedger: input.latestLedger,
    ledgerCloseTime: input.ledgerCloseTime,
    rpcVerified: input.rpcVerified,
    wallet: input.wallet,
    supported,
    integrity: verifyAnalysisIntegrity(input.originalXdr, input.intelligence),
  };
}
export function evaluateSecurity(input: SecurityEngineInput): SecurityReport {
  const c = createReviewContext(input);
  const securityEvidence: AnalysisEvidence[] = [];
  function contextEvidence(
    type: AnalysisEvidence["type"],
    path: string,
    description: string,
    source: AnalysisEvidence["source"],
  ) {
    const id = `security:${type.toLowerCase()}`;
    securityEvidence.push({
      id,
      type,
      source,
      path,
      description,
      sourceSimulationId: c.simulation.simulationId,
      transactionHash: c.decoded.hash,
      ledger: c.simulation.ledger,
      interpretation: "SUPPORTED",
      sourceReliability:
        type === "NETWORK_OBSERVATION" || type === "LEDGER_OBSERVATION"
          ? "RPC_OBSERVATION"
          : "LOCAL_STRUCTURE",
      limitations: [],
    });
    return id;
  }
  const policyRef = contextEvidence(
      "SECURITY_POLICY",
      "policy",
      "Server-validated restrictive security policy.",
      "POLICY",
    ),
    intentRef = c.intent
      ? contextEvidence(
          "INDEPENDENT_INTENT",
          "intent",
          "Separately supplied expectations; not proof of authenticity or ownership.",
          "USER_INTENT",
        )
      : null;
  const networkRef = c.rpcVerified
    ? contextEvidence(
        "NETWORK_OBSERVATION",
        "rpcVerified",
        "Trusted configured RPC identity verified as Stellar Testnet.",
        "SIMULATION",
      )
    : null;
  const ledgerRef =
    c.latestLedger !== null
      ? contextEvidence(
          "LEDGER_OBSERVATION",
          "latestLedger",
          "Latest verified ledger sequence and close time observed during this review.",
          "SIMULATION",
        )
      : null;
  const rules: RuleResult[] = securityRules.map((r) => {
    let result;
    try {
      result = r.applicable(c)
        ? r.evaluate(c)
        : {
            ...uncertain("Rule is not applicable."),
            outcome: "NOT_APPLICABLE" as const,
          };
    } catch {
      result = uncertain(
        "Valid bounded evidence for this rule.",
        "Rule could not interpret the available evidence.",
      );
    }
    result.evidence = [
      ...new Set([
        ...result.evidence,
        policyRef,
        ...(intentRef ? [intentRef] : []),
        ...(r.id === "XORN-008" && networkRef ? [networkRef] : []),
        ...(["XORN-011", "XORN-015"].includes(r.id) && ledgerRef
          ? [ledgerRef]
          : []),
      ]),
    ];
    return {
      ...result,
      ruleId: r.id,
      ruleVersion: r.version,
      name: r.name,
      category: r.category,
      severity: r.defaultSeverity,
      requiredEvidence: [...r.requiredEvidence],
      blocking: result.outcome === "FAIL" || result.outcome === "INCONCLUSIVE",
    };
  });
  const intentFingerprint = c.intent ? fingerprint(c.intent) : null,
    policyFingerprint = fingerprint(c.policy),
    verdict = determineVerdict(rules);
  const deadlines = [
    c.simulation.validUntil,
    c.simulation.expiresAt,
    c.intent?.expiresAt,
    new Date(
      Date.parse(c.simulation.timestamp) + c.policy.maximumAgeMs,
    ).toISOString(),
  ]
    .filter((v): v is string => !!v)
    .map(Date.parse);
  const expiresAt = deadlines.length
    ? new Date(Math.min(...deadlines)).toISOString()
    : null;
  const eligibility = evaluateEligibility(
    verdict,
    rules,
    c.simulation.prepared?.hash ?? null,
    intentFingerprint,
    expiresAt,
    c.now,
  );
  const report = {
    schemaVersion: "1.0" as const,
    engineVersion: "1.0.0" as const,
    ruleSetVersion: "1.0" as const,
    policyVersion: "1.0" as const,
    network: "TESTNET" as const,
    policyFingerprint,
    intentFingerprint,
    originalTransactionHash: c.decoded.hash,
    simulatedTransactionHash: c.simulation.originalHash,
    preparedTransactionHash: c.simulation.prepared?.hash ?? null,
    simulationId: c.simulation.simulationId,
    simulationFingerprint: fingerprint(c.simulation),
    walletContext: c.wallet ?? null,
    reviewedSourceAccount: c.decoded.sourceAccount,
    simulationLedger: c.simulation.ledger,
    latestLedger: c.latestLedger,
    ledgerCloseTime: c.ledgerCloseTime,
    rpcVerified: c.rpcVerified,
    simulationTimestamp: c.simulation.timestamp,
    generatedAt: new Date(c.now).toISOString(),
    expiresAt,
    intent: c.intent,
    policy: c.policy,
    simulationStatus: c.simulation.status,
    rules,
    findings: generateFindings(rules),
    verdict,
    verdictLabel: verdictLabels[verdict],
    eligibility,
    blockingReasons: eligibility.blockingReasons,
    assetMovements: c.report.movements,
    authorizations: c.report.authorizations,
    diagnostics: c.report.diagnostics,
    coverage: c.report.coverage,
    evidence: [...c.report.evidence, ...securityEvidence],
    limitations: [
      ...c.report.limitations.filter(
        (l) =>
          !l.startsWith("Evidence-based intelligence only:") &&
          !l.includes("security-reviewed"),
      ),
      "Deterministic security review covers only a direct native XLM SAC transfer; NO_FLAGS is not a guarantee of safety, complete vulnerability detection or future execution.",
      "Recording-mode simulation does not enforce authorization. Only source-account requested credentials are eligible for future signing review in this scope; no signature or grant is verified.",
      "Wallet context is a validated client assertion, not server-authenticated ownership. Future signing must independently verify the live wallet and exact prepared payload.",
      "Report and intent hashes are unkeyed consistency fingerprints, not authenticity. Future execution must revalidate server-side or use authenticated review artifacts.",
      "Latest ledger freshness is observed at review time; the browser expires by time. Signing and submission require separate current server and wallet validation; this report does not execute anything.",
    ],
  };
  const checked = securityReportSchema.parse({
    ...report,
    id: fingerprint(report),
  });
  if (checked.intent) checked.intent = immutableIntent(checked.intent);
  return checked;
}
