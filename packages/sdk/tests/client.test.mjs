import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { XornClient, XornError, analysisBoundary } from "../dist/index.js";
const fixtures = JSON.parse(
  readFileSync(new URL("./fixtures/analysis.json", import.meta.url), "utf8"),
);
const id = "10000000-0000-4000-8000-000000000010";
const health = {
  apiVersion: "1",
  network: "TESTNET",
  available: true,
  readiness: { rpcVerified: true, latestLedger: 100, status: "READY" },
  timestamp: new Date().toISOString(),
  boundary: analysisBoundary,
  limitations: [],
};
function response(data, extra = {}) {
  return Response.json(
    {
      apiVersion: "1",
      schemaVersion: "1.0",
      success: true,
      requestId: id,
      data,
      ...extra,
    },
    { headers: { "x-request-id": id } },
  );
}
function client(fetch) {
  return new XornClient({ baseUrl: "http://localhost:3000", fetch });
}
for (const config of [
  undefined,
  {},
  { baseUrl: "bad" },
  { baseUrl: "http://example.com" },
  { baseUrl: "https://user:password@example.com" },
  { baseUrl: "https://example.com/path" },
  { baseUrl: "https://example.com", timeoutMs: 0 },
  { baseUrl: "https://example.com", rpcUrl: "arbitrary" },
])
  test(`reject invalid config ${JSON.stringify(config)}`, () =>
    assert.throws(
      () => new XornClient(config),
      (e) => e instanceof XornError && e.code === "INVALID_CONFIGURATION",
    ));
test("reject Mainnet and Futurenet", () => {
  for (const network of ["MAINNET", "FUTURENET", "custom"])
    assert.throws(
      () => new XornClient({ baseUrl: "https://example.com", network }),
      (e) => e.code === "UNSUPPORTED_NETWORK",
    );
});
test("health uses a fixed versioned route without credentials or automatic retries", async () => {
  let count = 0;
  const value = await client(async (url, options) => {
    count++;
    assert.equal(url, "http://localhost:3000/api/v1/health");
    assert.equal(options.credentials, "omit");
    assert.equal(options.redirect, "error");
    return response(health);
  }).health();
  assert.equal(value.readiness.status, "READY");
  assert.equal(count, 1);
});
for (const name of ["matching", "high-risk", "inconclusive", "unsupported"])
  test(`preserves ${name} actual analysis, exact amount, independent intent and advisory boundary`, async () => {
    const f = fixtures[name];
    let serialized;
    const result = await client(async (_url, options) => {
      serialized = JSON.parse(options.body);
      return response(f.response);
    }).analyze(f.request);
    assert.equal(result.report.verdict, f.response.report.verdict);
    assert.deepEqual(serialized.intent, f.request.intent);
    assert.equal(typeof result.report.intent.expectedAmount, "string");
    assert.equal(result.boundary.executionEnabled, false);
    assert.equal(result.boundary.artifact, null);
    assert.equal("eligibility" in result.report, false);
    assert.equal("walletContext" in result.report, false);
  });
test("reject missing independent intent, unsupported policy and numeric money before any request", async () => {
  let calls = 0;
  const c = client(async () => {
    calls++;
    return response(health);
  });
  for (const request of [
    { xdr: "AAAA" },
    { ...fixtures.matching.request, policy: { requiredCoverage: [] } },
    {
      ...fixtures.matching.request,
      intent: { ...fixtures.matching.request.intent, expectedAmount: 2 },
    },
    { ...fixtures.matching.request, wallet: { account: "invented" } },
  ])
    await assert.rejects(
      c.analyze(request),
      (e) => e.code === "INVALID_REQUEST",
    );
  assert.equal(calls, 0);
});
test("reject mismatched response intent and report evidence", async () => {
  const f = structuredClone(fixtures.matching);
  f.response.report.intent.expectedAmount = "1";
  await assert.rejects(
    client(async () => response(f.response)).analyze(f.request),
    (e) => e.code === "INVALID_RESPONSE",
  );
  const g = structuredClone(fixtures.matching);
  g.response.report.originalTransactionHash = "f".repeat(64);
  await assert.rejects(
    client(async () => response(g.response)).analyze(g.request),
    (e) => e.code === "INVALID_RESPONSE",
  );
});
test("simulate preserves actual normalized domain status", async () => {
  const result = await client(async () =>
    response({
      boundary: analysisBoundary,
      simulation: fixtures.matching.response.simulation,
    }),
  ).simulate({ xdr: fixtures.matching.request.xdr });
  assert.equal(result.simulation.status, "SUCCESS");
});
test("decode validates structure", async () => {
  await assert.rejects(
    client(async () => response({ transaction: { hash: "fake" } })).decode({
      xdr: "AAAA",
    }),
    (e) => e.code === "INVALID_RESPONSE",
  );
});
test("capabilities returns the actual public rule metadata shape", async () => {
  const value = await client(async () =>
    response(fixtures.capabilities),
  ).getCapabilities();
  assert.equal(value.rules.length, 16);
  assert.equal(value.network, "TESTNET");
});
test("valid structural decode remains separate from analysis", async () => {
  const value = await client(async () => response(fixtures.decoded)).decode({
    xdr: fixtures.matching.request.xdr,
  });
  assert.equal(value.transaction.hash, fixtures.decoded.transaction.hash);
  assert.equal(value.transaction.signatures.verified, false);
});
test("rejects leaked eligibility instead of exposing an execution approval", async () => {
  const value = structuredClone(fixtures.matching.response);
  value.report.eligibility = { eligibleForSigningReview: true };
  await assert.rejects(
    client(async () => response(value)).analyze(fixtures.matching.request),
    (e) => e.code === "INVALID_RESPONSE",
  );
});
test("invalid Base64 and Mainnet fail before fetch", async () => {
  await assert.rejects(
    client(async () => {
      throw Error("must not fetch");
    }).analyze({ ...fixtures.matching.request, xdr: "bad" }),
    (e) => e.code === "INVALID_XDR",
  );
  await assert.rejects(
    client(async () => {}).decode({ network: "MAINNET", xdr: "AAAA" }),
    (e) => e.code === "UNSUPPORTED_NETWORK",
  );
});
for (const raw of [
  { apiVersion: "2" },
  { apiVersion: "1", schemaVersion: "9" },
  { success: true },
  { ...health },
])
  test(`reject malformed envelope ${JSON.stringify(raw)}`, async () => {
    await assert.rejects(client(async () => Response.json(raw)).health(), (e) =>
      ["INVALID_RESPONSE", "UNSUPPORTED_API_VERSION"].includes(e.code),
    );
  });
