import { RegistryDeployment } from "@/components/registry/registry-deployment";
import type { Metadata } from "next";
import Link from "next/link";
import { ApiConsole } from "@/components/developers/api-console";
import { developerEndpoints } from "@/core/api/developer-docs";
import { developerCapabilities } from "@/server/developer-service";
export const metadata: Metadata = { title: "Developer Hub" };
export default function DevelopersPage() {
  const cap = developerCapabilities();
  return (
    <div className="page-content developer-hub">
      <h1 className="page-title">Developer Hub</h1>
      <p className="page-description">
        Bring Stellar Testnet evidence into your own transaction review flow.
      </p>
      <div className="playground-boundary">
        <strong>Read-only infrastructure / Stellar Testnet</strong>
        <p>
          One existing simulation and security engine. Public reports contain no
          execution authorization. NO_FLAGS never guarantees safety.
        </p>
      </div>
      <nav aria-label="Developer documentation" className="actions">
        <a href="#sdk-quickstart">Quickstart</a>
        <a href="#developer-reference">API reference</a>
        <a href="#developer-policy">Policies</a>
        <a href="#api-console-title">API console</a>
      </nav>
      <section id="sdk-quickstart">
        <h2>Use the local SDK</h2>
        <p>
          @xorn/sdk 0.1.0 is an unpublished MIT package. Build and pack it from
          this repository; no registry publication is implied.
        </p>
        <pre>{`npm ci
npm run sdk:build
npm run sdk:test
npm run sdk:pack
# In a separate application:
npm install /absolute/path/to/Stellar/.impeccable/review/xorn-sdk-0.1.0.tgz`}</pre>
        <pre>{`import { XornClient, XornError } from "@xorn/sdk";
const xorn = new XornClient({
  baseUrl: "http://localhost:3000",
  network: "TESTNET",
  timeoutMs: 45000
});
const capabilities = await xorn.getCapabilities();
const result = await xorn.analyze({
  xdr: unsignedXdr, network: "TESTNET",
  intent: independentlyDeclaredIntent,
  policy: { maximumFee: "100000" }
});
// Present result.report.verdict, findings and coverage.
// Analysis is advisory, never authorization to execute.`}</pre>
        <p>
          Modern Node.js 22+ and browsers with Fetch, AbortController and
          streams. No React, Next.js, Varial or Stellar SDK dependency is
          required by the package. Address shape checks are lightweight; backend
          checksum, network and transaction validation remain authoritative.
        </p>
      </section>
      <section id="developer-reference">
        <h2>Versioned API reference</h2>
        <p>
          Every endpoint returns apiVersion 1, schemaVersion 1.0, success,
          requestId and data or a structured error. Network is permanently
          TESTNET.
        </p>
        {developerEndpoints.map((e) => (
          <details key={e.id}>
            <summary>
              {e.method} <code>{e.path}</code>
            </summary>
            <p>{e.description}</p>
            <dl className="transaction-summary">
              <div>
                <dt>Request</dt>
                <dd>{e.request}</dd>
              </div>
              <div>
                <dt>Response data</dt>
                <dd>{e.response}</dd>
              </div>
              <div>
                <dt>Errors and outcomes</dt>
                <dd>{e.errors}</dd>
              </div>
            </dl>
            <p>
              Use the console to generate exact SDK, fetch and cURL examples for
              validated input.
            </p>
          </details>
        ))}
        <h3>Supported capabilities</h3>
        <p>
          Structural envelopeTypeTx decoding; full supported analysis covers one
          unsigned direct native XLM SAC transfer. Financial quantities remain
          exact decimal base-unit strings. Arbitrary contract analysis, fee
          bumps, signing, submission and complete vulnerability detection are
          unsupported.
        </p>
        <p>
          {cap.rules.length} rules / {cap.engineVersion} engine /{" "}
          {cap.ruleSetVersion} rule set / {cap.limits.xdrBytes} XDR bytes /{" "}
          {cap.limits.requestBytes} request bytes / {cap.limits.responseBytes}{" "}
          response bytes.
        </p>
        <details>
          <summary>Available deterministic rules</summary>
          <ul>
            {cap.rules.map((r) => (
              <li key={r.id}>
                {r.id}: {r.name}
              </li>
            ))}
          </ul>
        </details>
      </section>
      <section id="developer-policy">
        <h2>Independent intent and restrictive policies</h2>
        <p>
          Capture recipient, exact amount, maximum outflow/fee and permitted
          scope from your trusted user-action flow before construction. Never
          infer trusted intent solely from XDR. Intents use schema 1.1 and
          expire within five minutes. The controlled sample loads independently
          recorded preset expectations without claiming user ownership.
        </p>
        <pre>{`const policy = {
  maximumTransfer: "100000000", // 10 XLM in base units
  maximumFee: "100000", // stroops
  maximumAgeMs: 30000,
  maximumLedgerDrift: 6
};
// Also: allowedRecipients, allowedAssets, allowedContracts,
// allowedAuthorizationActions, requiredCoverage.
// Mandatory coverage cannot be disabled.`}</pre>
        <p>
          NO_FLAGS: no detected flags within scope. WARNING/HIGH_RISK: findings
          require review. INCONCLUSIVE: essential evidence is missing.
          SIMULATION_FAILED: execution prediction failed. None grants execution
          permission. Reanalyze changes and stale evidence; bind the exact
          payload presented to a wallet independently.
        </p>
      </section>
      <ApiConsole />
      <section>
        <h2>Errors, origins and limits</h2>
        <p>
          XornError preserves code, message, status, requestId, retryable and
          serverCode. A high-risk or inconclusive report remains a valid result.
          Handle REQUEST_TIMEOUT, REQUEST_ABORTED, RATE_LIMITED,
          RPC_UNAVAILABLE, INVALID_REQUEST, INVALID_RESPONSE and
          UNSUPPORTED_API_VERSION explicitly.
        </p>
        <p>
          No browser secret is required. Cross-origin analysis requires
          XORN_DEVELOPER_ORIGINS: exact HTTPS origins, or HTTP loopback origins
          for development. Credentials are omitted. Only /api/v1 analysis
          endpoints enable these origins; execution routes gain no CORS access.
        </p>
        <p>
          Developer requests share a separate process-local quota: two
          concurrent requests and twenty starts per minute. It is neither
          distributed nor per-IP protection. The SDK has no automatic retries.
        </p>
      </section>
      <RegistryDeployment />
      <section>
        <h2>Integration toolkit</h2>
        <ul>
          <li>
            <code>examples/payment-review</code>: native SAC payment review;
            classic payments are structural-only.
          </li>
          <li>
            <code>examples/soroban-analysis</code>: requested authorization and
            explicit incomplete coverage.
          </li>
          <li>
            <code>examples/review-decision</code>: exhaustive advisory verdict
            handling.
          </li>
          <li>
            <code>examples/node-cli</code>: unsigned XDR and separate intent
            JSON to a report.
          </li>
        </ul>
        <p>
          <Link href="/settings#security-registry">
            Read-only Security Registry
          </Link>
          . <Link href="/developers/source">Browse SDK source</Link> /{" "}
          <code>packages/sdk/</code>.{" "}
          <a href="/api/v1/capabilities">Inspect public capabilities JSON</a>.{" "}
          <Link href="/docs#developer-sdk">Technical documentation</Link>.{" "}
          <Link href="/playground">Explore controlled Testnet scenarios</Link>.
        </p>
      </section>
    </div>
  );
}
