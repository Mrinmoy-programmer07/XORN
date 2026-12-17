"use client";
import type { SimulationResult as Result } from "@/core/simulation";
import { fromBaseUnits } from "@/utils/amount";
import { CopyEvidence } from "./copy-evidence";
import type { TransactionIntelligenceReport } from "@/core/analysis";
import { IntelligencePanel } from "@/components/analysis/intelligence-panel";
export function SimulationResult({
  result,
  originalXdr,
  intelligence,
  securityReviewed = false,
}: {
  result: Result;
  originalXdr: string;
  intelligence?: TransactionIntelligenceReport | null;
  securityReviewed?: boolean;
}) {
  return (
    <section className="simulation-result" aria-labelledby="simulation-title">
      <div className="simulation-heading">
        <h2 id="simulation-title">Simulation results</h2>
        <span className="simulation-status">
          {result.status.replaceAll("_", " ")}
        </span>
      </div>
      {result.status === "SUCCESS" && (
        <p role="status">
          {securityReviewed
            ? "Simulation completed. See the separate bound security review above; simulation success alone is not a security verdict."
            : "Simulation completed. Security review has not run for this result. Use Simulate and Verify to request a separate review."}
        </p>
      )}
      {result.error && (
        <p className="inspector-error" role="alert">
          {result.error.code}: {result.error.message} {result.error.action}
        </p>
      )}
      {result.preparationError && (
        <p className="inspector-error" role="alert">
          {result.preparationError.code}: {result.preparationError.message}
        </p>
      )}
      <dl className="transaction-summary">
        {result.transaction && (
          <>
            <div>
              <dt>Recipient declared in XDR</dt>
              <dd>{result.transaction.recipient}</dd>
            </div>
            <div>
              <dt>Declared transfer amount</dt>
              <dd>
                {fromBaseUnits(result.transaction.amount, 7)} XLM ·{" "}
                {result.transaction.amount} base units
              </dd>
            </div>
            <div>
              <dt>Asset contract</dt>
              <dd>{result.transaction.contractId}</dd>
            </div>
          </>
        )}
        <div>
          <dt>Simulation status / ledger</dt>
          <dd>
            {result.status} · {result.ledger ?? "unavailable"}
          </dd>
        </div>
        <div>
          <dt>Preliminary transaction fee</dt>
          <dd>
            {result.fees.preliminary ?? "unavailable"} stroops{" "}
            {result.fees.preliminaryXlm &&
              `· ${result.fees.preliminaryXlm} XLM`}
          </dd>
        </div>
        <div>
          <dt>Simulated minimum resource fee</dt>
          <dd>
            {result.fees.minimumResource ?? "unavailable"} stroops{" "}
            {result.fees.minimumResourceXlm &&
              `· ${result.fees.minimumResourceXlm} XLM`}
          </dd>
        </div>
        <div>
          <dt>Prepared total fee estimate</dt>
          <dd>
            {result.fees.prepared ?? "unavailable"} stroops{" "}
            {result.fees.preparedXlm && `· ${result.fees.preparedXlm} XLM`}
          </dd>
        </div>
        <div>
          <dt>Requested authorization entries</dt>
          <dd>
            {result.evidence.authorizations?.length ?? "unavailable"} · not
            verified as granted
          </dd>
        </div>
        <div>
          <dt>Diagnostic events</dt>
          <dd>
            {result.evidence.diagnostics?.length ?? "unavailable"} · untrusted
            evidence
          </dd>
        </div>
        <div>
          <dt>Ledger state-change evidence</dt>
          <dd>
            {result.evidence.stateChanges === null
              ? "unavailable"
              : `${result.evidence.stateChanges.length} entries`}
          </dd>
        </div>
        <div>
          <dt>Contract return value</dt>
          <dd>
            {result.evidence.returnValue
              ? JSON.stringify(result.evidence.returnValue)
              : "unavailable"}
          </dd>
        </div>
        <div>
          <dt>Original Testnet hash</dt>
          <dd>{result.originalHash ?? "unavailable"}</dd>
        </div>
        <div>
          <dt>Prepared unsigned hash</dt>
          <dd>{result.prepared?.hash ?? "unavailable"}</dd>
        </div>
        <div>
          <dt>Expires / evidence freshness deadline</dt>
          <dd>
            {result.expiresAt ?? "unavailable"}
            <br />
            {result.validUntil ?? "unavailable"}
          </dd>
        </div>
      </dl>
      <p>
        {result.prepared
          ? "Prepared unsigned transaction available. It requires future security review before any signing."
          : "Prepared unsigned transaction unavailable. No signing or submission is enabled."}
      </p>
      {intelligence && (
        <IntelligencePanel
          report={intelligence}
          securityReviewed={securityReviewed}
          simulation={result}
          originalXdr={originalXdr}
        />
      )}
      <CopyEvidence label="Copy unsigned XDR" value={originalXdr} />
      {result.prepared && (
        <CopyEvidence
          label="Copy prepared unsigned XDR"
          value={result.prepared.unsignedXdr}
        />
      )}
      <CopyEvidence
        label="Copy simulation JSON"
        value={JSON.stringify(result, null, 2)}
      />
      <details>
        <summary>Original unsigned transaction XDR</summary>
        <pre tabIndex={0}>{originalXdr}</pre>
      </details>
      {result.prepared && (
        <details>
          <summary>Prepared unsigned XDR and assembly changes</summary>
          <ul>
            {result.prepared.changes.map((change) => (
              <li key={change}>{change}</li>
            ))}
          </ul>
          <pre tabIndex={0}>{result.prepared.unsignedXdr}</pre>
        </details>
      )}
      <details>
        <summary>Authorization, diagnostic, return and ledger evidence</summary>
        <pre tabIndex={0}>{JSON.stringify(result.evidence, null, 2)}</pre>
      </details>
      <h3>Coverage and limitations</h3>
      <ul>
        {result.limitations.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p>
        {securityReviewed
          ? "The simulation stage is non-executing. Its separate bound security report is shown above."
          : "Security analysis: not run. Intent comparison: not run. Simulation is non-executing."}
      </p>
    </section>
  );
}
