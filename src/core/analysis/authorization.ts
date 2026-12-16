import { Address, xdr } from "@stellar/stellar-sdk/base";
import type {
  AuthorizationEntry,
  AuthorizationNode,
  TransactionIntelligenceReport,
} from "@/core/analysis";
import type { SimulationResult } from "@/core/simulation";
import { readEvidence } from "./bound";
import { decodeAuthorizationTree } from "./authorization-tree";
export function flattenAuthorization(
  roots: readonly AuthorizationNode[],
): AuthorizationNode[] {
  return roots.flatMap((root) => [
    root,
    ...flattenAuthorization(root.children),
  ]);
}
export function analyzeAuthorizations(
  sim: SimulationResult,
  operationSource: string | null,
  references: readonly string[],
) {
  const entries: AuthorizationEntry[] = [],
    budget = { nodes: 0, bytes: 0 };
  for (const [i, item] of (sim.evidence.authorizations ?? []).entries()) {
    const ref = references[i]!,
      entry: AuthorizationEntry = {
        id: `${ref}:entry`,
        credentialType: item.credentialType,
        authorizer: null,
        identitySource: "UNKNOWN",
        authorization: "REQUESTED",
        signatureState: "UNSUPPORTED",
        nonce: null,
        expirationLedger: null,
        root: null,
        support: "UNSUPPORTED",
        evidence: [ref],
        limitations: [],
      };
    try {
      const raw = readEvidence(item.rawXdr, (b) =>
        xdr.SorobanAuthorizationEntry.fromXdr(b),
      );
      const credential = raw.credentials;
      entry.credentialType = credential.type;
      if (credential.type === "sorobanCredentialsSourceAccount") {
        entry.authorizer = operationSource;
        entry.identitySource = "OPERATION_SOURCE";
        entry.signatureState = "SOURCE_ACCOUNT_REQUIRED";
        entry.support = operationSource ? "SUPPORTED" : "UNSUPPORTED";
      } else if (
        credential.type === "sorobanCredentialsAddress" ||
        credential.type === "sorobanCredentialsAddressV2"
      ) {
        const value =
          credential.type === "sorobanCredentialsAddress"
            ? credential.address
            : credential.addressV2;
        entry.authorizer = Address.fromScAddress(value.address).toString();
        entry.identitySource = "ADDRESS_CREDENTIAL";
        entry.nonce = value.nonce.toString();
        entry.expirationLedger = value.signatureExpirationLedger;
        entry.signatureState =
          value.signature.type === "scvVoid" ||
          (value.signature.type === "scvVec" &&
            value.signature.vec?.length === 0)
            ? "ABSENT"
            : "PRESENT_UNVERIFIED";
        entry.support = "SUPPORTED";
      } else
        entry.limitations.push(
          "Delegate credential semantics are unsupported; raw credentials remain preserved.",
        );
      entry.root = decodeAuthorizationTree(
        raw.rootInvocation,
        entry.id,
        entry.authorizer,
        ref,
        budget,
      );
      if (
        flattenAuthorization([entry.root]).some(
          (n) => n.support === "UNSUPPORTED",
        )
      )
        entry.support = "UNSUPPORTED";
    } catch (error) {
      entry.root = null;
      entry.support = "UNSUPPORTED";
      entry.limitations.push(
        error instanceof Error && error.message.includes("budget")
          ? "Authorization depth/node/argument budget exceeded."
          : "Malformed, oversized or unsupported authorization XDR.",
      );
    }
    entry.limitations.push(
      "Requested scope is not a granted permission, verified signature or complete execution trace.",
    );
    entries.push(entry);
  }
  const nodes = flattenAuthorization(
    entries.flatMap((entry) => (entry.root ? [entry.root] : [])),
  );
  const unsupported = entries.filter((e) => e.support === "UNSUPPORTED").length;
  const summary: TransactionIntelligenceReport["authorizationSummary"] = {
    entryCount: sim.evidence.authorizations?.length ?? null,
    identities: [
      ...new Set(entries.flatMap((e) => (e.authorizer ? [e.authorizer] : []))),
    ],
    contracts: [
      ...new Set(
        nodes.flatMap((n) =>
          n.contractId && n.support === "SUPPORTED" ? [n.contractId] : [],
        ),
      ),
    ],
    recognizedActions: [],
    roots: entries.filter((e) => e.root).length,
    nestedNodes: nodes.filter((n) => n.parentId !== null).length,
    unsupportedCount: unsupported,
    completeness:
      sim.evidence.authorizations === null
        ? "UNAVAILABLE"
        : unsupported
          ? "PARTIAL"
          : "SUPPORTED",
    limitations: [
      "Contracts listed are authorized invocation scopes, not every internally executed contract.",
      "Recording-mode success does not prove authorization enforcement or execution readiness.",
    ],
  };
  return { entries, nodes, summary };
}
