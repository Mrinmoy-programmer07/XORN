import type { AnalysisEvidence } from "@/core/analysis";
import type { SimulationResult } from "@/core/simulation";
export function evidenceIndex(
  sim: SimulationResult,
  transactionHash: string | null,
) {
  const prefix = sim.simulationId ?? transactionHash ?? "unavailable";
  const records: AnalysisEvidence[] = [];
  function add(
    type: AnalysisEvidence["type"],
    key: string,
    path: string,
    description: string,
    sourceReliability: AnalysisEvidence["sourceReliability"] = "RPC_OBSERVATION",
  ) {
    const id = `${prefix}:${key}`;
    records.push({
      id,
      type,
      source: type === "TRANSACTION_OPERATION" ? "TRANSACTION" : "SIMULATION",
      path,
      description,
      sourceSimulationId: sim.simulationId,
      transactionHash,
      ledger: sim.ledger,
      interpretation:
        sourceReliability === "VERIFIED_PROTOCOL_IDENTITY"
          ? "SUPPORTED"
          : sourceReliability === "UNTRUSTED_CONTRACT_EVENT"
            ? "UNVERIFIED"
            : "SUPPORTED",
      sourceReliability,
      limitations:
        sourceReliability === "UNTRUSTED_CONTRACT_EVENT"
          ? [
              "Event contents require verified contract identity and semantics before interpretation.",
            ]
          : [],
    });
    return id;
  }
  const events =
    sim.evidence.diagnostics?.map((e, i) =>
      add(
        e.type === "contract" ? "SIMULATION_EVENT" : "DIAGNOSTIC_EVENT",
        `event:${i}`,
        `simulation.evidence.diagnostics[${i}].rawXdr`,
        "RPC diagnostic wrapper, including its successful-call flag.",
        e.type === "contract" ? "UNTRUSTED_CONTRACT_EVENT" : "RPC_OBSERVATION",
      ),
    ) ?? [];
  const auth =
    sim.evidence.authorizations?.map((_, i) =>
      add(
        "AUTHORIZATION_ENTRY",
        `auth:${i}`,
        `simulation.evidence.authorizations[${i}].rawXdr`,
        "Recorded authorization requirement; no signature or permission verified.",
      ),
    ) ?? [];
  const state =
    sim.evidence.stateChanges?.map((_, i) =>
      add(
        "LEDGER_STATE_CHANGE",
        `state:${i}`,
        `simulation.evidence.stateChanges[${i}]`,
        "Raw ledger key and before/after entries.",
      ),
    ) ?? [];
  if (sim.evidence.returnValue)
    add(
      "CONTRACT_RETURN_VALUE",
      "return",
      "simulation.evidence.returnValue",
      "Typed contract return value.",
    );
  const fees =
    sim.fees.minimumResource !== null
      ? add(
          "RESOURCE_FEE",
          "fees",
          "simulation.fees",
          "Exact quoted fees; estimates rather than final charges.",
        )
      : null;
  const metadata = sim.verifiedAsset
    ? add(
        "VERIFIED_ASSET_METADATA",
        "asset",
        "simulation.verifiedAsset",
        "Native SAC identity and metadata verified by the server on Testnet.",
        "VERIFIED_PROTOCOL_IDENTITY",
      )
    : null;
  const error = sim.error
    ? add(
        "RPC_ERROR",
        "error",
        "simulation.error",
        "Original normalized execution or transport error.",
      )
    : null;
  return { records, events, auth, state, fees, metadata, error, add };
}
export type EvidenceIndex = ReturnType<typeof evidenceIndex>;
