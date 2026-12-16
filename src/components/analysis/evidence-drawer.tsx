import type { AnalysisEvidence } from "@/core/analysis";
import type { SimulationResult } from "@/core/simulation";
function representation(
  item: AnalysisEvidence,
  simulation: SimulationResult,
  originalXdr: string,
) {
  const event = /^simulation\.evidence\.diagnostics\[(\d+)\]\.rawXdr$/.exec(
      item.path,
    ),
    auth = /^simulation\.evidence\.authorizations\[(\d+)\]\.rawXdr$/.exec(
      item.path,
    ),
    state = /^simulation\.evidence\.stateChanges\[(\d+)\]$/.exec(item.path);
  if (event)
    return (
      simulation.evidence.diagnostics?.[Number(event[1])]?.rawXdr ??
      "Unavailable"
    );
  if (auth)
    return (
      simulation.evidence.authorizations?.[Number(auth[1])]?.rawXdr ??
      "Unavailable"
    );
  if (state)
    return JSON.stringify(
      simulation.evidence.stateChanges?.[Number(state[1])] ?? null,
      null,
      2,
    );
  if (item.type === "RESOURCE_FEE")
    return JSON.stringify(simulation.fees, null, 2);
  if (item.type === "VERIFIED_ASSET_METADATA")
    return JSON.stringify(simulation.verifiedAsset, null, 2);
  if (item.type === "RPC_ERROR")
    return JSON.stringify(simulation.error, null, 2);
  if (item.type === "CONTRACT_RETURN_VALUE")
    return JSON.stringify(simulation.evidence.returnValue, null, 2);
  return originalXdr;
}
export function EvidenceDrawer({
  evidence,
  simulation,
  originalXdr,
}: {
  evidence: readonly AnalysisEvidence[];
  simulation: SimulationResult;
  originalXdr: string;
}) {
  return (
    <section aria-labelledby="analysis-evidence-title">
      <h3 id="analysis-evidence-title">Supporting evidence</h3>
      <p>
        Raw data is referenced from this simulation rather than duplicated into
        every analyzed item.
      </p>
      {evidence.map((item) => (
        <details id={`evidence-${item.id}`} key={item.id}>
          <summary>
            {item.type.replaceAll("_", " ")} / {item.description}
          </summary>
          <p>{item.path}</p>
          <p>
            {item.sourceReliability} / {item.interpretation}. Ledger{" "}
            {item.ledger ?? "unavailable"}.
          </p>
          {item.limitations.map((text) => (
            <p key={text}>{text}</p>
          ))}
          <pre tabIndex={0}>
            {representation(item, simulation, originalXdr)}
          </pre>
        </details>
      ))}
    </section>
  );
}
