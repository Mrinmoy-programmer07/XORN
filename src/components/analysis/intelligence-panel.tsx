import type { TransactionIntelligenceReport } from "@/core/analysis";
import type { SimulationResult } from "@/core/simulation";
import { CopyEvidence } from "@/components/transactions/copy-evidence";
import { AssetMovementTable } from "./asset-movement-table";
import { AssetSummary } from "./asset-summary";
import { AuthorizationTree } from "./authorization-tree";
import { DiagnosticPanel } from "./diagnostic-panel";
import { CoveragePanel } from "./coverage-panel";
import { EvidenceDrawer } from "./evidence-drawer";
export function IntelligencePanel({
  report,
  simulation,
  originalXdr,
  securityReviewed = false,
}: {
  report: TransactionIntelligenceReport;
  simulation: SimulationResult;
  originalXdr: string;
  securityReviewed?: boolean;
}) {
  return (
    <section
      className="intelligence-panel"
      aria-labelledby="intelligence-title"
    >
      <header>
        <h2 id="intelligence-title">The evidence behind the effects.</h2>
        <p>
          {securityReviewed
            ? "Predicted supported effects from the intelligence stage. The separate bound security report above contains intent and policy evaluation; this raw evidence report has no verdict."
            : "Predicted, supported effects only. Intent comparison and security policy evaluation have not run. No safety verdict is generated."}
        </p>
        <p>
          Reviewed account:{" "}
          <span className="analysis-mono">
            {report.reviewedAccount ?? "Unavailable"}
          </span>
          <br />
          {report.reviewedAccountSource.replaceAll("_", " ")}. No ownership is
          claimed. Ledger {report.ledger ?? "unavailable"}.
        </p>
        <p>
          Authorization mode requested: {report.authorizationMode}. Report
          describes the original simulation; prepared bytes have not been
          independently simulated.
        </p>
      </header>
      <AssetMovementTable movements={report.movements} />
      <AssetSummary aggregates={report.aggregates} />
      {report.inconsistencies.length > 0 && (
        <section aria-label="Evidence inconsistencies">
          <h3>Evidence inconsistencies</h3>
          {report.inconsistencies.map((text) => (
            <p key={text}>{text}</p>
          ))}
        </section>
      )}
      <section aria-labelledby="requested-authorizations-title">
        <h3 id="requested-authorizations-title">Requested authorizations</h3>
        <p>
          {report.authorizationSummary.entryCount ?? "Unavailable"} entries /{" "}
          {report.authorizationSummary.roots} roots /{" "}
          {report.authorizationSummary.nestedNodes} nested scopes. Recognized
          requested actions:{" "}
          {report.authorizationSummary.recognizedActions.join(", ") ||
            "None established"}
          .
        </p>
        <p>
          These scopes are not granted permissions or a complete internal
          execution trace. Allowance state analysis is unsupported.
        </p>
        <AuthorizationTree entries={report.authorizations} />
        {report.authorizationSummary.limitations.map((text) => (
          <p key={text}>{text}</p>
        ))}
      </section>
      <DiagnosticPanel diagnostics={report.diagnostics} />
      <CoveragePanel coverage={report.coverage} />
      <details>
        <summary>Report context and limitations</summary>
        <p className="analysis-mono">
          Report version {report.schemaVersion} / {report.id}
          <br />
          Simulation {report.simulationId ?? "unavailable"}
          <br />
          Original {report.transactionHash ?? "unavailable"}
          <br />
          Prepared {report.preparedTransactionHash ?? "unavailable"}
        </p>
        <p>
          Simulation {report.simulationTimestamp}. Generated{" "}
          {report.generatedAt}. Valid until {report.validUntil ?? "unavailable"}
          .
        </p>
        <ul>
          {report.limitations.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
      </details>
      <EvidenceDrawer
        evidence={report.evidence}
        simulation={simulation}
        originalXdr={originalXdr}
      />
      <CopyEvidence
        label="Copy intelligence report JSON"
        value={JSON.stringify(report, null, 2)}
      />
    </section>
  );
}
