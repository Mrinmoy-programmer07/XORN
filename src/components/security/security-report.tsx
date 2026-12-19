"use client";
import type { SecurityReport as Report } from "@/core/security";
import { CopyEvidence } from "@/components/transactions/copy-evidence";
import { fromAggregateBaseUnits } from "@/utils/amount";
export function SecurityReportPanel({
  report: r,
  inspectionOnly = false,
  inspectionLabel = "Inspector",
  eligible,
}: {
  report: Report;
  inspectionOnly?: boolean;
  inspectionLabel?: string;
  eligible?: boolean;
}) {
  const status =
    r.verdict === "NO_FLAGS"
      ? "complete"
      : r.verdict === "HIGH_RISK" || r.verdict === "SIMULATION_FAILED"
        ? "blocked"
        : "incomplete";
  const gross = r.assetMovements
    .filter((m) => m.from === r.reviewedSourceAccount)
    .reduce((n, m) => n + BigInt(m.amount), 0n)
    .toString();
  return (
    <section
      className="security-report"
      aria-labelledby="security-report-title"
    >
      <div className={`security-verdict security-${status}`} role="status">
        <h2 id="security-report-title">Security review</h2>
        <strong>{r.verdict.replaceAll("_", " ")}</strong>
        <p>{r.verdictLabel}</p>
        <p>
          {r.intent
            ? "Compared with independently supplied expectations."
            : "Observational analysis. Independent intent was not supplied."}
        </p>
        <p>
          {inspectionOnly
            ? `${inspectionLabel} is inspection-only. No execution authorization is issued.`
            : (eligible ?? r.eligibility.eligibleForSigningReview)
              ? "Eligible for separately approved signing within the supported scope. Fresh server and wallet checks are still required."
              : "Blocked from signing review. Resolve the reasons below and reanalyze."}
        </p>
        <p>No verdict guarantees safety or future execution.</p>
      </div>
      <section aria-labelledby="intent-comparison-title">
        <h3 id="intent-comparison-title">Expected and observed behavior</h3>
        <dl className="transaction-summary">
          <div>
            <dt>Expected amount / maximum gross outflow</dt>
            <dd>
              {r.intent
                ? `${r.intent.expectedAmount} / ${r.intent.maximumOutflow} base units`
                : "Not independently declared"}
            </dd>
          </div>
          <div>
            <dt>Supported gross outflow</dt>
            <dd>
              {r.rules.find((x) => x.ruleId === "XORN-001")?.outcome ===
              "INCONCLUSIVE"
                ? "Unknown; essential evidence is incomplete"
                : `${fromAggregateBaseUnits(gross, 7)} XLM (${gross} base units)`}
            </dd>
          </div>
          <div>
            <dt>Expected recipients</dt>
            <dd>
              {r.intent?.expectedRecipients.join(", ") ??
                "Not independently declared"}
            </dd>
          </div>
          <div>
            <dt>Supported observed recipients</dt>
            <dd>
              {[
                ...new Set(
                  r.assetMovements
                    .filter((m) => m.from === r.reviewedSourceAccount)
                    .map((m) => m.to),
                ),
              ].join(", ") || "Unknown; no supported effect evidence"}
            </dd>
          </div>
          <div>
            <dt>Fee limit and prepared bid (stroops)</dt>
            <dd>
              {r.intent?.maximumFee ?? "Not declared"} /{" "}
              {r.rules.find((x) => x.ruleId === "XORN-007")?.observed}
            </dd>
          </div>
          <div>
            <dt>Review expires</dt>
            <dd>
              <time dateTime={r.expiresAt ?? undefined}>
                {r.expiresAt ?? "No validity window"}
              </time>
            </dd>
          </div>
        </dl>
      </section>
      {r.blockingReasons.length > 0 && (
        <section>
          <h3>Blocking reasons</h3>
          <ul>
            {r.blockingReasons.map((v) => (
              <li key={v}>{v}</li>
            ))}
          </ul>
          <h3>Required actions</h3>
          <ul>
            {r.eligibility.requiredActions.map((v) => (
              <li key={v}>{v}</li>
            ))}
          </ul>
        </section>
      )}
      <section aria-labelledby="security-findings-title">
        <h3 id="security-findings-title">Security findings</h3>
        {r.findings.length === 0 ? (
          <p>
            No applicable rule produced a finding within the recorded scope.
          </p>
        ) : (
          r.findings.map((f) => (
            <details
              key={f.id}
              className={
                f.severity === "HIGH" || f.severity === "CRITICAL"
                  ? "security-finding-high"
                  : "security-finding"
              }
            >
              <summary>
                {f.ruleId} · {f.severity} · {f.outcome} · {f.title}
              </summary>
              <p>{f.explanation}</p>
              <p>Expected: {f.expectedBehavior}</p>
              <p>Observed: {f.observedBehavior}</p>
              <p>Action: {f.recommendedAction}</p>
              <p>{f.blocking ? "Blocking" : "Informational"}</p>
              {f.evidence.map((id) => (
                <a key={id} href={`#evidence-${id}`}>
                  Supporting evidence: {id}
                </a>
              ))}
            </details>
          ))
        )}
      </section>
      <details>
        <summary>All rule evaluations</summary>
        <div
          className="analysis-table-scroll"
          role="region"
          aria-label="Security rule evaluations"
          tabIndex={0}
        >
          <table>
            <caption>
              Deterministic rule outcomes; PASS applies only to each stated
              check.
            </caption>
            <thead>
              <tr>
                <th scope="col">Rule</th>
                <th scope="col">Outcome</th>
                <th scope="col">Expected / observed</th>
              </tr>
            </thead>
            <tbody>
              {r.rules.map((rule) => (
                <tr key={rule.ruleId}>
                  <th scope="row">
                    {rule.ruleId}
                    <br />
                    {rule.name}
                  </th>
                  <td>
                    {rule.outcome}
                    <br />
                    {rule.severity}
                  </td>
                  <td>
                    {rule.expected}
                    <br />
                    {rule.observed}
                    <p>{rule.reason}</p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <details>
        <summary>Review integrity and limitations</summary>
        <dl className="transaction-summary">
          <div>
            <dt>Original / simulated hash</dt>
            <dd>
              {r.originalTransactionHash}
              <br />
              {r.simulatedTransactionHash ?? "Not simulated"}
            </dd>
          </div>
          <div>
            <dt>Prepared hash for future signing review</dt>
            <dd>{r.preparedTransactionHash ?? "Unavailable"}</dd>
          </div>
          <div>
            <dt>Intent / policy fingerprint</dt>
            <dd>
              {r.intentFingerprint ?? "No independent intent"}
              <br />
              {r.policyFingerprint}
            </dd>
          </div>
          <div>
            <dt>Report fingerprint / engine / rules</dt>
            <dd>
              {r.id}
              <br />
              {r.engineVersion} / {r.ruleSetVersion}
            </dd>
          </div>
        </dl>
        <ul>
          {r.limitations.map((v) => (
            <li key={v}>{v}</li>
          ))}
        </ul>
      </details>
      <details>
        <summary>Security context evidence</summary>
        {r.evidence
          .filter((e) => e.id.startsWith("security:"))
          .map((e) => (
            <section key={e.id} id={`evidence-${e.id}`}>
              <h3>{e.type.replaceAll("_", " ")}</h3>
              <p>{e.description}</p>
              <p>
                Path: {e.path}; simulation{" "}
                {e.sourceSimulationId ?? "unavailable"}; ledger{" "}
                {e.ledger ?? "unavailable"}.
              </p>
            </section>
          ))}
      </details>
      <CopyEvidence
        label="Copy security report JSON"
        value={JSON.stringify(r, null, 2)}
      />
      <button
        type="button"
        onClick={() => {
          const url = URL.createObjectURL(
              new Blob([JSON.stringify(r, null, 2)], {
                type: "application/json",
              }),
            ),
            a = document.createElement("a");
          a.href = url;
          a.download = `xorn-review-${r.id.slice(0, 12)}.json`;
          a.click();
          URL.revokeObjectURL(url);
        }}
      >
        Download security report JSON
      </button>
    </section>
  );
}
