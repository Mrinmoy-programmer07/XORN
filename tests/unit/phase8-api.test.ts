// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { randomBytes } from "node:crypto";
import { POST as prepare } from "@/app/api/transactions/prepare-signing/route";
import { POST as validate } from "@/app/api/transactions/validate-signed/route";
import { POST as submit } from "@/app/api/transactions/submit/route";
import { GET as status } from "@/app/api/transactions/status/route";
vi.mock("server-only", () => ({}));
afterEach(() => vi.unstubAllEnvs());
describe("Phase 8 actual HTTP boundaries offline", () => {
  it.each([prepare, validate, submit])(
    "rejects malformed, fabricated and oversized requests without network activity",
    async (handler) => {
      vi.stubEnv("XORN_REVIEW_SECRET", randomBytes(32).toString("base64url"));
      for (const body of [
        "{",
        JSON.stringify({
          eligible: true,
          network: "TESTNET",
          signedXdr: "fake",
        }),
      ]) {
        const response = await handler(
          new Request("http://localhost/api", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body,
          }),
        );
        expect(response.status).toBe(400);
        expect(response.headers.get("cache-control")).toBe("no-store");
        const result = await response.json();
        expect(result.success).toBe(false);
        expect(result.requestId).toMatch(/^[a-f0-9-]{36}$/);
      }
      const large = await handler(
        new Request("http://localhost/api", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ signedXdr: "A".repeat(130000) }),
        }),
      );
      expect(large.status).toBe(413);
    },
  );
  it.each([
    "",
    "?hash=ABC",
    `?hash=${"a".repeat(64)}&hash=${"b".repeat(64)}`,
    `?hash=${"a".repeat(64)}&network=PUBLIC`,
  ])("rejects invalid status query %s", async (query) => {
    const response = await status(
      new Request(`http://localhost/api/transactions/status${query}`),
    );
    expect(response.status).toBe(400);
  });
});
