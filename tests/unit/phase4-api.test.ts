// @vitest-environment node
import { beforeEach, describe, it, expect, vi } from "vitest";
import { POST as build } from "@/app/api/transactions/build/route";
import { POST as simulate } from "@/app/api/simulate/route";
import { GET as assets } from "@/app/api/stellar/assets/route";
import { captureIntent } from "@/core/transactions/intent";
import { emptySimulation } from "@/core/simulation";
import { nativeAsset } from "@/core/stellar/assets";
import { BlockchainError } from "@/core/stellar/errors";
import { createAccountAccess } from "@/server/account-access";
import { transferForm } from "../fixtures/phase4";
vi.mock("server-only", () => ({}));
const { prepare, run, verify } = vi.hoisted(() => ({
  prepare: vi.fn(),
  run: vi.fn(),
  verify: vi.fn(),
}));
vi.mock("@/core/transactions/builder", () => ({ buildTransfer: prepare }));
vi.mock("@/core/simulation/simulator", () => ({ simulateUnsigned: run }));
vi.mock("@/core/stellar/assets", async (original) => ({
  ...(await original<typeof import("@/core/stellar/assets")>()),
  verifyNativeAsset: verify,
}));
beforeEach(() => {
  prepare.mockReset();
  run.mockReset();
  verify.mockReset();
});
const request = (body: unknown) =>
  new Request("http://localhost/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
describe("bounded unsigned build/simulation APIs", () => {
  it("requires independently supplied intent and returns only unsigned preparation", async () => {
    const intent = captureIntent(transferForm);
    prepare.mockResolvedValue({
      intent,
      draft: { unsignedXdr: "offline fixture" },
    });
    const response = await build(request({ input: transferForm, intent }));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(prepare).toHaveBeenCalledWith(
      transferForm,
      expect.objectContaining({ network: "TESTNET" }),
      undefined,
      expect.any(Date),
      expect.objectContaining({ id: intent.id }),
    );
    expect(JSON.stringify(await response.json())).not.toContain('"signed"');
  });
  it.each(["MAINNET", "FUTURENET", "UNKNOWN"])(
    "rejects %s at both API input boundaries",
    async (network) => {
      expect(
        (
          await build(
            request({
              input: { ...transferForm, network },
              intent: captureIntent(transferForm),
            }),
          )
        ).status,
      ).toBe(400);
      expect((await simulate(request({ xdr: "AAAA", network }))).status).toBe(
        400,
      );
      expect(prepare).not.toHaveBeenCalled();
      expect(run).not.toHaveBeenCalled();
    },
  );
  it("rejects extra endpoints/secrets, missing intent, malformed JSON and oversized bodies", async () => {
    expect(
      (
        await simulate(
          request({
            network: "TESTNET",
            xdr: "AAAA",
            rpcUrl: "https://evil.test",
          }),
        )
      ).status,
    ).toBe(400);
    expect((await build(request({ input: transferForm }))).status).toBe(400);
    const invalid = new Request("http://localhost", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{",
    });
    expect((await build(invalid)).status).toBe(400);
    expect(
      (await simulate(request({ network: "TESTNET", xdr: "A".repeat(100000) })))
        .status,
    ).toBe(413);
  });
  it("returns normalized unavailable outcomes rather than inventing success", async () => {
    const result = emptySimulation();
    result.error = {
      code: "RPC_TIMEOUT",
      message: "Request timed out.",
      retryable: true,
    };
    run.mockResolvedValue(result);
    const response = await simulate(
      request({ network: "TESTNET", xdr: "AAAA" }),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      status: "UNAVAILABLE",
      prepared: null,
      error: { code: "RPC_TIMEOUT" },
    });
  });
  it("returns verified registry entries and honest unavailable metadata", async () => {
    verify.mockResolvedValue({
      ...nativeAsset(),
      verification: "VERIFIED",
      support: "SUPPORTED",
      ledger: 100,
      verifiedAt: new Date().toISOString(),
      rawMetadata: { decimal: 7, name: "native", symbol: "native" },
      reason: null,
    });
    const result = await assets(
      new Request("http://localhost/api/stellar/assets"),
    );
    expect(result.status).toBe(200);
    expect(await result.json()).toMatchObject({
      assets: [{ verification: "VERIFIED", decimals: 7 }],
    });
    verify.mockRejectedValue(
      new BlockchainError("NETWORK_MISMATCH", "Wrong network."),
    );
    const missing = await assets(
      new Request("http://localhost/api/stellar/assets"),
    );
    expect(await missing.json()).toMatchObject({
      assets: [{ support: "UNAVAILABLE" }],
      error: { code: "NETWORK_MISMATCH" },
    });
  });
  it("refuses caller-controlled registry networks and caps configured concurrency", async () => {
    expect(
      (
        await assets(
          new Request("http://localhost/api/stellar/assets?network=MAINNET"),
        )
      ).status,
    ).toBe(400);
    const access = createAccountAccess(() => 0, {
      concurrent: 2,
      perMinute: 20,
    });
    const a = access.enter(),
      b = access.enter();
    expect(access.enter()).toBeNull();
    a?.();
    b?.();
    expect(access.enter()).not.toBeNull();
  });
});
