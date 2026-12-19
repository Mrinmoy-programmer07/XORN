import { securityTransport } from "./security-transport";
import { intelligenceTransport } from "./intelligence-transport";
import { nativeContractId } from "@/core/transactions/input";
import { resolvePolicy } from "@/core/security/policy";
import { nativeAsset } from "@/core/stellar/assets";
import type { ReviewRequest } from "@/core/transactions/review-types";
// Synthetic UI transport only. This helper never establishes engine correctness,
// genuine authentication, or real blockchain evidence.
export function verifiedRegistryTransport() {
  return {
    network: "TESTNET",
    error: null,
    assets: [
      {
        ...nativeAsset(),
        verification: "VERIFIED",
        support: "SUPPORTED",
        ledger: 100,
        verifiedAt: new Date().toISOString(),
        rawMetadata: { name: "native", symbol: "native", decimal: 7 },
        reason: null,
      },
    ],
  };
}
export function eligibleReviewTransport(
  request: Extract<ReviewRequest, { mode: "BUILD_AND_REVIEW" }>,
) {
  const analysis = securityTransport(),
    s = analysis.security,
    sim = analysis.intelligence.simulation;
  const preparedHash = "e".repeat(64),
    intentHash = "f".repeat(64);
  s.expiresAt = new Date(Date.parse(sim.timestamp) + 60000).toISOString();
  sim.status = "SUCCESS";
  sim.ledger = 100;
  sim.validUntil = s.expiresAt;
  sim.expiresAt = request.intent.expiresAt;
  sim.transaction = {
    sourceAccount: request.input.sourceAccount,
    recipient: request.input.recipient,
    amount: request.intent.expectedAmount,
    contractId: nativeContractId(),
    decimals: 7,
  };
  sim.evidence.returnValue = { type: "scvVoid", supported: true, value: null };
  sim.evidence.transactionData = "AAAA";
  sim.evidence.authorizations = [];
  sim.evidence.diagnostics = [];
  sim.fees.preliminary = "100";
  sim.fees.minimumResource = "1000";
  sim.fees.prepared = "1100";
  sim.prepared = {
    unsignedXdr: "synthetic-prepared",
    hash: preparedHash,
    fee: "1100",
    feeXlm: "0.00011",
    changes: ["Synthetic assembly"],
    requiresSecurityReview: true,
  };
  analysis.intelligence = intelligenceTransport(sim);
  s.intent = request.intent;
  s.walletContext = request.wallet;
  s.policy = resolvePolicy(request.policy);
  s.rpcVerified = true;
  s.simulationStatus = "SUCCESS";
  s.simulationLedger = 100;
  s.preparedTransactionHash = preparedHash;
  s.intentFingerprint = intentHash;
  s.rules = s.rules.map((r) => ({
    ...r,
    outcome: r.ruleId === "XORN-006" ? "NOT_APPLICABLE" : "PASS",
    blocking: false,
  }));
  s.verdict = "NO_FLAGS";
  s.verdictLabel =
    "No risk flags detected within the supported analysis scope.";
  s.eligibility = {
    eligibleForSigningReview: true,
    blockingReasons: [],
    requiredActions: [],
    reviewedTransactionHash: preparedHash,
    intentFingerprint: intentHash,
    reviewExpiration: s.expiresAt,
  };
  s.blockingReasons = [];
  return {
    reviewId: "10000000-0000-4000-8000-000000000007",
    mode: "BUILD_AND_REVIEW",
    originalXdr: "synthetic-original",
    preparedXdr: sim.prepared.unsignedXdr,
    draft: {
      id: "10000000-0000-4000-8000-000000000004",
      intentId: request.intent.id,
      network: "TESTNET",
      sourceAccount: request.input.sourceAccount,
      recipient: request.input.recipient,
      asset: verifiedRegistryTransport().assets[0],
      amount: request.intent.expectedAmount,
      unsignedXdr: "synthetic-original",
      hash: s.originalTransactionHash,
      accountSequence: "100",
      transactionSequence: "101",
      createdAt: sim.timestamp,
      expiresAt: request.intent.expiresAt,
      timeBounds: {
        minTime: "0",
        maxTime: String(
          Math.floor(Date.parse(request.intent.expiresAt) / 1000),
        ),
      },
      preliminaryFee: "100",
      status: "BUILT",
    },
    analysis,
    eligibility: { eligibleForSigningReview: true, blockingReasons: [] },
    artifact: "synthetic-authenticated-artifact-for-UI-only",
    expiresAt: s.expiresAt,
    limitations: ["Synthetic UI transport"],
  };
}
