# Authenticated review artifacts

Phase 7 uses Node 24's built-in `createHmac("sha256", key)` and `timingSafeEqual`; it implements no cryptographic primitive or wallet signature. An artifact is `base64url(UTF-8 JSON payload).base64url(HMAC-SHA-256(encoded payload))`. Both encodings are canonical and padding-free. The purpose is fixed to `XORN_TESTNET_SIGNING_REVIEW`; this format is deliberately not a JWT and accepts no algorithm selector. Only the trusted BUILD_AND_REVIEW server path issues it. No endpoint authenticates a browser-supplied report or eligibility flag.

## Secret setup

Generate 32 cryptographically random bytes locally:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Put the generated 43-character canonical base64url string in **untracked** `.env.local` as `XORN_REVIEW_SECRET`. Do not paste it into chat, use a NEXT_PUBLIC prefix or commit it. `.env.example` contains instructions and a commented placeholder only. Runtime validation requires exactly 32 decoded bytes and canonical encoding; it cannot establish how someone generated a configured key, so random generation remains an operator requirement. There is no default secret.

Missing/invalid configuration keeps inspection/reports available but disables artifact issuance and validation. Unified top-level signing-review eligibility is false even if all nested engine prerequisites passed. Liveness reports configuration only; Stellar health separately reports verified RPC/ledger and execution-review readiness. No health response exposes secret values or environment dumps.

Every relevant server instance must use the same secret and synchronized clocks. Configure it through the deployment's server secret mechanism. Rotation immediately invalidates old artifacts; there is no previous-key grace period or key registry. Request a fresh review after rotation. No database or retained review store exists.

## Authenticated payload

Strict schema version 1.0 binds a unique review UUID, purpose, Testnet identifier, source public account, original hash, reviewed prepared hash, intent fingerprint, resolved policy fingerprint/identity/version, full security-report fingerprint, engine 1.0.0/rules 1.0, simulation ledger/timestamp, server issued-at/expiration and an affirmative signing-review eligibility decision. Public fingerprints alone do not authenticate anything; the HMAC authenticates these bindings. Tokens are integrity-protected, **not encrypted**, and should not be shared unnecessarily.

Issuance requires complete NO_FLAGS, supported original/prepared binding, independent intent, actual successful simulation, verified RPC/current ledger, fresh evidence and valid secret. WARNING, HIGH_RISK, SIMULATION_FAILED, INCONCLUSIVE, unsupported/incomplete/stale results and all Inspector requests issue no artifact. NO_FLAGS remains a scoped finding category, not a security guarantee.

## Validation and freshness

The verifier bounds token size before decoding, checks shape/tag length/canonical encoding, compares tags in constant time, then validates strict purpose/network/schema/engine/rule/policy versions and timestamps. Malformed, modified, unsupported, future-issued or expired payloads fail closed. Intent, resolved policy, source and exact prepared Testnet hash are recomputed/compared; signed envelopes are refused. A byte change that changes the body/hash fails even if the visible transfer is unchanged.

The validation endpoint then obtains an actual latest ledger through an independently Testnet-verified reader. It rechecks token expiration after that network wait, simulation age, ledger drift, latest close time, intent bounds, transaction time bounds and optional ledger bounds (nonzero upper ledger bound is exclusive). It returns the original expiry without extension. Unknown ledger/identity blocks validation. No simulation rerun is needed to authenticate unchanged bytes; materially changed transactions need a new complete review.

Default limits are **age below 60000 ms** and **0–12 ledgers drift**, with latest ledger close time within the age and at most two seconds ahead for clock tolerance. Resolved policy can only tighten age (1000–60000 ms) and drift (0–12); its exact fingerprint must match. Expiry is the earliest original transaction, independent intent, normalized simulation deadline and simulation timestamp plus policy age. A short window limits stale evidence exposure; it guarantees neither future execution nor unchanged state. Browser time expiry is convenience, not the trusted gate. It does not continuously monitor ledgers.

## Replay and future gates

A stateless token is reusable until expiry. Validation is not consumption, account ownership, wallet signing permission or submission authorization. An artifact cannot be used in Phase 7 to execute anything. No single-use or replay-proof claim is made. Phase 8 reconciles the exact original hash and adds bounded process-local submission locks/cache; this is not durable cross-instance idempotency or single-use enforcement. Fresh ledger, source sequence, account, wallet, exact payload and supported signature checks are independently enforced at Phase 8 execution gates. See [secure execution design](secure-execution-design.md).

References verified during implementation: [Node 24 cryptography](https://nodejs.org/docs/latest-v24.x/api/crypto.html), [official Stellar simulation/auth modes](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/simulateTransaction), and installed Stellar SDK 17.5.0 declarations.
