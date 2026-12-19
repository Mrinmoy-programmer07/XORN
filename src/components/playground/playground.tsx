"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { FlaskConical, ArrowRight, RefreshCw, Download } from "lucide-react";
import { apiRequest } from "@/lib/api-client";
import { scenarios, type ScenarioId } from "@/core/playground/registry";
import {
  playgroundResultSchema,
  scenarioListSchema,
  type PlaygroundView,
} from "@/core/playground/transport";
import { SecurityReportPanel } from "@/components/security/security-report";
import { SimulationResult } from "@/components/transactions/simulation-result";
import { CopyEvidence } from "@/components/transactions/copy-evidence";

export function Playground() {
  const [selected, setSelected] = useState<ScenarioId>("legitimate-payment");
  const [catalog, setCatalog] = useState<ReturnType<
    typeof scenarioListSchema.parse
  > | null>(null);
  const [result, setResult] = useState<PlaygroundView | null>(null);
  const [error, setError] = useState("");
  const [catalogError, setCatalogError] = useState("");
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState("");
  const active = useRef<AbortController | null>(null);
  const resultHeading = useRef<HTMLHeadingElement | null>(null);
  useEffect(() => {
    if (result) {
      resultHeading.current?.focus();
      resultHeading.current?.scrollIntoView?.({ block: "start" });
    }
  }, [result]);
  useEffect(() => {
    const controller = new AbortController();
    void apiRequest("/api/playground/scenarios", scenarioListSchema, {
      signal: controller.signal,
    })
      .then((value) => {
        if (!controller.signal.aborted) {
          setCatalog(value);
          setCatalogLoading(false);
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) {
          setCatalogLoading(false);
          setCatalogError(
            e instanceof Error
              ? e.message
              : "Scenario configuration unavailable.",
          );
        }
      });
    return () => {
      controller.abort();
      active.current?.abort();
    };
  }, [catalogAttempt]);
  const scenario = scenarios.find((s) => s.id === selected)!;
  const available = catalog?.scenarios.find((s) => s.id === selected);
  async function run() {
    if (active.current || !available?.available) return;
    const controller = new AbortController();
    active.current = controller;
    setRunning(true);
    setResult(null);
    setError("");
    setNotice("");
    try {
      const response = await apiRequest(
        "/api/playground/run",
        playgroundResultSchema,
        {
          body: { scenarioId: selected, evidenceMode: "LIVE_TESTNET" },
          signal: controller.signal,
          timeoutMs: 120000,
        },
      );
      if (!controller.signal.aborted) setResult(response);
    } catch (e) {
      if (!controller.signal.aborted)
        setError(
          e instanceof Error
            ? e.message
            : "The live scenario could not complete. No fallback evidence was used.",
        );
    } finally {
      if (!controller.signal.aborted) {
        active.current = null;
        setRunning(false);
      }
    }
  }
  function handoff(event: React.MouseEvent<HTMLAnchorElement>) {
    if (!result) return;
    try {
      sessionStorage.setItem(
        "xorn.inspector.handoff",
        JSON.stringify({
          origin: "PLAYGROUND",
          network: "TESTNET",
          xdr: result.xdr,
        }),
      );
    } catch {
      event.preventDefault();
      setNotice(
        "Inspector handoff unavailable. Copy the unsigned XDR from raw evidence and paste it in Inspector.",
      );
    }
  }
  function download() {
    if (!result) return;
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(result, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `xorn-playground-${result.scenarioId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <div className="page-content playground-workspace">
      <div className="playground-title">
        <FlaskConical aria-hidden="true" />
        <h1 className="page-title">Security Playground</h1>
      </div>
      <p className="page-description">
        Test transaction security with controlled Stellar Testnet scenarios.
      </p>
      <div className="playground-boundary">
        <strong>Simulation only · Stellar Testnet</strong>
        <p>
          No wallet connection required. No signing, submission or execution
          authorization. NO FLAGS never guarantees safety.
        </p>
      </div>
      <div className="playground-layout">
        <section
          aria-labelledby="scenario-list-title"
          className="playground-scenarios"
        >
          <h2 id="scenario-list-title">Choose a scenario</h2>
          {scenarios.map((s) => (
            <button
              key={s.id}
              type="button"
              className="playground-scenario"
              aria-pressed={selected === s.id}
              disabled={running}
              onClick={() => {
                setSelected(s.id);
                setResult(null);
                setError("");
                setNotice("");
              }}
            >
              <span className="playground-scenario-name">
                {s.title}
                <ArrowRight size={16} aria-hidden="true" />
              </span>
              <span>{s.description}</span>
              <small>
                {s.category} · Expected: {s.expected.replaceAll("_", " ")} ·{" "}
                {catalog
                  ? catalog.scenarios.find((a) => a.id === s.id)?.available
                    ? "Configured"
                    : "Unavailable"
                  : catalogLoading
                    ? "Checking configuration"
                    : "Configuration unavailable"}
              </small>
            </button>
          ))}
        </section>
        <section className="playground-run" aria-labelledby="scenario-title">
          <h2 id="scenario-title">{scenario.title}</h2>
          <p>{scenario.description}</p>
          <h3>Independent scenario intent</h3>
          <p>
            {selected === "failed-transaction"
              ? "The attempted amount is captured before construction, using a fresh public account total plus 1 XLM."
              : "10 XLM to configured recipient A; maximum outflow 10 XLM."}{" "}
            {selected === "unexpected-authorization"
              ? "No authorization actions are permitted by this restrictive declaration."
              : "Only one native SAC transfer authorization is permitted."}
          </p>
          {catalogLoading && <p role="status">Loading demo availability…</p>}
          {catalogError && (
            <div role="alert">
              <p className="inspector-error">
                Scenario configuration unavailable: {catalogError}
              </p>
              <button
                type="button"
                className="wallet-action"
                onClick={() => {
                  setCatalogLoading(true);
                  setCatalogError("");
                  setCatalogAttempt((n) => n + 1);
                }}
              >
                Retry scenario configuration
              </button>
            </div>
          )}
          {catalog && !available?.available && (
            <p role="status">
              {available?.unavailableReason} Configure the public demo accounts
              on the server; never enter credentials.
            </p>
          )}
          <button
            className="wallet-action"
            type="button"
            disabled={running || !available?.available}
            onClick={() => void run()}
          >
            {running
              ? "Running live Testnet analysis…"
              : result
                ? "Run again"
                : "Run live scenario"}
            <RefreshCw size={16} aria-hidden="true" />
          </button>
          <p>
            Expectations are recorded before construction, independently of the
            visitor’s wallet. Live evidence determines the actual verdict.
          </p>
          <p role="status" aria-live="polite">
            {running
              ? "Server construction and analysis are in progress. Stage completion will be shown only when the server returns evidence. No automatic retry or fallback."
              : notice}
          </p>
          {error && (
            <p className="inspector-error" role="alert">
              {error}
            </p>
          )}
          <details>
            <summary>Demo setup and evidence limits</summary>
            <p>
              The operator configures three public Testnet accounts and the
              verified native XLM SAC. Accounts must be funded manually. This
              service cannot fund or deploy. Configuration availability is
              checked again against the network during each run.
            </p>
            <p>
              Only LIVE TESTNET is available. Recorded evidence and fixtures are
              not silently substituted. Requested authorization is not a grant;
              this is not a complete internal execution trace.
            </p>
          </details>
        </section>
      </div>
      {result && (
        <section
          className="playground-evidence"
          aria-labelledby="actual-result-title"
        >
          <div className="playground-result-heading">
            <h2 id="actual-result-title" tabIndex={-1} ref={resultHeading}>
              Actual result: {result.comparison.actual.replaceAll("_", " ")}
            </h2>
            <strong>
              {result.comparison.match
                ? "Matches teaching target"
                : "Differs from teaching target"}
            </strong>
          </div>
          <p>
            LIVE TESTNET · {result.provenance.timestamp} · Ledger{" "}
            {result.provenance.ledger ?? "unavailable"} · RPC identity{" "}
            {result.provenance.rpcVerified ? "verified" : "unavailable"}
          </p>
          <p>
            Expected {result.comparison.expected.replaceAll("_", " ")}; actual{" "}
            {result.comparison.actual.replaceAll("_", " ")}.{" "}
            {result.comparison.expectedRuleIds.length > 0 &&
              `Expected failed rules: ${result.comparison.expectedRuleIds.join(", ")}.`}
          </p>
          <details>
            <summary>Completed pipeline and coverage</summary>
            <ol>
              {result.stages.map((stage) => (
                <li key={stage}>
                  {stage} — evaluated; inspect coverage below for evidence
                  limits.
                </li>
              ))}
            </ol>
          </details>
          {result.balanceObservation && (
            <p>
              Observed classic total: {result.balanceObservation.total} base
              units at {result.balanceObservation.timestamp}. Attempted:{" "}
              {result.balanceObservation.attempted} base units. This is a
              balance observation, not an interpretation of an opaque contract
              error.
            </p>
          )}
          {result.tampering && (
            <dl className="transaction-summary">
              <div>
                <dt>Original 10 XLM hash / baseline binding</dt>
                <dd>
                  {result.tampering.originalHash} /{" "}
                  {String(result.tampering.baselineValid)}
                </dd>
              </div>
              <div>
                <dt>Modified 100 XLM hash / modified binding</dt>
                <dd>
                  {result.tampering.modifiedHash} /{" "}
                  {String(result.tampering.modifiedValid)}
                </dd>
              </div>
              <div>
                <dt>Mechanism</dt>
                <dd>
                  Existing local consistency validator. No HMAC execution
                  artifact, authenticated approval or wallet request.
                </dd>
              </div>
            </dl>
          )}
          <SecurityReportPanel
            report={result.analysis.security}
            inspectionOnly
            inspectionLabel="Playground"
          />
          <SimulationResult
            result={result.analysis.intelligence.simulation}
            intelligence={result.analysis.intelligence.report}
            originalXdr={result.xdr}
            securityReviewed
          />
          <div className="actions">
            <Link
              href="/inspector?source=playground"
              className="wallet-action"
              onClick={handoff}
            >
              Open in Inspector
            </Link>
            <CopyEvidence
              value={JSON.stringify(result, null, 2)}
              label="Copy report JSON"
            />
            <button type="button" onClick={download}>
              <Download size={16} aria-hidden="true" />
              Download report JSON
            </button>
          </div>
          <p>
            Inspector receives only unsigned XDR, never approval or execution
            eligibility.
          </p>
          <details>
            <summary>Raw unsigned XDR and report JSON</summary>
            <CopyEvidence value={result.xdr} label="Copy unsigned XDR" />
            <pre>{JSON.stringify(result, null, 2)}</pre>
          </details>
          <ul>
            {result.limitations.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
