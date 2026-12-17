// @vitest-environment node
import { describe, it, expect, vi } from "vitest";
import { phase6Fixture } from "../fixtures/phase6";
import { analyzeSecurity } from "@/core/security/service";
import { POST } from "@/app/api/security/analyze/route";
import { createReviewContext } from "@/core/security/engine";
vi.mock("server-only", () => ({}));
describe("Phase 6 API and actual orchestration with offline injected RPC", () => {
  it("uses one trusted simulation and rechecks network/latest ledger", async () => {
    const f = await phase6Fixture();
    f.reader.simulateTransaction.mockClear();
    f.reader.getLatestLedger.mockResolvedValue({
      id: "a".repeat(64),
      sequence: f.simulation.ledger,
      protocolVersion: 30,
      closeTime: String(Math.floor(Date.now() / 1000)),
    });
    const r = await analyzeSecurity(
      { xdr: f.input.originalXdr, network: "TESTNET", intent: f.intent },
      f.config,
      f.reader,
    );
    expect(f.reader.simulateTransaction).toHaveBeenCalledOnce();
    expect(r.security.verdict).toBe("NO_FLAGS");
    expect(r.security.eligibility.eligibleForSigningReview).toBe(true);
    expect(r.security.findings).toEqual([]);
  });
  it("keeps unavailable current network/ledger evidence blocking", async () => {
    const f = await phase6Fixture();
    f.reader.getLatestLedger.mockRejectedValue(new Error("offline"));
    const r = await analyzeSecurity(
      { xdr: f.input.originalXdr, network: "TESTNET", intent: f.intent },
      f.config,
      f.reader,
    );
    expect(r.security.verdict).toBe("INCONCLUSIVE");
    expect(r.security.eligibility.eligibleForSigningReview).toBe(false);
  });
  it.each([
    { network: "PUBLIC", xdr: "AAAA" },
    { network: "TESTNET", xdr: "AAAA", simulation: {} },
    { network: "TESTNET", xdr: "AAAA", intelligence: {} },
    { network: "TESTNET", xdr: "AAAA", verdict: "NO_FLAGS" },
    { network: "TESTNET", xdr: "AAAA", eligibleForSigningReview: true },
    { network: "TESTNET", xdr: "AAAA", policy: { enabledRuleIds: [] } },
    { network: "TESTNET", xdr: "AAAA", rpcUrl: "https://example.com" },
  ])(
    "rejects fabricated evidence or unsafe configuration before RPC: %j",
    async (body) => {
      const response = await POST(
        new Request("http://localhost/api/security/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }),
      );
      expect(response.status).toBe(400);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
    },
  );
  it("rejects malformed and oversized bodies", async () => {
    expect(
      (
        await POST(
          new Request("http://localhost/api/security/analyze", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: "{",
          }),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await POST(
          new Request("http://localhost/api/security/analyze", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: " ".repeat(120000),
          }),
        )
      ).status,
    ).toBe(413);
  });
  it("does not accept an independently fabricated report as an input path", async () => {
    const f = await phase6Fixture();
    await expect(
      analyzeSecurity(
        {
          network: "TESTNET",
          xdr: f.input.originalXdr,
          security: { verdict: "NO_FLAGS" },
        },
        f.config,
        f.reader,
      ),
    ).rejects.toThrow();
    expect(createReviewContext(f.input).integrity).toBe(true);
  });
});
