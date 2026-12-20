import { RegistryDeployment } from "@/components/registry/registry-deployment";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Documentation" };

export default function DocumentationPage() {
  return (
    <div className="page-content docs-layout">
      <aside className="docs-index">
        <nav aria-label="Documentation sections">
          <a href="#introduction">Introduction</a>
          <a href="#scope">Current scope</a>
          <a href="#architecture">Architecture</a>
          <a href="#stellar">Stellar integration</a>
          <a href="#security">Security boundaries</a>
          <a href="#health">Application health</a>
          <a href="#developer-sdk">Developer SDK</a>
          <a href="#registry-deployment">Security Registry</a>
        </nav>
      </aside>
      <article className="docs-copy">
        <h1 className="page-title" id="introduction">
          Documentation
        </h1>
        <p className="page-description">
          A foundation for evidence-based transaction review.
        </p>
        <p>
          XORN is an open-source transaction security and intent verification
          project for Stellar and Soroban. Its goal is to help developers and
          users understand proposed behavior before signing, using independently
          declared intent and available simulation evidence.
        </p>
        <section id="scope">
          <h2>Current scope</h2>
          <p>
            Phases 1 and 1.1 provide the workspace foundation. Phase 2 adds
            checksum-aware address validation, exact amount utilities, read-only
            Testnet services and structural transaction decoding.
          </p>
          <p>
            The <Link href="/inspector">Transaction Inspector</Link> now decodes
            Base64 envelopes without a wallet. Phase 4 adds unsigned native XLM
            SAC transfers, independent intent capture and real Testnet
            simulation/preparation. Phase 5 adds supported movement,
            authorization, diagnostic and coverage intelligence. Phase 6 adds
            independent intent verification, deterministic policies and security
            reports. Phase 7 adds unified server review, authenticated
            short-lived artifacts and exact prepared-transaction validation.
            Inspector remains inspection-only. Phase 11.1 adds a custom
            user-authored Security Registry deployed on Testnet;{" "}
            <Link href="/settings#security-registry">
              registry verification
            </Link>{" "}
            is read-only. The <Link href="/playground">playground</Link> runs
            six wallet-free, unsigned Testnet scenarios with real analysis and
            no execution authorization. Secure transactions now connects Varial
            and displays supported Testnet balances. Phase 8 adds native XLM SAC
            envelope signing, trusted signature validation and separately
            approved Testnet submission, confirmation and receipts. Activity
            contains local metadata; Settings offers restrictive policy and
            connection preferences. Developer Hub exposes the standalone
            analysis SDK and live API console. The global wallet control
            requests public account access; execution requires two separate
            approvals in Transactions.
          </p>
        </section>
        <section id="architecture">
          <h2>Independent engines. Shared evidence.</h2>
          <p>
            The implemented review pipeline separates transaction decoding,
            simulation, supported asset and authorization intelligence,
            independent intent verification, policy evaluation, and report
            generation. Core logic remains independent of React and API
            handlers. The SDK uses versioned HTTP endpoints that reuse this
            pipeline.
          </p>
          <p>
            The repository’s <code>IMPLEMENTATION.md</code> tracks Phase 1.1 and
            twelve numbered phases. <code>docs/architecture.md</code> documents
            the planned data flow and implemented boundaries.
          </p>
        </section>
        <section id="stellar">
          <h2>Read-only Stellar integration</h2>
          <p>
            <code>POST /api/stellar/decode</code> accepts only{" "}
            <code>{'{ "xdr": "BASE64_ENVELOPE", "network": "TESTNET" }'}</code>.
            It returns declared structure, operation coverage and warnings,
            without contacting the chain or issuing a safety verdict. Input is
            limited to 64 KiB of decoded XDR by default.
          </p>
          <p>
            V1 envelopes are supported; v0 and fee-bump envelopes are rejected
            explicitly. Payment, create-account, change-trust, set-options,
            account-merge, contract invocation, footprint extension and
            restoration are inspected. Other operations and uninterpreted host
            functions retain raw XDR with unsupported coverage.
          </p>
          <p>
            Signatures are counted, not verified. A supplied Testnet context
            determines the transaction hash; unsigned XDR does not independently
            identify its network. Supported unsigned native XLM SAC transfers
            can be simulated and reviewed separately. The decoding endpoint does
            not sign, submit or issue security verdicts.
          </p>
          <p>
            <a href="/api/stellar/health">GET /api/stellar/health</a>{" "}
            independently checks the configured RPC, network identity and latest
            ledger. Classic account totals and trustlines use a server-only
            Horizon service; arbitrary Soroban token balances and spendable
            balance calculations are not implemented.
          </p>
          <p>
            <code>POST /api/transactions/intelligence</code> obtains one trusted
            simulation and a bound evidence report, with an optional reviewed
            public account. No final verdict is generated.
            <code>GET /api/stellar/assets</code> verifies the SDK-derived native
            SAC and on-chain metadata. <code>POST /api/transactions/build</code>{" "}
            accepts independently declared form intent and builds an unsigned
            draft. <code>POST /api/simulate</code> accepts unsigned XDR and
            explicit Testnet context without a wallet. Only direct native XLM
            SAC account transfers are supported; signed/classic envelopes remain
            inspection-only.
          </p>
          <p>
            Drafts expire after five minutes; simulation evidence expires after
            sixty seconds or transaction expiry, whichever comes first.
            Preparation has a separate unsigned XDR/hash and requires a fresh
            security review before signing. Fees, requested authorizations,
            diagnostics and available raw ledger changes are evidence, never a
            safety verdict.
          </p>
        </section>
        <section id="security">
          <h2>Security boundaries</h2>
          <ul>
            <li>Stellar Testnet exclusively, permanently.</li>
            <li>
              No private keys or recovery phrases. No automatic signing or
              automatic submission. Wallet signing and Testnet submission
              require explicit user authorization.
            </li>
            <li>
              Missing or unsupported evidence must remain inconclusive.
              High-risk, failed, unsupported or inconclusive transactions must
              not be submitted through XORN.
            </li>
            <li>
              Account, network and transaction changes or stale simulation
              results invalidate the previous review. XORN must never silently
              modify a reviewed transaction.
            </li>
            <li>
              XORN does not intercept unrelated applications or act as a
              system-wide transaction firewall.
            </li>
            <li>
              Simulation is a prediction, not a guarantee of future execution.
            </li>
            <li>
              Authorization requests do not prove authorization grants or a
              complete execution trace.
            </li>
          </ul>
          <p>
            Read <code>docs/security-model.md</code> in the repository for the
            full threat model and limitations.
          </p>
        </section>
        <section id="health">
          <h2>Application health</h2>
          <p>
            <a href="/api/health">
              <code>GET /api/health</code>
            </a>{" "}
            returns the application name, version, service status, intended
            Testnet network, and timestamp. It is uncached and checks only the
            application; it does not verify Stellar RPC connectivity. Stellar
            connectivity is reported separately at{" "}
            <code>/api/stellar/health</code>.
          </p>
        </section>
        <section id="developer-sdk">
          <h2>Developer SDK and versioned analysis API</h2>
          <p>
            The unpublished MIT @xorn/sdk package exposes wallet-independent
            health, capabilities, decode, simulate and analyze methods through
            analysis-only /api/v1 endpoints. No execution eligibility or
            authenticated artifact is returned.
          </p>
          <p>
            <Link href="/developers">Developer Hub and live API console</Link>{" "}
            and <Link href="/developers/source">SDK source</Link>. Repository
            references: docs/sdk-reference.md, docs/integration-guide.md and
            packages/sdk/README.md.
          </p>
        </section>
        <RegistryDeployment />
      </article>
    </div>
  );
}
