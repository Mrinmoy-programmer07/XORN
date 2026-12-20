// @vitest-environment node
import { it, expect, vi, afterEach } from "vitest";
import { GET } from "@/app/api/registry/info/route";
import { POST } from "@/app/api/registry/verify/route";
import { CONTRACT, SOURCE } from "../fixtures/stellar";
vi.mock("server-only", () => ({}));
afterEach(() => vi.unstubAllEnvs());
function request(body: unknown) {
  return new Request("http://localhost/api/registry/verify", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}
it("returns honest no-store unconfigured status without a wallet or artifact", async () => {
  vi.stubEnv("XORN_REGISTRY_CONTRACT_ID", "");
  const response = await GET(),
    body = await response.json();
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(body.data).toMatchObject({
    availability: "NOT_CONFIGURED",
    contractId: null,
    version: null,
  });
  expect(body.data).not.toHaveProperty("artifact");
});
it("rejects invalid inputs, arbitrary contract/network and oversized bodies", async () => {
  vi.stubEnv("XORN_REGISTRY_CONTRACT_ID", "");
  for (const body of [
    { author: SOURCE, fingerprint: "nothex" },
    { author: SOURCE, fingerprint: "a".repeat(64), contractId: CONTRACT },
    { author: SOURCE, fingerprint: "a".repeat(64), network: "PUBLIC" },
    { author: SOURCE, fingerprint: "a".repeat(64), eligible: true },
  ])
    expect((await POST(request(body))).status).toBe(400);
  expect((await POST(request({ author: "a".repeat(3000) }))).status).toBe(413);
});
