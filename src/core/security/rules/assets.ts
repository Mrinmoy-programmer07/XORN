import { nativeContractId } from "@/core/transactions/input";
import {
  decision as d,
  effectsAvailable,
  refs,
  uncertain,
  type ReviewContext,
  type SecurityRule,
} from "../rule";
export const expectedContract = (c: ReviewContext) =>
  c.intent?.expectedAsset.kind === "NATIVE"
    ? nativeContractId()
    : c.intent?.expectedAsset.contractId;
export const assetRules: SecurityRule[] = [
  {
    id: "XORN-001",
    version: "1.0",
    name: "Excessive or mismatched asset outflow",
    description:
      "Compare gross outflow, exact declared amount and optional recipient receipt; never net.",
    category: "ASSET",
    requiredEvidence: ["corroborated gross outflow", "independent amount"],
    defaultSeverity: "HIGH",
    applicable: () => true,
    evaluate: (c) => {
      if (!effectsAvailable(c))
        return uncertain("Complete gross outflow evidence.");
      if (
        c.report.aggregates.some(
          (a) => a.asset.contractId !== nativeContractId(),
        )
      )
        return uncertain(
          "Native-asset-specific gross outflow; quantities from different asset identities cannot be added.",
        );
      const rows = c.report.aggregates.filter(
          (a) => a.reviewedAccount === c.decoded.sourceAccount,
        ),
        total = rows.reduce((n, a) => n + BigInt(a.predictedOutflow!), 0n);
      const expected = c.intent?.expectedAmount,
        max = c.intent?.maximumOutflow,
        limit = c.policy.maximumTransfer;
      const received = c.report.movements
        .filter(
          (m) =>
            m.from === c.decoded.sourceAccount &&
            c.intent?.expectedRecipients.includes(m.to),
        )
        .reduce((n, m) => n + BigInt(m.amount), 0n);
      const bad =
        (max !== undefined && total > BigInt(max)) ||
        (limit !== undefined && total > BigInt(limit)) ||
        (expected !== undefined && total !== BigInt(expected)) ||
        (c.intent?.minimumReceipt !== undefined &&
          received < BigInt(c.intent.minimumReceipt));
      if (!c.intent && !limit)
        return uncertain(
          "An independent exact amount and maximum gross outflow.",
          `Observed supported gross outflow ${total} base units.`,
        );
      return d(
        bad ? "FAIL" : "PASS",
        `Exact ${expected ?? "not declared"}; maximum ${max ?? "not declared"}; policy cap ${limit ?? "none"}; minimum recipient receipt ${c.intent?.minimumReceipt ?? "none"}.`,
        `Gross outflow ${total}; supported recipient receipt ${received} base units.`,
        bad
          ? "Correct the transaction or explicitly capture a new intended amount."
          : "Gross outflow meets the declared bounds.",
        refs(c, "SIMULATION_EVENT", "LEDGER_STATE_CHANGE"),
      );
    },
  },
  {
    id: "XORN-002",
    version: "1.0",
    name: "Unexpected recipient",
    description:
      "Compare recipients from supported effects, not invocation arguments.",
    category: "ASSET",
    requiredEvidence: ["verified transfer effects", "permitted recipients"],
    defaultSeverity: "HIGH",
    applicable: () => true,
    evaluate: (c) => {
      if (!effectsAvailable(c))
        return uncertain("Complete supported recipient evidence.");
      const recipients = [
          ...new Set(
            c.report.movements
              .filter((m) => m.from === c.decoded.sourceAccount)
              .map((m) => m.to),
          ),
        ],
        allowed = c.intent?.expectedRecipients;
      const bad = recipients.filter(
        (r) =>
          (allowed && !allowed.includes(r)) ||
          (c.policy.allowedRecipients &&
            !c.policy.allowedRecipients.includes(r)),
      );
      if (!allowed && !c.policy.allowedRecipients)
        return uncertain(
          "Independently permitted recipients.",
          recipients.join(", "),
        );
      return d(
        bad.length ? "FAIL" : "PASS",
        `Intent recipients ${allowed?.join(", ") ?? "not declared"}; policy recipients ${c.policy.allowedRecipients?.join(", ") ?? "unrestricted"}.`,
        `Observed ${recipients.join(", ")}. Unexpected ${bad.join(", ") || "none"}.`,
        bad.length
          ? "Remove unexpected recipients and rebuild."
          : "Observed recipients meet both restrictions.",
        refs(c, "SIMULATION_EVENT", "LEDGER_STATE_CHANGE"),
      );
    },
  },
  {
    id: "XORN-003",
    version: "1.0",
    name: "Unexpected asset",
    description: "Compare verified contract identity, never a symbol.",
    category: "ASSET",
    requiredEvidence: ["verified asset identity", "independent asset"],
    defaultSeverity: "HIGH",
    applicable: () => true,
    evaluate: (c) => {
      if (
        !c.report.assets.length ||
        c.report.coverage.find((a) => a.area === "ASSET_IDENTITY")?.status !==
          "SUPPORTED"
      )
        return uncertain("Verified supported asset identity.");
      const expected = expectedContract(c),
        observed = c.report.assets.map((a) => a.contractId),
        bad = observed.some(
          (a) =>
            (expected && a !== expected) ||
            (c.policy.allowedAssets && !c.policy.allowedAssets.includes(a)),
        );
      if (!expected && !c.policy.allowedAssets)
        return uncertain(
          "Independent expected asset identity.",
          observed.join(", "),
        );
      return d(
        bad ? "FAIL" : "PASS",
        `Expected ${expected ?? "not declared"}; policy ${c.policy.allowedAssets?.join(", ") ?? "unrestricted"}.`,
        observed.join(", "),
        bad
          ? "Use the explicitly expected asset contract."
          : "Verified identity agrees; display symbols are not compared.",
        refs(c, "VERIFIED_ASSET_METADATA", "SIMULATION_EVENT"),
      );
    },
  },
  {
    id: "XORN-007",
    version: "1.0",
    name: "Excessive transaction fee",
    description:
      "Compare exact prepared total bid without adding resource fees again.",
    category: "FEE",
    requiredEvidence: ["bound prepared fee", "maximum fee"],
    defaultSeverity: "HIGH",
    applicable: () => true,
    evaluate: (c) => {
      const fee = c.simulation.prepared?.fee,
        cap = c.intent?.maximumFee,
        policy = c.policy.maximumFee;
      if (fee === undefined || !c.integrity)
        return uncertain("Bound prepared total fee.");
      if (cap === undefined && policy === undefined)
        return uncertain(
          "An explicit maximum fee.",
          `${fee} stroops quoted, not charged.`,
        );
      const bad =
        (cap !== undefined && BigInt(fee) > BigInt(cap)) ||
        (policy !== undefined && BigInt(fee) > BigInt(policy));
      return d(
        bad ? "FAIL" : "PASS",
        `Intent maximum ${cap ?? "not declared"}; policy maximum ${policy ?? "none"} stroops.`,
        `${fee} stroops prepared total bid; not an actual charged fee.`,
        bad
          ? "Reduce the fee/transaction requirements or capture a new fee limit."
          : "Prepared total fee meets both caps.",
        refs(c, "RESOURCE_FEE"),
      );
    },
  },
];
