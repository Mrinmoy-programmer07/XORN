"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { apiRequest } from "@/lib/api-client";
import { Copy, ScanLine, Info } from "lucide-react";
import { GlassPanel } from "@/components/ui/glass-panel";
import type { DecodedTransaction } from "@/core/transaction";
import { useSecurityAnalysis } from "@/hooks/use-security-analysis";
import { SecurityReportPanel } from "@/components/security/security-report";
import {
  IndependentIntentFields,
  useManualIntent,
} from "@/components/security/independent-intent";
import { useSimulation } from "@/hooks/use-simulation";
import { SimulationResult } from "@/components/transactions/simulation-result";
import { decodeTransaction } from "@/core/stellar/decoder";

interface DecodeResponse {
  transaction: DecodedTransaction;
  warnings: string[];
  coverage: DecodedTransaction["coverage"];
  simulation?: { eligible: boolean; reason: string | null };
}
export function TransactionInspector() {
  const security = useSecurityAnalysis();
  const expectations = useManualIntent(security.invalidate);
  const [reviewedAccount, setReviewedAccount] = useState("");
  const simulation = useSimulation({
    intelligence: true,
    reviewedAccount: reviewedAccount || undefined,
  });
  const [input, setInput] = useState("");
  const [playgroundSource, setPlaygroundSource] = useState(false);
  useEffect(() => {
    let mounted = true;
    // Browser storage is read after hydration; Strict Mode cleanup cannot consume
    // a handoff before the surviving effect receives it.
    queueMicrotask(() => {
      if (
        !mounted ||
        new URLSearchParams(window.location.search).get("source") !==
          "playground"
      )
        return;
      try {
        const stored = sessionStorage.getItem("xorn.inspector.handoff");
        sessionStorage.removeItem("xorn.inspector.handoff");
        if (!stored || stored.length > 92000) return;
        const handoff = z
          .strictObject({
            origin: z.literal("PLAYGROUND"),
            network: z.literal("TESTNET"),
            xdr: z.string().max(91480),
          })
          .parse(JSON.parse(stored));
        const decoded = decodeTransaction(handoff.xdr, "TESTNET");
        if (decoded.signatures.present) return;
        setInput(handoff.xdr);
        setPlaygroundSource(true);
      } catch {
        /* Invalid or unavailable handoff never authorizes anything. */
      }
    });
    return () => {
      mounted = false;
    };
  }, []);
  const [result, setResult] = useState<DecodeResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  function invalidate() {
    simulation.invalidate();
    security.invalidate();
    active.current?.abort();
    active.current = null;
    setLoading(false);
    setResult(null);
    setError("");
    setCopyStatus("");
  }
  async function decode(event: FormEvent) {
    event.preventDefault();
    invalidate();
    if (!input.trim()) {
      setError("Paste a Base64 transaction envelope before decoding.");
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    setLoading(true);
    try {
      const body = await apiRequest(
        "/api/stellar/decode",
        z.custom<DecodeResponse>((v) => {
          const value = v as DecodeResponse | null;
          return (
            !!value?.transaction?.hash &&
            Array.isArray(value.transaction.operations) &&
            Array.isArray(value.warnings)
          );
        }),
        { body: { xdr: input, network: "TESTNET" }, signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      setResult(body);
    } catch (failure) {
      if (!controller.signal.aborted)
        setError(
          failure instanceof Error
            ? failure.message
            : "The decoding request failed. Try again.",
        );
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
        active.current = null;
      }
    }
  }
  async function copy() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(result, null, 2));
      setCopyStatus("Decoded JSON copied.");
    } catch {
      setCopyStatus(
        "Copy unavailable. Select the JSON below and copy it manually.",
      );
    }
  }
  return (
    <div className="inspector-workspace">
      {playgroundSource && (
        <p role="status">
          Unsigned Playground example loaded. Inspector remains inspection-only.
          Decode or simulate explicitly; no approval or execution eligibility
          was transferred.
        </p>
      )}
      <GlassPanel className="inspection-boundary">
        <Info size={22} aria-hidden="true" />
        <p>
          <strong>Structural inspection only.</strong> Decode declared
          transaction contents without a wallet. Supported unsigned native XLM
          SAC transfers can also be simulated on Testnet. Supported movement and
          authorization evidence follows simulation. Separate security analysis
          compares independently entered expectations when supplied. Decoding is
          not a safety verdict. No signing or submission is available.
        </p>
      </GlassPanel>
      <form onSubmit={decode} className="inspector-form" aria-busy={loading}>
        <div className="inspector-form-heading">
          <label htmlFor="envelope-xdr">Transaction envelope XDR</label>
          <span className="network-label">Testnet context</span>
        </div>
        <p id="xdr-help">
          Paste Base64 XDR, including line breaks if needed. The selected
          network determines hashing; unsigned XDR does not prove a network.
          Input is processed for this request and is not intentionally logged or
          stored by XORN.
        </p>
        <textarea
          id="envelope-xdr"
          name="xdr"
          value={input}
          onChange={(event) => {
            invalidate();
            setInput(event.target.value);
          }}
          rows={8}
          spellCheck={false}
          autoComplete="off"
          maxLength={91480}
          aria-describedby={error ? "xdr-help xdr-error" : "xdr-help"}
          aria-invalid={Boolean(error)}
          placeholder="Paste a Base64 transaction envelope"
        />
        {error && (
          <p id="xdr-error" className="inspector-error" role="alert">
            {error}
          </p>
        )}
        <label htmlFor="reviewed-account">
          Reviewed public account (optional)
        </label>
        <input
          id="reviewed-account"
          className="reviewed-account-input"
          value={reviewedAccount}
          maxLength={56}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => {
            simulation.invalidate();
            security.invalidate();
            setReviewedAccount(event.target.value);
          }}
          aria-describedby="reviewed-account-help"
        />
        <p id="reviewed-account-help">
          Defaults to the transaction source. A supplied public account does not
          establish ownership.
        </p>
        <div className="inspector-actions">
          <button type="submit" disabled={loading || simulation.loading}>
            <ScanLine size={17} aria-hidden="true" />
            {loading ? "Decoding…" : "Decode Transaction"}
          </button>
          <button
            type="button"
            disabled={
              loading || simulation.loading || !result?.simulation?.eligible
            }
            onClick={() => {
              security.invalidate();
              void simulation.run(input, result?.transaction.hash);
            }}
          >
            {simulation.loading ? "Simulating..." : "Simulate Transaction"}
          </button>
          <button
            type="button"
            onClick={() => {
              invalidate();
              setInput("");
            }}
            disabled={!input && !result && !loading}
          >
            Clear input
          </button>
          <span role="status">
            {loading
              ? "Decoding transaction structure…"
              : result
                ? "Structure decoded. Separately requested security review appears below."
                : ""}
          </span>
        </div>
      </form>
      <IndependentIntentFields
        value={expectations.fields}
        update={expectations.update}
      />
      <div className="inspector-actions">
        <button
          type="button"
          disabled={
            loading || simulation.loading || security.loading || !result
          }
          onClick={() => {
            simulation.invalidate();
            void security.run({
              xdr: input,
              expectedHash: result!.transaction.hash,
              intent: expectations.snapshot(),
              reviewedAccount: reviewedAccount || undefined,
            });
          }}
        >
          {security.loading
            ? "Verifying..."
            : expectations.fields.enabled
              ? "Simulate and Verify"
              : "Analyze Security"}
        </button>
      </div>
      {security.error && (
        <p className="inspector-error" role="alert">
          {security.error}
        </p>
      )}
      {security.response && (
        <>
          <SecurityReportPanel
            report={security.response.security}
            inspectionOnly
          />
          <SimulationResult
            result={security.response.intelligence.simulation}
            intelligence={security.response.intelligence.report}
            originalXdr={input}
            securityReviewed
          />
        </>
      )}
      <p className="simulation-eligibility">
        {result?.simulation?.eligible
          ? "Unsigned direct native XLM SAC transfer eligible for Testnet simulation. No wallet is required."
          : (result?.simulation?.reason ??
            "Decode first to check unsigned Soroban simulation eligibility. Signed and classic-only envelopes remain inspectable.")}
      </p>
      {simulation.error && (
        <p className="inspector-error" role="alert">
          {simulation.error}
        </p>
      )}
      {simulation.result && (
        <SimulationResult
          result={simulation.result}
          intelligence={simulation.report}
          originalXdr={input}
        />
      )}
      {result && (
        <section className="inspection-result" aria-labelledby="decoded-title">
          <div className="inspector-result-heading">
            <h2 id="decoded-title">Decoded transaction</h2>
            <button type="button" onClick={copy}>
              <Copy size={16} aria-hidden="true" />
              Copy decoded JSON
            </button>
          </div>
          <p role="status">{copyStatus}</p>
          <dl className="transaction-summary">
            <div>
              <dt>Source account</dt>
              <dd>{result.transaction.sourceAccount}</dd>
            </div>
            <div>
              <dt>Sequence</dt>
              <dd>{result.transaction.sequence}</dd>
            </div>
            <div>
              <dt>Fee (total bid)</dt>
              <dd>
                {result.transaction.feeXlm} XLM · {result.transaction.fee}{" "}
                stroops
              </dd>
            </div>
            <div>
              <dt>Network context</dt>
              <dd>{result.transaction.network} · supplied by caller</dd>
            </div>
            <div>
              <dt>Transaction hash</dt>
              <dd>{result.transaction.hash}</dd>
            </div>
            <div>
              <dt>Envelope signatures</dt>
              <dd>
                {result.transaction.signatures.count} present · not verified
              </dd>
            </div>
          </dl>
          <h3>Operations ({result.transaction.operationCount})</h3>
          <ol className="inspection-operations">
            {result.transaction.operations.map((operation) => (
              <li key={operation.index}>
                <strong>
                  {operation.index + 1}. {operation.operationType}
                </strong>
                <p>
                  Source:{" "}
                  {operation.sourceAccount ??
                    `${result.transaction.sourceAccount} (transaction source)`}
                </p>
                {operation.kind === "PAYMENT" && (
                  <>
                    <p>Recipient: {operation.destination}</p>
                    <p>
                      Declared amount: {operation.amount} base units ·{" "}
                      {operation.asset.kind === "NATIVE"
                        ? "XLM (7 decimals)"
                        : operation.asset.kind === "CLASSIC"
                          ? `${operation.asset.code} · issuer ${operation.asset.issuer}`
                          : operation.asset.contractId}
                    </p>
                  </>
                )}
                {operation.kind === "CONTRACT_INVOCATION" && (
                  <>
                    <p>Contract: {operation.contractId}</p>
                    <p>Function: {operation.functionName}</p>
                  </>
                )}
                {operation.kind === "UNSUPPORTED" && (
                  <p className="inspector-warning">
                    Unsupported operation: {operation.reason}
                  </p>
                )}
                {operation.kind === "INVOKE_HOST_FUNCTION" && (
                  <p className="inspector-warning">
                    Host function retained; its semantics are unsupported.
                  </p>
                )}
                <details>
                  <summary>Operation details and raw XDR</summary>
                  <pre>{JSON.stringify(operation, null, 2)}</pre>
                </details>
              </li>
            ))}
          </ol>
          <div className="inspection-warnings">
            <h3>Coverage and limits</h3>
            <p>
              {result.coverage.supportedOperations} supported ·{" "}
              {result.coverage.unsupportedOperations} unsupported. This is the
              structural record; simulation evidence is shown separately.
              Security analysis: not run.
            </p>
            {result.coverage.unsupportedValues > 0 && (
              <p>
                {result.coverage.unsupportedValues} Soroban argument value(s)
                uninterpreted. Raw evidence is retained.
              </p>
            )}
            <ul>
              {result.warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </div>
          <details>
            <summary>Complete decoded JSON</summary>
            <pre tabIndex={0}>{JSON.stringify(result, null, 2)}</pre>
          </details>
        </section>
      )}
    </div>
  );
}
