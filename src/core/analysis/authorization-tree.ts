import { Address, type xdr } from "@stellar/stellar-sdk/base";
import type { AuthorizationNode } from "@/core/analysis";
import { decodeScVal } from "@/core/stellar/scval";
import { ANALYSIS_LIMITS, analysisLimit } from "./bound";
export interface AuthorizationBudget {
  nodes: number;
  bytes: number;
}
export function decodeAuthorizationTree(
  root: xdr.SorobanAuthorizedInvocation,
  entryId: string,
  authorizer: string | null,
  evidence: string,
  budget: AuthorizationBudget,
  path = "root",
  parentId: string | null = null,
  depth = 0,
): AuthorizationNode {
  if (depth > ANALYSIS_LIMITS.depth || ++budget.nodes > ANALYSIS_LIMITS.nodes)
    analysisLimit();
  const id = `${entryId}:${path}`,
    fn = root.function;
  const node: AuthorizationNode = {
    id,
    parentId,
    invocationType: fn.type,
    authorizer,
    contractId: null,
    functionName: null,
    arguments: [],
    children: [],
    evidence: [evidence],
    support: "UNSUPPORTED",
    limitations: [],
  };
  if (fn.type === "sorobanAuthorizedFunctionTypeContractFn") {
    const call = fn.contractFn;
    if (call.args.length > ANALYSIS_LIMITS.arguments) analysisLimit();
    node.contractId = Address.fromScAddress(call.contractAddress).toString();
    node.functionName = call.functionName.toString();
    node.arguments = call.args.map((arg) => {
      const bytes = arg.toXdr().length;
      budget.bytes += bytes;
      if (bytes > ANALYSIS_LIMITS.argumentBytes || budget.bytes > 65536)
        analysisLimit();
      return decodeScVal(arg, {
        depth: 8,
        nodes: 256,
        bytes: ANALYSIS_LIMITS.argumentBytes,
      });
    });
    node.support = node.arguments.every((arg) => arg.supported)
      ? "SUPPORTED"
      : "UNSUPPORTED";
    if (node.support === "UNSUPPORTED")
      node.limitations.push(
        "Some arguments cannot be interpreted; raw authorization evidence remains available.",
      );
  } else
    node.limitations.push(
      "Contract-creation authorization scopes are preserved but not interpreted or executed.",
    );
  node.children = root.subInvocations.map((child, i) =>
    decodeAuthorizationTree(
      child,
      entryId,
      authorizer,
      evidence,
      budget,
      `${path}.${i}`,
      id,
      depth + 1,
    ),
  );
  return node;
}
