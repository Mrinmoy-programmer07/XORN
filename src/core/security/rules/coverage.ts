import {
  decision as d,
  effectsAvailable,
  refs,
  uncertain,
  type SecurityRule,
} from "../rule";
export const coverageRules: SecurityRule[] = [
  {
    id: "XORN-010",
    version: "1.0",
    name: "Incomplete essential evidence",
    description:
      "Require all mandatory coverage and corroborated effects; missing evidence is unknown.",
    category: "EVIDENCE",
    requiredEvidence: [
      "required coverage",
      "corroborated transfers",
      "requested source authorization",
    ],
    defaultSeverity: "MEDIUM",
    applicable: () => true,
    evaluate: (c) => {
      const gaps = c.policy.requiredCoverage.filter(
        (a) =>
          c.report.coverage.find((r) => r.area === a)?.status !== "SUPPORTED",
      );
      if (
        gaps.length ||
        !effectsAvailable(c) ||
        !c.simulation.simulationId ||
        !c.simulation.verifiedAsset ||
        !c.simulation.evidence.authorizations?.length ||
        c.report.inconsistencies.length ||
        !c.integrity ||
        c.report.evidence.some(
          (e) =>
            e.sourceSimulationId !== c.simulation.simulationId ||
            e.transactionHash !== c.decoded.hash ||
            e.ledger !== c.simulation.ledger,
        )
      )
        return uncertain(
          "Complete essential direct-transfer evidence.",
          `Missing/incomplete coverage ${gaps.join(", ") || "or essential provenance/effects"}.`,
        );
      return d(
        "PASS",
        "All essential evidence within direct native-transfer scope.",
        "Corroborated transfer, verified identity, requested scope and binding are present. Diagnostics may remain partial.",
        "This is deliberately limited coverage, not complete vulnerability analysis.",
        refs(
          c,
          "SIMULATION_EVENT",
          "LEDGER_STATE_CHANGE",
          "AUTHORIZATION_ENTRY",
          "VERIFIED_ASSET_METADATA",
        ),
      );
    },
  },
  {
    id: "XORN-014",
    version: "1.0",
    name: "Unsupported transaction behavior",
    description:
      "Restrict signing-review eligibility to one unsigned direct native source-account transfer.",
    category: "SCOPE",
    requiredEvidence: [
      "supported original operation",
      "supported source credentials",
      "bounded direct scope",
    ],
    defaultSeverity: "MEDIUM",
    applicable: () => true,
    evaluate: (c) =>
      c.supported
        ? d(
            "PASS",
            "One unsigned native SAC transfer and source-account requested scope.",
            "Recognized bounded direct native-transfer scope.",
            "Additional assets, approvals, nested/creation/delegate scopes and address authorization signing remain unsupported.",
            refs(c, "TRANSACTION_OPERATION", "AUTHORIZATION_ENTRY"),
          )
        : uncertain(
            "Fully recognized direct native transfer.",
            "Essential transaction or authorization behavior is outside the supported security scope.",
          ),
  },
];
