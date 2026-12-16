// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/stellar/decode/route";
import { GET } from "@/app/api/stellar/health/route";
import { readLimitedJson } from "@/server/stellar-http";
import { transaction } from "../fixtures/stellar";
vi.mock("server-only", () => ({}));
const health = vi.hoisted(() => vi.fn());
vi.mock("@/core/stellar/client", () => ({
  createStellarClient: () => ({ health }),
}));
function request(body: unknown) {
  return new Request("http://localhost/api/stellar/decode", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}
describe("bounded read-only Stellar APIs", () => {
  it("decodes real XDR without network access or a safety verdict", async () => {
    const network = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new Error("offline only"));
    const response = await POST(
      request({ xdr: transaction().toXdr(), network: "TESTNET" }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = await response.json();
    expect(body.transaction.operations[0].kind).toBe("PAYMENT");
    expect(body.coverage.securityAnalysis).toBe("NOT_RUN");
    expect(body).not.toHaveProperty("verdict");
    expect(network).not.toHaveBeenCalled();
  });
  it.each([
    { xdr: "!!!", network: "TESTNET" },
    { xdr: transaction().toXdr() },
    { xdr: transaction().toXdr(), network: "MAINNET" },
    {
      xdr: transaction().toXdr(),
      network: "TESTNET",
      rpcUrl: "http://127.0.0.1",
    },
  ])("rejects invalid or extra request fields", async (body) =>
    expect((await POST(request(body))).status).toBe(400),
  );
  it("rejects malformed JSON and oversized actual/declared bodies safely", async () => {
    const malformed = new Request("http://localhost", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{",
    });
    expect((await POST(malformed)).status).toBe(400);
    const oversized = await POST(
      request({ xdr: "A".repeat(110000), network: "TESTNET" }),
    );
    expect(oversized.status).toBe(413);
    expect(JSON.stringify(await oversized.json())).not.toContain("AAAA");
    const declared = new Request("http://localhost", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "content-length": "99999999",
      },
      body: "{}",
    });
    expect((await POST(declared)).status).toBe(413);
    await expect(
      readLimitedJson(
        new Request("http://localhost", { method: "POST", body: "{}" }),
        10,
      ),
    ).rejects.toMatchObject({ code: "INVALID_REQUEST" });
  });
  it("reports chain health separately and returns 503 when unavailable", async () => {
    health.mockResolvedValue({
      network: "TESTNET",
      rpcStatus: "HEALTHY",
      networkVerified: true,
      latestLedger: { sequence: 100 },
      error: null,
    });
    expect((await GET()).status).toBe(200);
    health.mockResolvedValue({
      network: "TESTNET",
      rpcStatus: "UNAVAILABLE",
      networkVerified: false,
      error: { code: "RPC_TIMEOUT" },
    });
    const response = await GET();
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
});