test("invalid JSON and oversized responses are rejected", async () => {
  await assert.rejects(
    client(async () => new Response("not json")).health(),
    (e) => e.code === "INVALID_RESPONSE",
  );
  await assert.rejects(
    client(async () => new Response("x".repeat(2097153))).health(),
    (e) => e.code === "INVALID_RESPONSE",
  );
});
for (const [status, code, expected] of [
  [429, "RATE_LIMITED", "RATE_LIMITED"],
  [503, "RPC_TIMEOUT", "RPC_UNAVAILABLE"],
  [400, "INVALID_REQUEST", "INVALID_REQUEST"],
])
  test(`preserve structured HTTP ${status}`, async () => {
    await assert.rejects(
      client(async () =>
        Response.json(
          {
            apiVersion: "1",
            schemaVersion: "1.0",
            requestId: id,
            success: false,
            error: { code, message: "Controlled test error", retryable: true },
          },
          { status },
        ),
      ).health(),
      (e) =>
        e.code === expected &&
        e.status === status &&
        e.requestId === id &&
        e.retryable &&
        e.serverCode === code,
    );
  });
test("timeout bounds even a non-cooperative custom fetch, without retry", async () => {
  let calls = 0;
  const c = new XornClient({
    baseUrl: "http://localhost:3000",
    timeoutMs: 100,
    fetch: () => {
      calls++;
      return new Promise(() => {});
    },
  });
  await assert.rejects(c.health(), (e) => e.code === "REQUEST_TIMEOUT");
  assert.equal(calls, 1);
});
test("caller abort is distinguished from timeout", async () => {
  const abort = new AbortController();
  const pending = client(() => new Promise(() => {})).health({
    signal: abort.signal,
  });
  abort.abort();
  await assert.rejects(pending, (e) => e.code === "REQUEST_ABORTED");
  await assert.rejects(
    client(async () => {}).health({ signal: abort.signal }),
    (e) => e.code === "REQUEST_ABORTED",
  );
});
test("no signing, submission or artifact issuance method is exported", () => {
  const c = client(async () => response(health));
  for (const key of [
    "sign",
    "signTransaction",
    "submit",
    "sendTransaction",
    "issueReviewArtifact",
  ])
    assert.equal(c[key], undefined);
});

test("whitespace-only XDR is rejected before HTTP", async () => {
  let calls = 0;
  const c = client(async () => {
    calls++;
    return response(health);
  });
  await assert.rejects(
    c.decode({ xdr: " \n\t " }),
    (e) => e.code === "INVALID_XDR",
  );
  assert.equal(calls, 0);
});

test("rejects contradictory health readiness", async () => {
  for (const readiness of [
    { status: "READY", rpcVerified: false, latestLedger: 100 },
    { status: "READY", rpcVerified: true, latestLedger: null },
  ]) {
    await assert.rejects(
      client(async () => response({ ...health, readiness })).health(),
      (e) => e.code === "INVALID_RESPONSE",
    );
  }
});
test("rejects contradictory structural transaction counts", async () => {
  for (const patch of [
    { operationCount: 2 },
    { signatures: { present: false, count: 1, verified: false } },
    { operations: [{ kind: "payment", index: 3 }] },
  ]) {
    const value = structuredClone(fixtures.decoded);
    Object.assign(value.transaction, patch);
    await assert.rejects(
      client(async () => response(value)).decode({
        xdr: fixtures.matching.request.xdr,
      }),
      (e) => e.code === "INVALID_RESPONSE",
    );
  }
});
test("timeout cancels a stalled response stream and preserves request context", async () => {
  let cancelled = false,
    calls = 0;
  const c = new XornClient({
    baseUrl: "http://localhost:3000",
    timeoutMs: 100,
    fetch: async () => {
      calls++;
      return new Response(
        new ReadableStream({
          cancel() {
            cancelled = true;
          },
        }),
        { headers: { "x-request-id": id } },
      );
    },
  });
  await assert.rejects(
    c.health(),
    (e) =>
      e.code === "REQUEST_TIMEOUT" && e.status === 200 && e.requestId === id,
  );
  assert.equal(calls, 1);
  assert.equal(cancelled, true);
});
