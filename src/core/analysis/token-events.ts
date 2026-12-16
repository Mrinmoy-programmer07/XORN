import { Address, StrKey, xdr } from "@stellar/stellar-sdk/base";
import type { AnalysisAsset, AssetMovement } from "@/core/analysis";
import type { SimulationResult } from "@/core/simulation";
import { classifyAddress } from "@/core/stellar/address";
import { fromBaseUnits } from "@/utils/amount";
import { readEvidence, exactTokenAmount } from "./bound";
export function analyzeTokenEvents(
  sim: SimulationResult,
  assets: readonly AnalysisAsset[],
  reviewedAccount: string | null,
  references: readonly string[],
) {
  const movements: AssetMovement[] = [],
    limitations: string[] = [];
  let unsupported = 0;
  if (sim.status !== "SUCCESS" || sim.evidence.diagnostics === null)
    return {
      movements,
      unsupported,
      limitations: [
        "No committed-effect prediction is made from failed, conditional or missing simulation evidence.",
      ],
      available: false,
    };
  for (const [i, item] of sim.evidence.diagnostics.entries()) {
    try {
      const wrapper = readEvidence(item.rawXdr, (b) =>
        xdr.DiagnosticEvent.fromXdr(b),
      );
      const event = wrapper.event;
      if (event.type.name !== "contract") continue;
      if (!wrapper.inSuccessfulContractCall)
        throw new Error("Event was emitted within a failed contract call.");
      const contract = event.contractId
        ? StrKey.encodeContract(event.contractId.toBytes())
        : null;
      const asset = assets.find((a) => a.contractId === contract);
      if (!asset)
        throw new Error(
          "Contract event has no verified supported asset identity.",
        );
      const { topics, data } = event.body.v0;
      const expectedTopics = asset.eventFormat === "SAC" ? 4 : 3;
      if (
        topics.length !== expectedTopics ||
        topics[0]?.type !== "scvSymbol" ||
        topics[0].sym.toString() !== "transfer"
      )
        throw new Error(
          "Unsupported token event; mint, burn, allowance and unknown semantics are not transfers.",
        );
      if (
        asset.eventFormat === "SAC" &&
        (topics[3]?.type !== "scvString" ||
          topics[3].str.toString() !== asset.assetString)
      )
        throw new Error(
          "SAC asset descriptor disagrees with verified identity.",
        );
      if (topics[1]?.type !== "scvAddress" || topics[2]?.type !== "scvAddress")
        throw new Error("Transfer topics must contain ordinary addresses.");
      const from = Address.fromScVal(topics[1]).toString(),
        to = Address.fromScVal(topics[2]).toString();
      if (
        !["ACCOUNT", "CONTRACT"].includes(classifyAddress(from)) ||
        !["ACCOUNT", "CONTRACT"].includes(classifyAddress(to))
      )
        throw new Error("Unsupported transfer address family.");
      const amount = exactTokenAmount(data);
      movements.push({
        id: `${references[i]}:transfer`,
        type: "TRANSFER",
        asset,
        from,
        to,
        amount,
        humanAmount: fromBaseUnits(amount, asset.decimals),
        direction:
          from === reviewedAccount
            ? to === reviewedAccount
              ? "SELF"
              : "OUTFLOW"
            : to === reviewedAccount
              ? "INFLOW"
              : "OTHER",
        basis: "PREDICTED_EXECUTION",
        evidence: [references[i]!, asset.evidenceId],
        confidence: "SUPPORTED",
        explanation:
          "Exact transfer event from a verified supported token contract; not a security verdict.",
      });
    } catch (error) {
      unsupported++;
      if (limitations.length < 12)
        limitations.push(
          error instanceof Error
            ? error.message
            : "Malformed or unsupported token event.",
        );
    }
  }
  return { movements, unsupported, limitations, available: true };
}
