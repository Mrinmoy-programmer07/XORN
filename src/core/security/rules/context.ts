import { Networks } from "@stellar/stellar-sdk/base";
import { decision as d, refs, uncertain, type SecurityRule } from "../rule";
export const contextRules: SecurityRule[] = [
  {
    id: "XORN-008",
    version: "1.0",
    name: "Network mismatch",
    description:
      "Require verified RPC Testnet context and compatible wallet assertion when supplied.",
    category: "NETWORK",
    requiredEvidence: ["RPC Testnet identity", "Testnet hashing context"],
    defaultSeverity: "CRITICAL",
    applicable: () => true,
    evaluate: (c) => {
      if (
        c.decoded.network !== "TESTNET" ||
        c.report.network !== "TESTNET" ||
        c.simulation.network !== "TESTNET" ||
        (c.wallet && c.wallet.passphrase !== Networks.TESTNET)
      )
        return d(
          "FAIL",
          "Stellar Testnet exclusively.",
          "A transaction, simulation or wallet context is not Testnet.",
          "Switch Varial to Stellar Testnet and start a new review.",
        );
      return c.rpcVerified
        ? d(
            "PASS",
            "Server-verified Stellar Testnet.",
            "Trusted server RPC identity verified; unsigned XDR does not identify its own network.",
            "Wallet assertions are not authenticated ownership proof.",
          )
        : uncertain("Verified RPC network identity.");
    },
  },
  {
    id: "XORN-009",
    version: "1.0",
    name: "Failed or unavailable simulation",
    description:
      "Block failed, restoration-dependent, unsupported or unavailable simulations.",
    category: "SIMULATION",
    requiredEvidence: ["actual simulation outcome"],
    defaultSeverity: "MEDIUM",
    applicable: () => true,
    evaluate: (c) =>
      d(
        c.simulation.status === "SUCCESS" ? "PASS" : "FAIL",
        "SUCCESS without restoration.",
        `${c.simulation.status}${c.simulation.error ? `: ${c.simulation.error.message}` : ""}`,
        c.simulation.status === "SUCCESS"
          ? "Success is a prerequisite, not a security verdict."
          : "Resolve the actual simulation failure or restoration requirement and analyze again.",
        refs(c, "RPC_ERROR", "DIAGNOSTIC_EVENT"),
      ),
  },
  {
    id: "XORN-011",
    version: "1.0",
    name: "Stale simulation",
    description:
      "Bound review by wall clock, observed ledger drift and ledger observation age.",
    category: "FRESHNESS",
    requiredEvidence: ["simulation time", "latest verified ledger"],
    defaultSeverity: "MEDIUM",
    applicable: () => true,
    evaluate: (c) => {
      if (
        c.latestLedger === null ||
        c.simulation.ledger === null ||
        !c.simulation.validUntil ||
        !c.ledgerCloseTime
      )
        return uncertain("Fresh time and verified ledger observations.");
      const age = c.now - Date.parse(c.simulation.timestamp),
        drift = c.latestLedger - c.simulation.ledger,
        closeAge = c.now - Number(BigInt(c.ledgerCloseTime) * 1000n);
      const bad =
        age < 0 ||
        age >= c.policy.maximumAgeMs ||
        Date.parse(c.simulation.validUntil) <= c.now ||
        drift < 0 ||
        drift > c.policy.maximumLedgerDrift ||
        closeAge < -2000 ||
        closeAge > c.policy.maximumAgeMs;
      return d(
        bad ? "FAIL" : "PASS",
        `Age below ${c.policy.maximumAgeMs} ms; ledger drift at most ${c.policy.maximumLedgerDrift}.`,
        `Age ${age} ms; ledger drift ${drift}; latest ledger age ${closeAge} ms.`,
        bad
          ? closeAge < -2000
            ? "The verified ledger timestamp is more than two seconds ahead of the server clock. Check server time and RPC observations; execution remains blocked."
            : "Obtain a fresh simulation and ledger observation."
          : "Freshness is bounded observation, not a safety or execution guarantee.",
      );
    },
  },
  {
    id: "XORN-012",
    version: "1.0",
    name: "Transaction integrity mismatch",
    description:
      "Bind original simulation and permitted prepared assembly changes.",
    category: "INTEGRITY",
    requiredEvidence: [
      "original XDR hash",
      "prepared XDR hash",
      "exact assembly binding",
    ],
    defaultSeverity: "CRITICAL",
    applicable: () => true,
    evaluate: (c) =>
      d(
        c.integrity
          ? "PASS"
          : c.simulation.prepared ||
              (c.simulation.originalHash &&
                c.simulation.originalHash !== c.decoded.hash)
            ? "FAIL"
            : "INCONCLUSIVE",
        "Original simulated identity and exact bound unsigned prepared bytes.",
        `Original ${c.decoded.hash}; simulated ${c.simulation.originalHash ?? "absent"}; prepared ${c.simulation.prepared?.hash ?? "absent"}.`,
        c.integrity
          ? "Only validated resource, fee and recorded auth assembly edits are accepted."
          : "Discard modified or unbound artifacts and analyze the exact transaction again.",
        refs(c, "TRANSACTION_OPERATION", "RESOURCE_FEE", "AUTHORIZATION_ENTRY"),
      ),
  },
  {
    id: "XORN-013",
    version: "1.0",
    name: "Unexpected source account",
    description:
      "Compare transaction and operation sources to the independent declaration.",
    category: "IDENTITY",
    requiredEvidence: ["decoded sources", "independent source"],
    defaultSeverity: "HIGH",
    applicable: () => true,
    evaluate: (c) => {
      if (!c.intent)
        return uncertain(
          "Independent source account.",
          c.decoded.sourceAccount,
        );
      const sources = [
          c.decoded.sourceAccount,
          ...c.decoded.operations.map(
            (o) => o.sourceAccount ?? c.decoded.sourceAccount,
          ),
        ],
        bad =
          sources.some((s) => s !== c.intent!.sourceAccount) ||
          (c.wallet && c.wallet.account !== c.intent.sourceAccount);
      return d(
        bad ? "FAIL" : "PASS",
        c.intent.sourceAccount,
        sources.join(", "),
        bad
          ? "Use the independently intended source and compatible wallet account."
          : "All relevant sources agree.",
        refs(c, "TRANSACTION_OPERATION"),
      );
    },
  },
  {
    id: "XORN-015",
    version: "1.0",
    name: "Expired or invalid transaction and intent",
    description:
      "Evaluate finite time bounds, optional ledger bounds and independent intent lifetime.",
    category: "EXPIRATION",
    requiredEvidence: ["transaction bounds", "intent bounds", "latest ledger"],
    defaultSeverity: "MEDIUM",
    applicable: () => true,
    evaluate: (c) => {
      const b = c.decoded.timeBounds,
        l = c.decoded.ledgerBounds,
        seconds = BigInt(Math.floor(c.now / 1000));
      if (!b || b.maxTime === "0")
        return uncertain("Finite supported transaction expiration.");
      if (l && c.latestLedger === null)
        return uncertain("Verified current ledger for ledger bounds.");
      const bad =
        BigInt(b.minTime) > seconds ||
        BigInt(b.maxTime) <= seconds ||
        (l &&
          c.latestLedger !== null &&
          (c.latestLedger < l.minLedger ||
            (l.maxLedger !== 0 && c.latestLedger >= l.maxLedger))) ||
        (c.intent &&
          (Date.parse(c.intent.createdAt) > c.now ||
            Date.parse(c.intent.expiresAt) <= c.now));
      return d(
        bad ? "FAIL" : "PASS",
        "Currently valid time/ledger and independent intent bounds.",
        `Transaction ${JSON.stringify(b)}; ledger ${JSON.stringify(l)}; intent expires ${c.intent?.expiresAt ?? "absent"}.`,
        bad
          ? "Capture a new intent/build with valid bounds; never extend reviewed bytes silently."
          : "Validity is checked at observation time, not promised for submission.",
        refs(c, "TRANSACTION_OPERATION"),
      );
    },
  },
  {
    id: "XORN-016",
    version: "1.0",
    name: "Missing independent intent",
    description: "Observational analysis cannot establish intent verification.",
    category: "INTENT",
    requiredEvidence: ["independent validated snapshot"],
    defaultSeverity: "INFO",
    applicable: () => true,
    evaluate: (c) =>
      d(
        c.intent ? "PASS" : "INCONCLUSIVE",
        "Independently supplied validated intent.",
        c.intent ? `Intent ${c.intent.id}.` : "No independent intent provided.",
        c.intent
          ? "Intent was supplied separately, not extracted from XDR."
          : "Declare expectations independently before requesting an intent-verified review.",
      ),
  },
];
