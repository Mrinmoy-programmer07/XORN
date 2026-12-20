import { XornClient } from "@xorn/sdk";
import { readFileSync } from "node:fs";

const input = process.argv[2];
const local = process.argv.includes("--local");
if (!input)
  throw new Error(
    "Usage: npm run test:deployment -- https://YOUR-VERIFIED-ORIGIN (or http://localhost:3101 --local)",
  );
const url = new URL(input);
const loopback =
  ["localhost", "[::1]"].includes(url.hostname) ||
  url.hostname.endsWith(".localhost") ||
  /^127\./.test(url.hostname);
if (
  url.username ||
  url.password ||
  url.search ||
  url.hash ||
  !["", "/"].includes(url.pathname) ||
  (local
    ? url.protocol !== "http:" || !loopback
    : url.protocol !== "https:" || loopback)
)
  throw new Error(
    "Use a public HTTPS origin; --local explicitly permits HTTP loopback rehearsal only.",
  );
const base = url.origin;
const manifest = JSON.parse(
  readFileSync(
    new URL(
      "../contracts/xorn-registry/deployments/testnet.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
const checks = [];
function requireCheck(name, condition) {
  if (!condition) throw new Error(`Smoke check failed: ${name}`);
  checks.push(name);
}
async function request(path, options = {}) {
  return fetch(base + path, {
    credentials: "omit",
    redirect: "manual",
    signal: AbortSignal.timeout(45000),
    ...options,
  });
}
async function data(path) {
  const response = await request(path);
  requireCheck(
    `${path}: HTTP200/no-store`,
    response.status === 200 &&
      response.headers.get("cache-control")?.includes("no-store"),
  );
  const body = await response.json();
  requireCheck(
    `${path}: valid envelope`,
    body.success === true && body.schemaVersion === "1.0" && !!body.requestId,
  );
  return body.data;
}
for (const path of [
  "/",
  "/transactions",
  "/inspector",
  "/activity",
  "/playground",
  "/developers",
  "/docs",
  "/settings",
  "/developers/source",
]) {
  const response = await request(path);
  requireCheck(
    `${path}: public page`,
    response.status === 200 &&
      response.headers.get("content-type")?.includes("text/html"),
  );
  requireCheck(`${path}: XORN HTML`, (await response.text()).includes("XORN"));
}
const redirect = await request("/scanner?release-check=1");
requireCheck(
  "scanner preserves query",
  redirect.status === 308 &&
    new URL(redirect.headers.get("location"), base).href ===
      `${base}/inspector?release-check=1`,
);
const health = await data("/api/health");
requireCheck(
  "application Testnet identity",
  health.application === "XORN" && health.intendedNetwork === "TESTNET",
);
const registry = await data("/api/registry/info");
requireCheck(
  "verified deployed registry",
  registry.network === "TESTNET" &&
    registry.availability === "AVAILABLE" &&
    registry.contractId === manifest.contractId &&
    registry.version === manifest.schemaVersion &&
    registry.wasmHash === manifest.wasmSha256,
);
const playground = await data("/api/playground/scenarios");
requireCheck(
  "Playground cannot execute",
  playground.network === "TESTNET" &&
    playground.execution.enabled === false &&
    playground.execution.artifact === null &&
    playground.scenarios.length === 6,
);
requireCheck(
  "all six demo configurations available",
  playground.scenarios.every((s) => s.available),
);
const client = new XornClient({
  baseUrl: base,
  network: "TESTNET",
  timeoutMs: 45000,
});
requireCheck(
  "SDK verifies real RPC readiness",
  (await client.health()).readiness.rpcVerified === true,
);
const capabilities = await client.getCapabilities();
requireCheck(
  "SDK analysis-only/sixteen rules",
  capabilities.rules.length === 16 &&
    capabilities.boundary.executionEnabled === false &&
    capabilities.boundary.artifact === null,
);
for (const [path, body, status] of [
  ["/api/v1/analyze", { network: "PUBLIC", xdr: "bad" }, 400],
  ["/api/v1/analyze", { network: "TESTNET", xdr: "bad", eligible: true }, 400],
  ["/api/transactions/submit", { network: "TESTNET", eligible: true }, 400],
  ["/api/registry/verify", { author: "bad", fingerprint: "0".repeat(64) }, 400],
  ["/api/v1/decode", { network: "TESTNET", xdr: "A".repeat(120000) }, 413],
]) {
  const response = await request(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  requireCheck(
    `${path}: reject invalid input with ${status}`,
    response.status === status,
  );
}
const origin = await request("/api/v1/health", {
  headers: { origin: "https://untrusted-release-check.invalid" },
});
requireCheck(
  "untrusted analysis origin rejected",
  origin.status === 403 && !origin.headers.get("access-control-allow-origin"),
);
console.log(
  JSON.stringify(
    {
      mode: local ? "LOCAL_REHEARSAL" : "PUBLIC_HTTPS",
      baseUrl: base,
      observedAt: new Date().toISOString(),
      checks,
      manualGates: [
        "Live Varial connection/rejection/signing/submission",
        "Confirmed transfer/balance/Activity on this host",
        "Authorized registry registration",
        "Browser/keyboard/accessibility checks",
      ],
      limitations:
        "Read-only HTTP/SDK smoke checks only. No signing, broadcast or registration. Local rehearsal is not public deployment evidence.",
    },
    null,
    2,
  ),
);
