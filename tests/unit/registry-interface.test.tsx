import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { it, expect, vi, afterEach } from "vitest";
import { SecurityRegistry } from "@/components/registry/security-registry";
import { registryLimitations } from "@/core/registry/contracts";
import { CONTRACT, SOURCE } from "../fixtures/stellar";
const base = {
  name: "XORN Security Attestation Registry",
  network: "TESTNET",
  contractId: null,
  availability: "NOT_CONFIGURED",
  version: null,
  wasmHash: null,
  ledger: null,
  verifiedAt: new Date().toISOString(),
  explorerUrl: null,
  limitations: registryLimitations,
};
function envelope(data: unknown) {
  return Response.json({
    success: true,
    schemaVersion: "1.0",
    requestId: crypto.randomUUID(),
    data,
  });
}
afterEach(() => vi.unstubAllGlobals());
it("honestly disables verification without a configured deployment", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(envelope(base)));
  render(<SecurityRegistry />);
  expect(
    await screen.findByText(/No registry deployment is configured/),
  ).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Verify Registration" }),
  ).toBeDisabled();
  expect(
    screen.queryByRole("button", { name: /sign|submit/i }),
  ).not.toBeInTheDocument();
});
it("keeps missing-or-archived evidence unknown and clears results when inputs change", async () => {
  const registry = {
    ...base,
    contractId: CONTRACT,
    availability: "AVAILABLE",
    version: 1,
    wasmHash: "a".repeat(64),
    ledger: 100,
    explorerUrl: `https://stellar.expert/explorer/testnet/contract/${CONTRACT}`,
  };
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(envelope(registry))
    .mockResolvedValueOnce(
      envelope({
        registry,
        status: "ABSENT_OR_ARCHIVED",
        exists: null,
        record: null,
      }),
    );
  vi.stubGlobal("fetch", fetcher);
  render(<SecurityRegistry />);
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Verify Registration" }),
    ).toBeEnabled(),
  );
  fireEvent.change(screen.getByLabelText("Author public address"), {
    target: { value: SOURCE },
  });
  fireEvent.change(screen.getByLabelText(/Report fingerprint/), {
    target: { value: "b".repeat(64) },
  });
  fireEvent.click(screen.getByRole("button", { name: "Verify Registration" }));
  expect(await screen.findByText("ABSENT OR ARCHIVED")).toBeVisible();
  expect(screen.getByText(/not a verified false result/)).toBeVisible();
  fireEvent.change(screen.getByLabelText(/Report fingerprint/), {
    target: { value: "c".repeat(64) },
  });
  expect(screen.queryByText("ABSENT OR ARCHIVED")).not.toBeInTheDocument();
  expect(fetcher).toHaveBeenCalledTimes(2);
});
