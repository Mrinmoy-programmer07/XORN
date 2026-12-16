// @vitest-environment node
import { beforeEach, describe, it, expect, vi } from "vitest";
import { POST } from "@/app/api/transactions/intelligence/route";
import { intelligenceTransport } from "../fixtures/intelligence-transport";
import { emptySimulation } from "@/core/simulation";
import { SOURCE } from "../fixtures/stellar";
const { analyze } = vi.hoisted(() => ({ analyze: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/core/analysis/service", async (original) => ({
  ...(await original<typeof import("@/core/analysis/service")>()),
  analyzeTransaction: analyze,
}));
beforeEach(() => analyze.mockReset());
const request = (value: unknown) =>
  new Request("http://localhost/api/transactions/intelligence", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(value),
  });
describe("bounded intelligence API with mocked service boundary", () => {
  it("accepts only server-simulated XDR input and an optional reviewed public account", async () => {
    analyze.mockResolvedValue(intelligenceTransport(emptySimulation()));
    const response = await POST(
      request({ network: "TESTNET", xdr: "AAAA", reviewedAccount: SOURCE }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toHaveProperty("report.schemaVersion", "1.0");
    expect(analyze).toHaveBeenCalledOnce();
  });
  it.each(["MAINNET", "FUTURENET", "UNKNOWN"])(
    "rejects %s",
    async (network) => {
      expect((await POST(request({ network, xdr: "AAAA" }))).status).toBe(400);
      expect(analyze).not.toHaveBeenCalled();
    },
  );
  it.each([
    { simulation: { status: "SUCCESS" } },
    { rpcUrl: "https://evil.test" },
    { reviewedAccount: "invalid" },
  ])(
    "rejects untrusted evidence/endpoints/account overrides: %j",
    async (extra) => {
      expect(
        (await POST(request({ network: "TESTNET", xdr: "AAAA", ...extra })))
          .status,
      ).toBe(400);
      expect(analyze).not.toHaveBeenCalled();
    },
  );
  it("enforces actual request size and malformed JSON boundaries", async () => {
    expect(
      (await POST(request({ network: "TESTNET", xdr: "A".repeat(100000) })))
        .status,
    ).toBe(413);
    expect(
      (
        await POST(
          new Request("http://localhost", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: "{",
          }),
        )
      ).status,
    ).toBe(400);
  });
});
