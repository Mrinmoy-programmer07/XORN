import type {
  AnalysisAsset,
  AuthorizationNode,
  PermissionAction,
} from "@/core/analysis";
import { parseBaseUnits } from "@/utils/amount";
import { classifyAddress } from "@/core/stellar/address";
export function decodePermissionActions(
  nodes: readonly AuthorizationNode[],
  assets: readonly AnalysisAsset[],
): PermissionAction[] {
  return nodes.flatMap((node) => {
    if (
      node.support !== "SUPPORTED" ||
      !assets.some((a) => a.contractId === node.contractId) ||
      node.functionName !== "transfer" ||
      node.arguments.length !== 3
    )
      return [];
    const [from, to, amount] = node.arguments;
    if (
      from?.type !== "scvAddress" ||
      to?.type !== "scvAddress" ||
      amount?.type !== "scvI128" ||
      typeof from.value !== "string" ||
      typeof to.value !== "string" ||
      typeof amount.value !== "string" ||
      !["ACCOUNT", "CONTRACT"].includes(classifyAddress(from.value)) ||
      !["ACCOUNT", "CONTRACT"].includes(classifyAddress(to.value))
    )
      return [];
    try {
      return [
        {
          id: `${node.id}:transfer`,
          action: "transfer" as const,
          contractId: node.contractId!,
          owner: from.value,
          recipient: to.value,
          amount: parseBaseUnits(amount.value).toString(),
          evidence: node.evidence,
          state: "REQUESTED_INVOCATION_ONLY" as const,
        },
      ];
    } catch {
      return [];
    }
  });
}
