// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/health/route";
import { appConfig } from "@/config/app";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("application liveness", () => {
  it("returns uncached app metadata and time, without a blockchain status claim", async () => {
    vi.stubEnv("XORN_NETWORK", "TESTNET");
    const networkRequest = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(
        new Error("Network access forbidden in application liveness"),
      );
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-08T12:00:00.000Z"));
    const response = GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(await response.json()).toEqual({
      application: "XORN",
      version: appConfig.version,
      status: "ok",
      intendedNetwork: "TESTNET",
      stellarConnectivity: { checked: false, endpoint: "/api/stellar/health" },
      timestamp: "2026-12-08T12:00:00.000Z",
    });
    expect(networkRequest).not.toHaveBeenCalled();
  });

  it("creates a fresh timestamp for each invocation", async () => {
    vi.stubEnv("XORN_NETWORK", "TESTNET");
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-08T12:00:00.000Z"));
    const first = await GET().json();
    vi.advanceTimersByTime(1000);
    const second = await GET().json();
    expect(second.timestamp).toBe("2026-12-08T12:00:01.000Z");
    expect(second.timestamp).not.toBe(first.timestamp);
  });

  it("fails closed when the configured network is unsupported", () => {
    vi.stubEnv("XORN_NETWORK", "MAINNET");
    expect(() => GET()).toThrow("Invalid XORN environment");
  });
});
