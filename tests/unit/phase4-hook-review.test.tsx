import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { emptySimulation } from "@/core/simulation";
import { useSimulation } from "@/hooks/use-simulation";

describe("simulation response identity binding", () => {
  it("rejects failed evidence belonging to a different transaction", async () => {
    const value = emptySimulation("FAILED");
    Object.assign(value, {
      originalHash: "b".repeat(64),
      ledger: 100,
      expiresAt: new Date(Date.now() + 300000).toISOString(),
      validUntil: new Date(Date.parse(value.timestamp) + 60000).toISOString(),
      transaction: {
        sourceAccount: "synthetic",
        recipient: "synthetic",
        amount: "1",
        contractId: "synthetic",
        decimals: 7,
      },
      error: {
        code: "SIMULATION_FAILED",
        message: "synthetic failure",
        retryable: false,
      },
    });
    value.evidence.diagnostics = [];
    value.fees.preliminary = "100";
    vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json(value));
    const hook = renderHook(useSimulation);
    await act(async () => {
      await hook.result.current.run("synthetic XDR", "a".repeat(64));
    });
    expect(hook.result.current.result).toBeNull();
    expect(hook.result.current.error).toContain("does not match");
  });
  it("does not retain success without a freshness deadline", async () => {
    const value = emptySimulation("SUCCESS");
    value.originalHash = "a".repeat(64);
    vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json(value));
    const hook = renderHook(useSimulation);
    await act(async () => {
      await hook.result.current.run("synthetic XDR", "a".repeat(64));
    });
    expect(hook.result.current.result).toBeNull();
    expect(hook.result.current.error).toContain("unavailable or invalid");
  });
});
