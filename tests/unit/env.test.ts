import { describe, expect, it } from "vitest";
import { parseEnvironment } from "@/config/env";

describe("environment boundary", () => {
  it.each([
    { STELLAR_RPC_URL: "http://127.0.0.1" },
    { STELLAR_HORIZON_URL: "https://horizon.stellar.org" },
    { STELLAR_REQUEST_TIMEOUT_MS: "0" },
    { STELLAR_REQUEST_TIMEOUT_MS: "Infinity" },
    { STELLAR_MAX_XDR_BYTES: "65537" },
  ])("rejects unsupported endpoints and unsafe limits", (input) =>
    expect(() => parseEnvironment(input)).toThrow("Invalid XORN environment"),
  );
  it("defaults to Testnet without requiring secrets or RPC", () => {
    expect(parseEnvironment({})).toMatchObject({
      XORN_NETWORK: "TESTNET",
      STELLAR_RPC_URL: "https://soroban-testnet.stellar.org",
      STELLAR_REQUEST_TIMEOUT_MS: 8000,
    });
  });
  it.each(["MAINNET", "testnet", "", null, 1])(
    "rejects unsupported network %s",
    (network) => {
      expect(() => parseEnvironment({ XORN_NETWORK: network })).toThrow(
        "must be TESTNET",
      );
    },
  );
  it("does not echo sensitive values in validation errors", () => {
    expect(() =>
      parseEnvironment({ XORN_NETWORK: "sensitive-input-value" }),
    ).toThrow(/^Invalid XORN environment:/);
  });
});
