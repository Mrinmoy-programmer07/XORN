// @vitest-environment node
import { describe, it, expect, vi, afterEach } from "vitest";
import { Networks, TransactionBuilder, xdr } from "@stellar/stellar-sdk";
import {
  GET as capabilities,
  OPTIONS as preflight,
} from "@/app/api/v1/capabilities/route";
import { POST as analyze } from "@/app/api/v1/analyze/route";
import { POST as decode } from "@/app/api/v1/decode/route";
import { POST as simulate } from "@/app/api/v1/simulate/route";
import { analyzeSecurity } from "@/core/security/service";
import { phase6Fixture } from "../fixtures/phase6";
import { evaluateSecurity } from "@/core/security/engine";
vi.mock("server-only", () => ({}));
vi.mock("@/core/security/service", () => ({ analyzeSecurity: vi.fn() }));
afterEach(() => vi.unstubAllEnvs());
const request = (path: string, body?: unknown, origin?: string) =>
  new Request(`http://localhost/api/v1/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      ...(origin ? { Origin: origin } : {}),
      "Content-Type": "application/json",
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
describe("Phase 10 versioned analysis HTTP boundaries (offline/mocked RPC)", () => {
  it("capabilities come from real rule definitions and expose no execution features", async () => {
    const response = await capabilities(request("capabilities"));
    const body = await response.json();
    expect(body.apiVersion).toBe("1");
    expect(body.data.rules).toHaveLength(16);
    expect(body.data.boundary).toEqual({
      mode: "ANALYSIS_ONLY",
      executionEnabled: false,
      artifact: null,
    });
    expect(body).not.toHaveProperty("artifact");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
  it("CORS is exact-origin, analysis-only and rejects unknown origins", async () => {
    vi.stubEnv("XORN_DEVELOPER_ORIGINS", "https://integrator.example");
    const allowed = await capabilities(
      request("capabilities", undefined, "https://integrator.example"),
    );
    expect(allowed.headers.get("access-control-allow-origin")).toBe(
      "https://integrator.example",
    );
    expect(allowed.headers.has("access-control-allow-credentials")).toBe(false);
    const denied = await capabilities(
      request("capabilities", undefined, "https://unknown.example"),
    );
    expect(denied.status).toBe(403);
    expect(denied.headers.has("access-control-allow-origin")).toBe(false);
  });
  it("handles deliberate preflight without allowing privileged methods or headers", async () => {
    vi.stubEnv("XORN_DEVELOPER_ORIGINS", "https://integrator.example");
    const response = await preflight(
      new Request("http://localhost/api/v1/capabilities", {
        method: "OPTIONS",
        headers: {
          origin: "https://integrator.example",
          "access-control-request-method": "GET",
        },
      }),
    );
    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-methods")).toBe("GET");
    const denied = await preflight(
      new Request("http://localhost/api/v1/capabilities", {
        method: "OPTIONS",
        headers: {
          origin: "https://integrator.example",
          "access-control-request-method": "DELETE",
        },
      }),
    );
    expect(denied.status).toBe(400);
  });
  it.each([
    { network: "MAINNET", xdr: "AAAA" },
    { network: "TESTNET", xdr: "AAAA", artifact: "fake" },
    { network: "TESTNET", xdr: "AAAA", policy: { requiredCoverage: [] } },
  ])("reject invalid analysis input before RPC: %j", async (body) => {
    vi.mocked(analyzeSecurity).mockClear();
    expect((await analyze(request("analyze", body))).status).toBe(400);
    expect(analyzeSecurity).not.toHaveBeenCalled();
  });
  it("rejects oversized actual input bytes", async () => {
    expect(
      (await decode(request("decode", { xdr: "A".repeat(110001) }))).status,
    ).toBe(413);
  });
  it("reuses actual structural decoding without simulation or signing", async () => {
    const f = await phase6Fixture();
    vi.mocked(analyzeSecurity).mockClear();
    const response = await decode(
      request("decode", { xdr: f.built.draft.unsignedXdr, network: "TESTNET" }),
    );
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.data.transaction.hash).toBe(f.built.draft.hash);
    expect(body.data.transaction.signatures.present).toBe(false);
    expect(analyzeSecurity).not.toHaveBeenCalled();
  });
  it("returns actual existing-engine HIGH_RISK as a successful advisory result without eligibility", async () => {
    const f = await phase6Fixture();
    const intent = { ...f.intent, expectedAmount: "1", maximumOutflow: "1" };
    vi.mocked(analyzeSecurity).mockResolvedValue({
      intelligence: { simulation: f.simulation, report: f.report },
      security: evaluateSecurity({ ...f.input, intent }),
    });
    const response = await analyze(
      request("analyze", {
        xdr: f.built.draft.unsignedXdr,
        intent,
        network: "TESTNET",
      }),
    );
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.data.report.verdict).toBe("HIGH_RISK");
    expect(body.data.report).not.toHaveProperty("eligibility");
    expect(body.data.report).not.toHaveProperty("walletContext");
    expect(body.data.boundary.artifact).toBeNull();
    expect(analyzeSecurity).toHaveBeenCalledTimes(1);
  });
  it("rejects signed simulation and analysis before RPC, while structural decode reports signature presence", async () => {
    const f = await phase6Fixture();
    const tx = TransactionBuilder.fromXDR(
      f.built.draft.unsignedXdr,
      Networks.TESTNET,
    );
    // A synthetic decorated signature is enough to test presence rejection; no signing/key handling.
    tx.addDecoratedSignature(
      new xdr.DecoratedSignature({
        hint: Buffer.alloc(4),
        signature: Buffer.alloc(64, 1),
      }),
    );
    const signedXdr = tx.toXDR();
    vi.mocked(analyzeSecurity).mockClear();
    expect(
      (await simulate(request("simulate", { xdr: signedXdr }))).status,
    ).toBe(400);
    expect(
      (await analyze(request("analyze", { xdr: signedXdr, intent: f.intent })))
        .status,
    ).toBe(400);
    expect(analyzeSecurity).not.toHaveBeenCalled();
    const decoded = await decode(request("decode", { xdr: signedXdr }));
    expect((await decoded.json()).data.transaction.signatures.present).toBe(
      true,
    );
  });
  it("fails closed for malformed origin configuration", async () => {
    vi.stubEnv("XORN_DEVELOPER_ORIGINS", "*");
    const response = await capabilities(
      request("capabilities", undefined, "https://unknown.example"),
    );
    expect(response.status).toBe(503);
    expect(response.headers.has("access-control-allow-origin")).toBe(false);
  });
});
