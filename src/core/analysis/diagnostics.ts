import type { DiagnosticEvent } from "@/core/analysis";
import type { SimulationResult } from "@/core/simulation";
const known: Record<string, [string, string, string]> = {
  ACCOUNT_NOT_FOUND: [
    "MISSING_ACCOUNT",
    "The source account was not found.",
    "Verify the public account on Testnet.",
  ],
  ACCOUNT_NOT_FUNDED: [
    "MISSING_ACCOUNT",
    "The source account is unavailable.",
    "Verify the public account on Testnet.",
  ],
  ASSET_CONTRACT_UNAVAILABLE: [
    "CONTRACT_UNAVAILABLE",
    "The supported asset contract could not be verified.",
    "Check contract availability and metadata.",
  ],
  RPC_TIMEOUT: [
    "RPC_TIMEOUT",
    "The RPC request timed out.",
    "Retry when Testnet RPC is available.",
  ],
  RPC_UNAVAILABLE: [
    "RPC_UNAVAILABLE",
    "RPC evidence is unavailable.",
    "Check Testnet connectivity and retry.",
  ],
  NETWORK_MISMATCH: [
    "NETWORK_MISMATCH",
    "Network identity validation failed.",
    "Use the configured Stellar Testnet services and wallet network.",
  ],
  TRANSACTION_EXPIRED: [
    "EXPIRED_TRANSACTION",
    "The unsigned transaction has expired.",
    "Build a fresh unsigned draft.",
  ],
  RESTORE_REQUIRED: [
    "ARCHIVED_ENTRIES",
    "Simulation depends on archived ledger entries.",
    "Investigate restoration separately; XORN does not restore entries.",
  ],
  INVALID_RPC_RESPONSE: [
    "INVALID_EVIDENCE",
    "RPC evidence is malformed or incomplete.",
    "Retry; missing evidence cannot establish behavior.",
  ],
  UNSUPPORTED_SIMULATION: [
    "UNSUPPORTED",
    "This transaction is outside supported simulation semantics.",
    "Inspect the structural record and coverage limitations.",
  ],
};
export function analyzeDiagnostics(
  sim: SimulationResult,
  eventRefs: readonly string[],
  errorRef: string | null,
): DiagnosticEvent[] {
  const diagnostics: DiagnosticEvent[] = [];
  if (sim.error) {
    const error = sim.error,
      rule = known[error.code];
    let category =
        rule?.[0] ??
        (sim.status === "FAILED"
          ? "CONTRACT_EXECUTION_FAILURE"
          : "UNKNOWN_ERROR"),
      summary =
        rule?.[1] ??
        "Original error preserved; its contract-specific cause is not established.",
      action =
        rule?.[2] ??
        "Inspect raw errors and diagnostics; verify a contract error definition before assigning a cause.";
    // Only explicit host ScError type names are interpreted, never contract-specific numbers.
    if (/^HostError: Error\(Auth,/.test(error.message)) {
      category = "AUTHORIZATION_FAILURE";
      summary = "The host reports an authorization error.";
      action =
        "Inspect requested authorization scopes and the simulation mode.";
    } else if (/^HostError: Error\(Budget,/.test(error.message)) {
      category = "RESOURCE_LIMIT";
      summary = "The host reports a resource budget error.";
      action = "Inspect resource estimates and contract execution limits.";
    }
    diagnostics.push({
      id: `${errorRef ?? sim.simulationId}:diagnostic`,
      category,
      summary,
      original: error.message,
      contractId: null,
      functionName: null,
      action,
      confidence:
        rule ||
        category === "AUTHORIZATION_FAILURE" ||
        category === "RESOURCE_LIMIT"
          ? "SUPPORTED"
          : "UNVERIFIED",
      evidence: errorRef ? [errorRef] : [],
    });
  }
  for (const [i, event] of (sim.evidence.diagnostics ?? []).entries())
    diagnostics.push({
      id: `${eventRefs[i]}:diagnostic`,
      category:
        event.type === "contract" ? "CONTRACT_EVENT" : "HOST_DIAGNOSTIC",
      summary: event.inSuccessfulContractCall
        ? "RPC-observed event; contract-generated contents remain untrusted."
        : "Event occurred in a failed call and does not establish a successful movement.",
      original: null,
      contractId: event.contractId,
      functionName: null,
      action:
        "Inspect the raw event and source contract; do not infer a contract error meaning from a number.",
      confidence: "UNVERIFIED",
      evidence: [eventRefs[i]!],
    });
  if (sim.evidence.diagnostics === null)
    diagnostics.push({
      id: `${sim.simulationId}:missing-diagnostics`,
      category: "MISSING_EVIDENCE",
      summary: "Diagnostic events are unavailable.",
      original: null,
      contractId: null,
      functionName: null,
      action:
        "Retry or inspect the original error; absence does not prove no failure.",
      confidence: "PARTIAL",
      evidence: errorRef ? [errorRef] : [],
    });
  return diagnostics;
}
