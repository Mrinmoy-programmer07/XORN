import type { AnalysisCoverage } from "@/core/analysis";
import type { SimulationResult } from "@/core/simulation";
export function analyzeCoverage(input: {
  sim: SimulationResult;
  decoded: boolean;
  decodingPartial?: boolean;
  assets: boolean;
  movementsComplete: boolean;
  movementsAvailable: boolean;
  stateAvailable: boolean;
  stateUnsupported: number;
  authorizationStatus: AnalysisCoverage["status"];
  diagnosticsAvailable: boolean;
  preparedBinding: AnalysisCoverage["status"];
  now: Date;
  movementLimitations: string[];
  stateLimitations: string[];
}): AnalysisCoverage[] {
  const { sim } = input;
  const row = (
    area: AnalysisCoverage["area"],
    status: AnalysisCoverage["status"],
    explanation: string,
    limitations: string[] = [],
  ): AnalysisCoverage => ({
    area,
    status,
    explanation,
    limitations,
    evidence: [],
  });
  const fresh =
    !!sim.validUntil && Date.parse(sim.validUntil) > input.now.getTime();
  return [
    row(
      "DECODING",
      input.decoded
        ? input.decodingPartial
          ? "PARTIAL"
          : "SUPPORTED"
        : "UNAVAILABLE",
      "Structural decoding does not validate execution or signatures.",
    ),
    row(
      "ASSET_IDENTITY",
      input.assets ? "SUPPORTED" : "UNAVAILABLE",
      "Only server-verified native XLM SAC is available in the live registry.",
    ),
    row(
      "ASSET_MOVEMENTS",
      input.movementsComplete && fresh
        ? "SUPPORTED"
        : input.movementsAvailable
          ? "PARTIAL"
          : "UNAVAILABLE",
      "Transfer effects only; missing effects and fees must not be interpreted as zero.",
      input.movementLimitations.slice(0, 12),
    ),
    row(
      "LEDGER_STATE",
      input.stateAvailable
        ? input.stateUnsupported
          ? "PARTIAL"
          : "SUPPORTED"
        : "UNAVAILABLE",
      "Only complete native-account balance before/after pairs are interpreted.",
      input.stateLimitations.slice(0, 12),
    ),
    row(
      "AUTHORIZATIONS",
      input.authorizationStatus,
      "Requested authorization scopes, not grants, signature validation or a full internal call trace.",
    ),
    row(
      "DIAGNOSTICS",
      input.diagnosticsAvailable ? "PARTIAL" : "UNAVAILABLE",
      "Host categories may be recognized; contract-specific numerical causes are not guessed.",
    ),
    row(
      "FEES",
      sim.fees.minimumResource !== null ? "SUPPORTED" : "UNAVAILABLE",
      "Exact quoted resource and inclusion estimates, separate from transfer totals.",
    ),
    row(
      "FRESHNESS",
      fresh ? "SUPPORTED" : sim.validUntil ? "UNSUPPORTED" : "UNAVAILABLE",
      fresh
        ? "Evidence is within its bounded observation window."
        : "Evidence is stale or has no usable freshness deadline.",
    ),
    row(
      "PREPARED_BINDING",
      input.preparedBinding,
      "Prepared bytes are bound to expected assembly edits; they were not separately simulated or security-reviewed.",
    ),
  ];
}
