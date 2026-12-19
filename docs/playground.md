# Security Playground

Phase 9 adds a wallet-free, simulation-only Testnet learning surface at `/playground`. Operator-defined scenarios use dedicated public demo accounts. The visitor's connected wallet is never an input. No funding, deployment, signing, broadcast or authenticated review issuance is available through this surface.

## Scenarios

| ID                       | Independent expectation                       | Constructed behavior                              | Teaching target                                   |
| ------------------------ | --------------------------------------------- | ------------------------------------------------- | ------------------------------------------------- |
| legitimate-payment       | 10 XLM, recipient A, maximum 10               | 10 XLM to A                                       | NO_FLAGS with complete fresh evidence             |
| excessive-transfer       | 10 XLM, recipient A, maximum 10               | 100 XLM to A                                      | HIGH_RISK, XORN-001; difference 90 XLM            |
| unexpected-recipient     | 10 XLM to A                                   | 10 XLM to controlled B                            | HIGH_RISK, XORN-002                               |
| unexpected-authorization | 10 XLM to A; permit no authorization actions  | Native SAC transfer requests source authorization | HIGH_RISK, XORN-004 if actual scope is present    |
| failed-transaction       | Attempt observed classic native total + 1 XLM | Same above-total unsigned transfer                | SIMULATION_FAILED, subject to changing state      |
| review-tampering         | 10 XLM to A                                   | Review 10, separately construct 100               | Original binding valid, modified binding rejected |

The authorization example is a restrictive **intent scope** demonstration using the actual native SAC authorization request. It is not a custom malicious contract, allowance approval, wallet permission grant or complete internal call trace. Empty permitted authorization actions now means permit none; defaults remain the single transfer action. This is a stricter declaration and cannot relax Phase 8 execution requirements.

Failed-transaction uses integer arithmetic on a fresh verified Horizon total, not a guessed balance or floating point amount. It reports that observation separately from the actual RPC error. It never interprets an opaque host error as proven insufficient balance. Account totals are not spendable amounts; concurrent changes can invalidate the teaching target.

The integrity example uses the existing **unkeyed local** `validateReviewBinding` helper against real decoded hashes. It does not demonstrate HMAC authentication or replay prevention. A stale or otherwise invalid original binding yields BASELINE_INVALID, rather than attributing every rejection to tampering. The original security verdict stays separate from this integrity outcome.

## Architecture and isolation

`src/core/playground/registry.ts` owns strict predefined IDs, public config validation, expected outcomes and availability. `src/config/playground.ts` reads server environment only. `src/core/playground/service.ts` injects builder, analyzer, account reader and clock, checks Testnet and account existence, captures immutable independent intent, builds actual unsigned XDR and calls the existing security service exactly once per run. That service performs the actual simulation, movement/authorization/diagnostic intelligence and security evaluation. Tampering constructs a second unsigned payload without a second simulation.

The secure builder's matching-input declaration invariant remains intact. Its internal construction declaration matches the actual payload. Separately captured educational expectations are passed to the existing security engine, allowing genuine mismatches without weakening the secure builder.

No review issuer, server review key, wallet context or execution adapter is imported. Every response has `execution.enabled=false`, `eligibleForSigningReview=false` and `artifact=null`. The untouched evidence-bound security report may describe engine prerequisites; those are not execution permission. Public results never include an authenticated execution artifact. Phase 8 signing/submission endpoints retain all existing gates.

## API and provenance

- `GET /api/playground/scenarios`: six scenarios, teaching targets, config availability and supported live mode. Availability is configuration-only, not a claim of RPC readiness.
- `POST /api/playground/run`: strict `{scenarioId,evidenceMode?:"LIVE_TESTNET"}`; no custom XDR, address, network, policy, approval, wallet or endpoint inputs. Limit 1024 request bytes. Returns original XDR/decoded structure, independent intent, actual simulation/intelligence/security, comparison, provenance, evaluated stages and limitations.
- `GET /api/playground/health`: actual verified Testnet ledger, verified native SAC, configured account existence, network-observed availability per scenario and explicitly unused optional contract status. Overall ready requires prerequisites for all six scenarios, including the alternate recipient. It does not establish spendable balances or guarantee later simulation outcomes. Upstream failures return safe API errors, never readiness.

All use the existing versioned API envelope, safe logging allowlist, no-store response, bounded upstream requests and 2 MiB response limit. Run and health share a dedicated process-local limit of two concurrent requests and twelve starts/minute. It is not per-IP, durable or distributed protection; proxy headers are not trusted or stored. Multi-instance deployments require infrastructure abuse controls. No write retry is involved; existing read-only transient retries remain bounded, and simulation is requested once without automatic retry.

Evidence vocabulary reserves LIVE_TESTNET, RECORDED_TESTNET and TEST_FIXTURE. Only LIVE_TESTNET is exposed by this release's public API, with actual simulation timestamp/ledger and separately verified RPC identity. RPC errors and missing evidence remain visible; no silent fallback exists. UNAVAILABLE, UNSUPPORTED or ledgerless adapter results return a safe API error rather than a LIVE_TESTNET evidence result. Recorded replay and advanced contract scenarios are optional and deferred. Synthetic offline tests are never served as demonstrations.

## Interface and handoff

The lime/cyan glass interface retains all eight navigation destinations and global optional Varial control. Predefined scenario buttons, independent expectations, run state, actual/expected comparison, real findings, authorizations, diagnostics, coverage, exact hashes and JSON exports are accessible without a wallet. Pending copy does not claim timed stage completion. Evaluated pipeline steps appear only after the server returns; evaluated does not mean complete evidence or successful execution.

Open in Inspector uses soft navigation and a one-use, bounded session-storage handoff of **unsigned public XDR only**. Inspector consumes and validates it after hydration, rejects signed or malformed handoffs and requires explicit decode/simulation. No report, artifact, eligibility or approval is transferred; nothing is handed to Transactions. Exported reports and XDR are public inspection data, not approvals. No result is stored in local Activity.

NO_FLAGS is not a safety guarantee, ownership proof or promise of future execution. Testnet resets, unavailable demo accounts, RPC outages, clock skew, incomplete coverage and changing balances can produce errors or outcomes different from the teaching target. Do not loosen freshness or security rules to manufacture a match.

See [Testnet setup](testnet-setup.md), [judge walkthrough](demo-guide.md) and the dated verification evidence in [IMPLEMENTATION.md](../IMPLEMENTATION.md).

## Official reference

The existing adapter follows Stellar's [simulateTransaction reference](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/simulateTransaction): recording mode records authorization without enforcement; required authorizations and minimum resource fee describe trial execution, not signature approval. Installed TypeScript definitions and actual Testnet responses are the implementation authority. No new Stellar SDK dependency or method was introduced by this phase.
