import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { Networks } from "@stellar/stellar-sdk/base";
import { TransactionForm } from "@/components/transactions/transaction-form";
import { TransactionInspector } from "@/components/inspector/transaction-inspector";
import { SimulationResult } from "@/components/transactions/simulation-result";
import { intelligenceTransport } from "../fixtures/intelligence-transport";
import { emptySimulation } from "@/core/simulation";
import { nativeAsset } from "@/core/stellar/assets";
import { SOURCE, RECIPIENT } from "../fixtures/stellar";
vi.mock("server-only", () => ({}));
const context = vi.hoisted(() => ({
  state: {} as Record<string, unknown>,
  refresh: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/providers/wallet-provider", () => ({
  useWallet: () => ({
    state: context.state,
    refresh: context.refresh,
    getSnapshot: () => context.state,
  }),
}));
beforeEach(() => {
  context.state = {
    status: "CONNECTED",
    authorized: true,
    address: SOURCE,
    networkStatus: "TESTNET",
    network: { name: "Testnet", passphrase: Networks.TESTNET },
    fundingStatus: "FUNDED",
  };
});
afterEach(() => vi.useRealTimers());
function successResult(hash: string, freshnessMs = 60000) {
  const result = emptySimulation("SUCCESS");
  result.ledger = 100;
  result.evidence.diagnostics = [];
  result.evidence.authorizations = [];
  result.evidence.transactionData = "AAAA";
  result.evidence.returnValue = {
    type: "scvVoid",
    supported: true,
    value: null,
  };
  result.transaction = {
    sourceAccount: SOURCE,
    recipient: RECIPIENT,
    amount: "102500000",
    contractId: nativeAsset().contractId,
    decimals: 7,
  };
  result.fees.preliminary = "100";
  result.fees.minimumResource = "1000";
  return {
    ...result,
    originalHash: hash,
    validUntil: new Date(
      Date.parse(result.timestamp) + freshnessMs,
    ).toISOString(),
    expiresAt: new Date(Date.now() + 300000).toISOString(),
  };
}
function registry() {
  return {
    network: "TESTNET",
    assets: [
      {
        ...nativeAsset(),
        verification: "VERIFIED",
        support: "SUPPORTED",
        ledger: 100,
        verifiedAt: new Date().toISOString(),
        rawMetadata: { name: "native", symbol: "native", decimal: 7 },
        reason: null,
      },
    ],
    error: null,
  };
}
function mockTransport(
  options: { deferSimulation?: boolean; freshnessMs?: number } = {},
) {
  let finish!: (value: Response) => void;
  const fetcher = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async (url, init) => {
      if (url === "/api/stellar/assets") return Response.json(registry());
      const body = JSON.parse(String(init?.body));
      if (url === "/api/transactions/build")
        return Response.json({
          intent: body.intent,
          draft: {
            id: crypto.randomUUID(),
            intentId: body.intent.id,
            network: "TESTNET",
            sourceAccount: SOURCE,
            recipient: RECIPIENT,
            asset: registry().assets[0],
            amount: body.intent.expectedAmount,
            unsignedXdr: "AAAA",
            hash: "a".repeat(64),
            accountSequence: "100",
            transactionSequence: "101",
            createdAt: new Date().toISOString(),
            expiresAt: new Date(Date.now() + 300000).toISOString(),
            timeBounds: {
              minTime: "0",
              maxTime: String(Math.floor(Date.now() / 1000) + 300),
            },
            preliminaryFee: "100",
            status: "BUILT",
          },
        });
      if (url === "/api/transactions/intelligence") {
        if (options.deferSimulation)
          return new Promise((resolve) => {
            finish = resolve;
          });
        return Response.json(
          intelligenceTransport(
            successResult("a".repeat(64), options.freshnessMs),
          ),
        );
      }
      throw new Error("Offline test: unexpected endpoint");
    });
  return { fetcher, finish: (response: Response) => finish(response) };
}
async function fill() {
  fireEvent.change(screen.getByLabelText("Recipient public account"), {
    target: { value: RECIPIENT },
  });
  fireEvent.change(screen.getByLabelText("Amount in XLM"), {
    target: { value: "10.25" },
  });
  await userEvent.click(screen.getByRole("checkbox"));
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Build and Simulate" }),
    ).toBeEnabled(),
  );
}
describe("real unsigned-workflow interface with explicit offline transport fixtures", () => {
  it("explains disabled simulation and recovers failed asset/funding checks explicitly", async () => {
    context.state = {
      ...context.state,
      fundingStatus: "UNKNOWN",
      balanceStatus: "ERROR",
    };
    const { fetcher } = mockTransport();
    let first = true;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (...args: Parameters<typeof fetcher>) => {
        if (first) {
          first = false;
          return Response.json(
            {
              error: {
                code: "RPC_UNAVAILABLE",
                message: "Asset verification unavailable",
              },
            },
            { status: 503 },
          );
        }
        return fetcher(...args);
      }),
    );
    context.refresh.mockImplementationOnce(async () => {
      context.state = {
        ...context.state,
        fundingStatus: "FUNDED",
        balanceStatus: "READY",
      };
    });
    render(<TransactionForm />);
    const retry = await screen.findByRole("button", {
      name: "Retry wallet and asset checks",
    });
    await waitFor(() => expect(retry).toBeEnabled());
    expect(
      screen.getByRole("button", { name: "Simulate and Verify" }),
    ).toBeDisabled();
    expect(
      screen.getByText(/Source funding has not been verified/),
    ).toBeVisible();
    await userEvent.click(retry);
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Simulate and Verify" }),
      ).toBeEnabled(),
    );
    expect(context.refresh).toHaveBeenCalled();
    expect(
      screen.queryByText("Simulation is waiting for:"),
    ).not.toBeInTheDocument();
  });
  it("captures a declaration, builds/simulates and renders neutral result coverage", async () => {
    const { fetcher } = mockTransport();
    render(<TransactionForm />);
    await fill();
    await userEvent.click(
      screen.getByRole("button", { name: "Build and Simulate" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Simulation results" }),
    ).toBeVisible();
    expect(
      screen.getByRole("region", { name: "Independent transaction intent" }),
    ).toBeVisible();
    expect(
      screen.getByText(/Security review has not run for this result/),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: /^send|^sign|^submit/i }),
    ).not.toBeInTheDocument();
    const request = fetcher.mock.calls.find(
      (call) => call[0] === "/api/transactions/build",
    );
    expect(JSON.parse(String(request?.[1]?.body)).intent.expectedAmount).toBe(
      "102500000",
    );
  });
  it("shows inline invalid input and does not build", async () => {
    const { fetcher } = mockTransport();
    render(<TransactionForm />);
    fireEvent.change(screen.getByLabelText("Recipient public account"), {
      target: { value: "invalid" },
    });
    fireEvent.change(screen.getByLabelText("Amount in XLM"), {
      target: { value: "1.00000001" },
    });
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Build and Simulate" }),
      ).toBeEnabled(),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Build and Simulate" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(/recipient/);
    expect(
      fetcher.mock.calls.filter(
        (call) => call[0] === "/api/transactions/build",
      ),
    ).toHaveLength(0);
  });
  it("blocks wrong networks and unfunded sources", async () => {
    mockTransport();
    context.state.networkStatus = "UNSUPPORTED_NETWORK";
    context.state.fundingStatus = "UNFUNDED";
    render(<TransactionForm />);
    expect(
      await screen.findByText(/Switch Varial to Stellar Testnet/),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Build and Simulate" }),
    ).toBeDisabled();
    expect(screen.getByText(/funding status is unavailable/)).toBeVisible();
  });
  it("prevents duplicate simulation and discards late responses on input change", async () => {
    const x = mockTransport({ deferSimulation: true });
    render(<TransactionForm />);
    await fill();
    await userEvent.click(
      screen.getByRole("button", { name: "Build and Simulate" }),
    );
    await waitFor(() =>
      expect(
        x.fetcher.mock.calls.filter(
          (call) => call[0] === "/api/transactions/intelligence",
        ),
      ).toHaveLength(1),
    );
    expect(
      screen.getByRole("button", { name: "Building and simulating…" }),
    ).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Amount in XLM"), {
      target: { value: "2" },
    });
    await act(async () =>
      x.finish(
        Response.json(intelligenceTransport(successResult("a".repeat(64)))),
      ),
    );
    expect(
      screen.queryByRole("heading", { name: "Simulation results" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Independent transaction intent" }),
    ).not.toBeInTheDocument();
  });
  it.each([
    { address: RECIPIENT },
    {
      networkStatus: "UNSUPPORTED_NETWORK",
      network: { name: "Public", passphrase: Networks.PUBLIC },
    },
    {
      status: "DISCONNECTED",
      authorized: false,
      address: null,
      networkStatus: "UNKNOWN",
      network: null,
    },
  ])(
    "invalidates on wallet identity, network or connection change: %j",
    async (change) => {
      mockTransport();
      const view = render(<TransactionForm />);
      await fill();
      await userEvent.click(
        screen.getByRole("button", { name: "Build and Simulate" }),
      );
      await screen.findByRole("heading", { name: "Simulation results" });
      context.state = { ...context.state, ...change };
      view.rerender(<TransactionForm />);
      await waitFor(() =>
        expect(screen.getByRole("checkbox")).not.toBeChecked(),
      );
      expect(
        screen.queryByRole("heading", { name: "Simulation results" }),
      ).not.toBeInTheDocument();
    },
  );
  it("invalidates stale simulation evidence under the documented freshness policy", async () => {
    const x = mockTransport({ freshnessMs: 200 });
    render(<TransactionForm />);
    await fill();
    await userEvent.click(
      screen.getByRole("button", { name: "Build and Simulate" }),
    );
    await screen.findByRole("heading", { name: "Simulation results" });
    await waitFor(() =>
      expect(
        screen.queryByRole("heading", { name: "Simulation results" }),
      ).not.toBeInTheDocument(),
    );
    expect(
      screen.queryByRole("heading", { name: "Simulation results" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("STALE_SIMULATION");
    expect(x.fetcher).toHaveBeenCalled();
  });
  it("keeps Inspector simulation wallet-independent and distinct from decoding", async () => {
    const decoded = {
      sourceAccount: SOURCE,
      sequence: "101",
      fee: "100",
      feeXlm: "0.00001",
      network: "TESTNET",
      hash: "a".repeat(64),
      signatures: { count: 0, present: false, verified: false },
      operationCount: 1,
      operations: [],
      limitations: [],
      coverage: {
        supportedOperations: 1,
        unsupportedOperations: 0,
        unsupportedValues: 0,
        simulation: "NOT_RUN",
        securityAnalysis: "NOT_RUN",
      },
    };
    vi.spyOn(globalThis, "fetch").mockImplementation(async (url) =>
      url === "/api/stellar/decode"
        ? Response.json({
            transaction: decoded,
            warnings: [],
            coverage: decoded.coverage,
            simulation: { eligible: true, reason: null },
          })
        : Response.json(intelligenceTransport(successResult(decoded.hash))),
    );
    render(<TransactionInspector />);
    fireEvent.change(
      screen.getByRole("textbox", { name: "Transaction envelope XDR" }),
      {
        target: { value: "AAAA" },
      },
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Decode Transaction" }),
    );
    await screen.findByRole("heading", { name: "Decoded transaction" });
    const simulate = screen.getByRole("button", {
      name: "Simulate Transaction",
    });
    expect(simulate).toBeEnabled();
    await userEvent.click(simulate);
    expect(
      await screen.findByRole("heading", { name: "Simulation results" }),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Decoded transaction" }),
    ).toBeVisible();
  });
  it("shows actual failure messages without a safety result", () => {
    const result = successResult("a".repeat(64));
    result.status = "FAILED";
    result.error = {
      code: "SIMULATION_FAILED",
      message: "HostError: synthetic rejection",
      retryable: false,
    };
    render(<SimulationResult result={result} originalXdr="offline fixture" />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "HostError: synthetic rejection",
    );
    expect(screen.getByText(/Security analysis: not run/)).toBeVisible();
  });
});
