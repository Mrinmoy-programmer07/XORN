// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/playground/health/route";
import { getDemoConfig } from "@/config/playground";
import { createStellarClient } from "@/core/stellar/client";
import { createAccountService } from "@/core/stellar/account";
import { nativeAsset, verifyNativeAsset } from "@/core/stellar/assets";
import { nativeContractId } from "@/core/transactions/input";
import { SOURCE, RECIPIENT } from "../fixtures/stellar";
import { StrKey } from "@stellar/stellar-sdk/base";
vi.mock("server-only", () => ({}));
vi.mock("@/config/playground", () => ({ getDemoConfig: vi.fn() }));
vi.mock("@/core/stellar/client", () => ({ createStellarClient: vi.fn() }));
vi.mock("@/core/stellar/account", () => ({ createAccountService: vi.fn() }));
vi.mock("@/core/stellar/assets", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/core/stellar/assets")>()),
  verifyNativeAsset: vi.fn(),
}));
const alternate = StrKey.encodeEd25519PublicKey(new Uint8Array(32).fill(44));
const config = {
  source: SOURCE,
  recipient: RECIPIENT,
  alternate,
  token: nativeContractId(),
};
const latest = vi.fn();
const account = vi.fn();
beforeEach(() => {
  latest
    .mockReset()
    .mockResolvedValue({ sequence: 100, closeTime: "1797620000" });
  account
    .mockReset()
    .mockImplementation(async (address) => ({ address, exists: true }));
  vi.mocked(getDemoConfig).mockReturnValue(config);
  vi.mocked(createStellarClient).mockReturnValue({
    getLatestLedger: latest,
  } as unknown as ReturnType<typeof createStellarClient>);
  vi.mocked(createAccountService).mockReturnValue({ getAccount: account });
  vi.mocked(verifyNativeAsset).mockResolvedValue({
    ...nativeAsset(),
    verification: "VERIFIED",
    support: "SUPPORTED",
  });
});
describe("Phase 9 health readiness with mocked verified adapter boundaries", () => {
  it("does not report all scenarios ready when the alternate recipient is unconfigured", async () => {
    vi.mocked(getDemoConfig).mockReturnValue({
      ...config,
      alternate: undefined,
    });
    const response = await GET();
    const { data } = await response.json();
    expect(response.status).toBe(200);
    expect(data.ready).toBe(false);
    expect(
      data.scenarios.find(
        (s: { id: string }) => s.id === "unexpected-recipient",
      ).available,
    ).toBe(false);
  });
  it("reports per-scenario unavailable accounts without inventing readiness", async () => {
    account.mockImplementation(async (address) => ({
      address,
      exists: address !== alternate,
    }));
    const { data } = await (await GET()).json();
    expect(data.ready).toBe(false);
    expect(
      data.scenarios.find(
        (s: { id: string }) => s.id === "unexpected-recipient",
      ).available,
    ).toBe(false);
    expect(
      data.scenarios.find((s: { id: string }) => s.id === "legitimate-payment")
        .available,
    ).toBe(true);
  });
  it("reports ready only when prerequisites for all six scenarios are observed", async () => {
    const response = await GET();
    const { data } = await response.json();
    expect(data.ready).toBe(true);
    expect(data.scenarios).toHaveLength(6);
    expect(
      data.scenarios.every((s: { available: boolean }) => s.available),
    ).toBe(true);
    expect(data.execution).toMatchObject({ enabled: false, artifact: null });
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
  it("missing configuration cannot be ready", async () => {
    vi.mocked(getDemoConfig).mockReturnValue(null);
    const { data } = await (await GET()).json();
    expect(data.ready).toBe(false);
    expect(
      data.scenarios.every((s: { available: boolean }) => !s.available),
    ).toBe(true);
  });
  it("network adapter failure exposes neither readiness nor exception details", async () => {
    latest.mockRejectedValueOnce(new Error("untrusted upstream detail"));
    const response = await GET();
    const body = await response.json();
    expect(response.status).toBe(500);
    expect(body.success).toBe(false);
    expect(body.data).toBeUndefined();
    expect(JSON.stringify(body)).not.toContain("untrusted upstream detail");
  });
});
