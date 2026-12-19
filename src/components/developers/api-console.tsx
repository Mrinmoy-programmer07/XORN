"use client";
import { useEffect, useRef, useState } from "react";
import {
  XornClient,
  XornError,
  analyzeRequestSchema,
  decodeRequestSchema,
} from "@xorn/sdk";
import {
  developerEndpoints,
  type DeveloperEndpoint,
} from "@/core/api/developer-docs";
import { apiRequest } from "@/lib/api-client";
import { playgroundResultSchema } from "@/core/playground/transport";
import { CopyEvidence } from "@/components/transactions/copy-evidence";
export function ApiConsole() {
  const [endpoint, setEndpoint] = useState<DeveloperEndpoint>("health");
  const [xdr, setXdr] = useState("");
  const [intent, setIntent] = useState("");
  const [policy, setPolicy] = useState("{}");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [output, setOutput] = useState<unknown>(null);
  const [status, setStatus] = useState<number | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [examples, setExamples] = useState<{
    sdk: string;
    fetch: string;
    curl: string;
  } | null>(null);
  const active = useRef<AbortController | null>(null),
    heading = useRef<HTMLHeadingElement | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => {
    if (output) {
      heading.current?.focus();
      heading.current?.scrollIntoView?.({ block: "start" });
    }
  }, [output]);
  function clear() {
    setOutput(null);
    setError("");
    setStatus(null);
    setDuration(null);
    setExamples(null);
    setNotice("");
  }
  function requestBody() {
    if (endpoint === "health" || endpoint === "capabilities") return undefined;
    const base = { network: "TESTNET" as const, xdr };
    if (endpoint !== "analyze") return decodeRequestSchema.parse(base);
    if (intent.length > 16384 || policy.length > 16384)
      throw new Error("Intent or policy is too large.");
    return analyzeRequestSchema.parse({
      ...base,
      intent: JSON.parse(intent),
      policy: JSON.parse(policy),
    });
  }
  async function execute() {
    if (active.current) return;
    clear();
    let body: ReturnType<typeof requestBody>;
    try {
      body = requestBody();
    } catch {
      setError(
        "Use bounded Base64 XDR and valid independent intent/policy JSON matching the documented schemas.",
      );
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    const start = performance.now();
    const origin = window.location.origin,
      route = developerEndpoints.find((e) => e.id === endpoint)!;
    const method = endpoint === "capabilities" ? "getCapabilities" : endpoint;
    setExamples({
      sdk: `const client = new XornClient({ baseUrl: ${JSON.stringify(origin)}, network: "TESTNET" });\nconst result = await client.${method}(${body === undefined ? "" : JSON.stringify(body, null, 2)});`,
      fetch: `const response = await fetch(${JSON.stringify(route.path)}, { method: "${route.method}"${body ? `, headers: { "Content-Type": "application/json" }, body: JSON.stringify(${JSON.stringify(body, null, 2)})` : ""} });\nconst envelope = await response.json();`,
      curl: `curl '${origin}${route.path}'${body ? ` -H 'Content-Type: application/json' --data '${JSON.stringify(body)}'` : ""}`,
    });
    try {
      const client = new XornClient({
        baseUrl: origin,
        timeoutMs: 120000,
        fetch: async (...args) => {
          const response = await fetch(...args);
          if (!controller.signal.aborted) setStatus(response.status);
          return response;
        },
      });
      const options = { signal: controller.signal };
      const value =
        endpoint === "health"
          ? await client.health(options)
          : endpoint === "capabilities"
            ? await client.getCapabilities(options)
            : endpoint === "decode"
              ? await client.decode(body!, options)
              : endpoint === "simulate"
                ? await client.simulate(body!, options)
                : await client.analyze(
                    body as Parameters<XornClient["analyze"]>[0],
                    options,
                  );
      if (!controller.signal.aborted) setOutput(value);
    } catch (e) {
      if (!controller.signal.aborted) {
        setError(
          e instanceof XornError
            ? `${e.code}: ${e.message}`
            : "Request failed.",
        );
        if (e instanceof XornError) {
          setStatus(e.status ?? null);
          setOutput({
            code: e.code,
            message: e.message,
            status: e.status,
            requestId: e.requestId,
            retryable: e.retryable,
            serverCode: e.serverCode,
          });
        }
      }
    } finally {
      if (active.current === controller) {
        setDuration(Math.round(performance.now() - start));
        setPending(false);
        active.current = null;
      }
    }
  }
  async function sample() {
    if (active.current) return;
    clear();
    const controller = new AbortController();
    active.current = controller;
    setPending(true);
    try {
      const value = await apiRequest(
        "/api/playground/run",
        playgroundResultSchema,
        {
          body: { scenarioId: "legitimate-payment" },
          signal: controller.signal,
          timeoutMs: 120000,
        },
      );
      if (!controller.signal.aborted) {
        setXdr(value.xdr);
        setIntent(JSON.stringify(value.intent, null, 2));
        setEndpoint("analyze");
        setNotice(
          "Fresh unsigned Testnet sample and independent preset intent loaded. This used the controlled Playground simulation. Execute a separate SDK request to obtain console results.",
        );
      }
    } catch (e) {
      if (!controller.signal.aborted)
        setError(
          e instanceof Error
            ? e.message
            : "Controlled Testnet sample unavailable. Supply your own unsigned XDR and independent intent.",
        );
    } finally {
      if (active.current === controller) {
        setPending(false);
        active.current = null;
      }
    }
  }
  return (
    <section className="developer-console" aria-labelledby="api-console-title">
      <h2 id="api-console-title">Try the analysis API</h2>
      <p>
        Same-origin XORN endpoints only. No wallet, signing, submission or
        execution approval. Results appear only after a real request.
      </p>
      <fieldset disabled={pending} className="developer-fields">
        <legend>Read-only request</legend>
        <label htmlFor="developer-endpoint">API endpoint</label>
        <select
          id="developer-endpoint"
          value={endpoint}
          onChange={(e) => {
            setEndpoint(e.target.value as DeveloperEndpoint);
            clear();
          }}
        >
          {developerEndpoints.map((e) => (
            <option key={e.id} value={e.id}>
              {e.method} {e.path}
            </option>
          ))}
        </select>
        {endpoint !== "health" && endpoint !== "capabilities" && (
          <>
            <label htmlFor="developer-xdr">Unsigned transaction XDR</label>
            <textarea
              id="developer-xdr"
              rows={5}
              value={xdr}
              maxLength={87384}
              spellCheck={false}
              onChange={(e) => {
                setXdr(e.target.value);
                clear();
              }}
            />
          </>
        )}
        {endpoint === "analyze" && (
          <div className="developer-json-fields">
            <div>
              <label htmlFor="developer-intent">
                Independent transaction intent JSON
              </label>
              <textarea
                id="developer-intent"
                rows={14}
                maxLength={16384}
                value={intent}
                spellCheck={false}
                onChange={(e) => {
                  setIntent(e.target.value);
                  clear();
                }}
              />
            </div>
            <div>
              <label htmlFor="developer-policy">
                Restrictive security policy JSON
              </label>
              <textarea
                id="developer-policy"
                rows={14}
                maxLength={16384}
                value={policy}
                spellCheck={false}
                onChange={(e) => {
                  setPolicy(e.target.value);
                  clear();
                }}
              />
            </div>
          </div>
        )}
        <div className="actions">
          <button
            type="button"
            className="wallet-action"
            onClick={() => void execute()}
          >
            {pending ? "Request in progress…" : "Execute read-only request"}
          </button>
          <button
            type="button"
            className="wallet-text-action"
            onClick={() => void sample()}
          >
            Generate controlled Testnet sample
          </button>
        </div>
      </fieldset>
      <p role="status">
        {pending
          ? "Waiting for the real read-only service. No automatic retry or sample response."
          : notice}
      </p>
      {error && (
        <p className="inspector-error" role="alert">
          {error}
        </p>
      )}
      {duration !== null && (
        <p>
          HTTP status: {status ?? "not received"} · Measured request duration:{" "}
          {duration} ms
        </p>
      )}
      {output !== null && (
        <section>
          <h3 tabIndex={-1} ref={heading}>
            Structured response JSON
          </h3>
          <CopyEvidence
            label="Copy response JSON"
            value={JSON.stringify(output, null, 2)}
          />
          <pre>{JSON.stringify(output, null, 2)}</pre>
        </section>
      )}
      {examples && (
        <details>
          <summary>Copy SDK, fetch and cURL requests</summary>
          {Object.entries(examples).map(([name, value]) => (
            <div key={name}>
              <h3>{name}</h3>
              <CopyEvidence label={`Copy ${name} example`} value={value} />
              <pre>{value}</pre>
            </div>
          ))}
        </details>
      )}
    </section>
  );
}
