// @vitest-environment node
import { afterEach, describe, it, expect, vi } from "vitest";
import { POST } from "@/app/api/playground/run/route";
import { GET } from "@/app/api/playground/scenarios/route";
import { createPlaygroundService } from "@/core/playground/service";
vi.mock("server-only", () => ({}));
vi.mock("@/core/playground/service", () => ({
  createPlaygroundService: vi.fn(),
}));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});
function request(body: unknown, headers = {}) {
  return new Request("http://localhost/api/playground/run", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}
describe("Phase 9 HTTP boundary (mocked service, no live evidence)", () => {
  it("catalog stays wallet-free and explicitly disables execution without operator configuration", async () => {
    vi.stubEnv("XORN_DEMO_SOURCE_ADDRESS", "");
    const response = await GET();
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body.data.scenarios).toHaveLength(6);
    expect(body.data.execution).toMatchObject({
      enabled: false,
      artifact: null,
    });
    expect(
      body.data.scenarios.every((s: { available: boolean }) => !s.available),
    ).toBe(true);
  });
  it.each([
    { scenarioId: "unknown" },
    { scenarioId: "legitimate-payment", network: "MAINNET" },
    { scenarioId: "legitimate-payment", xdr: "arbitrary" },
    { scenarioId: "legitimate-payment", artifact: "fabricated" },
  ])("rejects unsupported input before orchestration: %j", async (body) => {
    const service = vi.fn();
    vi.mocked(createPlaygroundService).mockReturnValue({ run: service });
    const response = await POST(request(body));
    expect(response.status).toBe(400);
    expect(service).not.toHaveBeenCalled();
  });
  it("rejects oversized input", async () => {
    expect(
      (
        await POST(
          request({ scenarioId: "legitimate-payment", pad: "a".repeat(2000) }),
        )
      ).status,
    ).toBe(413);
  });
  it("uses a dedicated process-local concurrency limit without trusting proxy headers", async () => {
    const resolvers: Array<(v: never) => void> = [];
    const run = vi.fn(
      () =>
        new Promise<never>((resolve) => {
          resolvers.push(resolve);
        }),
    );
    vi.mocked(createPlaygroundService).mockReturnValue({ run });
    const first = POST(request({ scenarioId: "legitimate-payment" }));
    const second = POST(request({ scenarioId: "legitimate-payment" }));
    await vi.waitFor(() => expect(run).toHaveBeenCalledTimes(2));
    const third = await POST(
      request(
        { scenarioId: "legitimate-payment" },
        { "x-forwarded-for": "198.51.100.4" },
      ),
    );
    expect(third.status).toBe(429);
    expect((await third.json()).error.code).toBe("RATE_LIMITED");
    // Synthetic boundary value; intentionally not a public result schema fixture.
    resolvers.forEach((resolve) =>
      resolve({ execution: { enabled: false, artifact: null } } as never),
    );
    expect((await first).status).toBe(200);
    expect((await second).status).toBe(200);
  });
});
