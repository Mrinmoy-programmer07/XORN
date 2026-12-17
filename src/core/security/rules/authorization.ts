import { nativeContractId } from "@/core/transactions/input";
import { classifyAddress } from "@/core/stellar/address";
import {
  decision as d,
  flattenScopes,
  refs,
  uncertain,
  type ReviewContext,
  type SecurityRule,
} from "../rule";
const nodes = (c: ReviewContext) =>
  flattenScopes(
    c.report.authorizations.flatMap((a) => (a.root ? [a.root] : [])),
  );
export const authorizationRules: SecurityRule[] = [
  {
    id: "XORN-004",
    version: "1.0",
    name: "Unexpected requested authorization",
    description:
      "Compare every supported nested scope and authorizer with the direct transfer declaration.",
    category: "AUTHORIZATION",
    requiredEvidence: ["requested authorization tree", "independent scope"],
    defaultSeverity: "HIGH",
    applicable: () => true,
    evaluate: (c) => {
      if (!c.intent) return uncertain("Independent authorization scope.");
      const all = nodes(c),
        i = c.intent;
      const bad = all.filter(
        (n) =>
          n.authorizer !== i.sourceAccount ||
          !n.contractId ||
          !i.permittedContracts.includes(n.contractId) ||
          !n.functionName ||
          !i.permittedAuthorizationActions.includes(
            n.functionName as "transfer",
          ) ||
          n.parentId !== null ||
          n.arguments.length !== 3 ||
          n.arguments[0]?.value !== i.sourceAccount ||
          !i.expectedRecipients.includes(String(n.arguments[1]?.value)) ||
          n.arguments[2]?.value !== i.expectedAmount,
      );
      const wrongEntries = c.report.authorizations.filter(
        (a) => a.authorizer !== i.sourceAccount,
      );
      if (bad.length || wrongEntries.length || all.length > 1)
        return d(
          "FAIL",
          "One source-account transfer scope matching the independent amount, recipient and contract.",
          `${bad.length} unexpected scopes; ${wrongEntries.length} unexpected authorizers; ${all.length} total scopes.`,
          "Remove additional or mismatched requested permissions and rebuild.",
          refs(c, "AUTHORIZATION_ENTRY"),
        );
      if (
        !all.length ||
        c.report.authorizationSummary.completeness !== "SUPPORTED" ||
        c.report.authorizations.some((a) => a.support !== "SUPPORTED")
      )
        return uncertain(
          "Complete supported requested authorization evidence.",
        );
      return d(
        "PASS",
        "One matching transfer scope.",
        `${all.length} requested scope; signatures and grants are not verified.`,
        "Requested scope matches within the direct-transfer model.",
        refs(c, "AUTHORIZATION_ENTRY"),
      );
    },
  },
  {
    id: "XORN-005",
    version: "1.0",
    name: "Unexpected observed contract",
    description:
      "Check direct invocations and requested scopes without claiming a complete execution trace.",
    category: "CONTRACT",
    requiredEvidence: [
      "decoded invocation",
      "requested authorization contracts",
    ],
    defaultSeverity: "HIGH",
    applicable: () => true,
    evaluate: (c) => {
      const contracts = [
          ...new Set([
            ...c.decoded.operations.flatMap((o) =>
              o.kind === "CONTRACT_INVOCATION" ? [o.contractId] : [],
            ),
            ...nodes(c).flatMap((n) => (n.contractId ? [n.contractId] : [])),
          ]),
        ],
        allowed = c.intent?.permittedContracts;
      if (!allowed && !c.policy.allowedContracts)
        return uncertain(
          "Independent permitted contracts.",
          contracts.join(", "),
        );
      const bad = contracts.filter(
        (a) =>
          (allowed && !allowed.includes(a)) ||
          (c.policy.allowedContracts && !c.policy.allowedContracts.includes(a)),
      );
      if (bad.length)
        return d(
          "FAIL",
          `Intent ${allowed?.join(", ") ?? "absent"}; policy ${c.policy.allowedContracts?.join(", ") ?? "unrestricted"}.`,
          `Unexpected observed contracts ${bad.join(", ")}.`,
          "Remove unpermitted invocations.",
          refs(c, "TRANSACTION_OPERATION", "AUTHORIZATION_ENTRY"),
        );
      if (
        !contracts.length ||
        c.report.authorizationSummary.completeness !== "SUPPORTED"
      )
        return uncertain("Complete supported observed scopes.");
      return d(
        "PASS",
        `Permitted observed contracts ${allowed?.join(", ") ?? "policy only"}.`,
        contracts.join(", "),
        "Direct and requested scopes agree; internal execution visibility remains incomplete.",
        refs(c, "TRANSACTION_OPERATION", "AUTHORIZATION_ENTRY"),
      );
    },
  },
  {
    id: "XORN-006",
    version: "1.0",
    name: "Unexpected token approval",
    description:
      "Recognize only verified native SAC approve scopes; allowance state remains unsupported.",
    category: "AUTHORIZATION",
    requiredEvidence: ["verified native interface", "requested scope"],
    defaultSeverity: "HIGH",
    applicable: () => true,
    evaluate: (c) => {
      const all = nodes(c),
        approvals = all.filter(
          (n) =>
            n.functionName === "approve" ||
            n.functionName === "transfer_from" ||
            n.functionName === "allowance",
        );
      for (const n of approvals) {
        const args = n.arguments,
          known = c.report.assets.some(
            (a) =>
              a.contractId === nativeContractId() &&
              a.contractId === n.contractId,
          );
        if (
          n.functionName === "approve" &&
          known &&
          args.length === 4 &&
          args[0]?.type === "scvAddress" &&
          args[1]?.type === "scvAddress" &&
          classifyAddress(String(args[0].value)) === "ACCOUNT" &&
          ["ACCOUNT", "CONTRACT"].includes(
            classifyAddress(String(args[1].value)),
          ) &&
          args[2]?.type === "scvI128" &&
          typeof args[2].value === "string" &&
          /^(0|[1-9][0-9]*)$/.test(args[2].value) &&
          args[3]?.type === "scvU32"
        )
          return d(
            "FAIL",
            "No token approval in the supported direct-transfer policy.",
            `Requested native SAC approve: owner ${String(args[0].value)}, spender ${String(args[1].value)}, amount ${args[2].value}, expiration ledger ${String(args[3].value)}.`,
            "Remove the approval. Allowance-state analysis and approving workflows are unsupported.",
            n.evidence,
          );
      }
      if (
        approvals.length ||
        !c.supported ||
        c.report.authorizationSummary.completeness !== "SUPPORTED"
      )
        return uncertain(
          "Known approval semantics or a fully supported direct transfer.",
          "Unknown or unsupported approval/allowance semantics; no allowance-state conclusion.",
        );
      return d(
        "NOT_APPLICABLE",
        "Direct native transfer only.",
        "No approval in the supported direct invocation/requested scopes.",
        "Allowance-state and arbitrary internal-call auditing are outside this scope.",
        refs(c, "AUTHORIZATION_ENTRY", "TRANSACTION_OPERATION"),
      );
    },
  },
];
