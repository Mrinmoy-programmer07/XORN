import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import { IntelligencePanel } from "@/components/analysis/intelligence-panel";
import { AuthorizationTree } from "@/components/analysis/authorization-tree";
import { TransactionInspector } from "@/components/inspector/transaction-inspector";
import { useSimulation } from "@/hooks/use-simulation";
import { emptySimulation } from "@/core/simulation";
import { nativeContractId } from "@/core/transactions/input";
import type { AnalysisAsset, AuthorizationEntry } from "@/core/analysis";
import { intelligenceTransport } from "../fixtures/intelligence-transport";
import { SOURCE, RECIPIENT } from "../fixtures/stellar";
function transport() {
  const sim = emptySimulation("SUCCESS");
  sim.originalHash = "a".repeat(64);
  sim.ledger = 100;
  sim.validUntil = new Date(Date.parse(sim.timestamp) + 60000).toISOString();
  sim.expiresAt = new Date(Date.parse(sim.timestamp) + 300000).toISOString();
  sim.transaction = {
    sourceAccount: SOURCE,
    recipient: RECIPIENT,
    amount: "1",
    contractId: nativeContractId(),
    decimals: 7,
  };
  sim.evidence.transactionData = "AAAA";
  sim.evidence.returnValue = { type: "scvVoid", supported: true, value: null };
  sim.evidence.authorizations = [];
  sim.evidence.diagnostics = [];
  sim.fees.preliminary = "100";
  sim.fees.minimumResource = "1000";
  return intelligenceTransport(sim);
}
const asset: AnalysisAsset = {
  contractId: nativeContractId(),
  identity: { kind: "NATIVE" },
  symbol: "XLM",
  issuer: null,
  decimals: 7,
  eventFormat: "SAC",
  assetString: "native",
  evidenceId: "metadata",
};
function entry(): AuthorizationEntry {
  return {
    id: "auth-entry",
    credentialType: "sorobanCredentialsSourceAccount",
    authorizer: SOURCE,
    identitySource: "OPERATION_SOURCE",
    authorization: "REQUESTED",
    signatureState: "SOURCE_ACCOUNT_REQUIRED",
    nonce: null,
    expirationLedger: null,
    support: "UNSUPPORTED",
    evidence: ["auth"],
    limitations: ["Synthetic authorization UI fixture."],
    root: {
      id: "root",
      parentId: null,
      invocationType: "sorobanAuthorizedFunctionTypeContractFn",
      authorizer: SOURCE,
      contractId: nativeContractId(),
      functionName: "transfer",
      arguments: [{ type: "scvI128", supported: true, value: "1" }],
      support: "SUPPORTED",
      evidence: ["auth"],
      limitations: [],
      children: [
        {
          id: "child",
          parentId: "root",
          invocationType: "UNSUPPORTED_CREATION_SCOPE",
          authorizer: SOURCE,
          contractId: null,
          functionName: null,
          arguments: [],
          children: [],
          evidence: ["auth"],
          support: "UNSUPPORTED",
          limitations: ["Unsupported fixture scope."],
        },
      ],
    },
  };
}
describe("Phase 5 UI with explicitly synthetic transport fixtures", () => {
  it("does not present incomplete evidence as zero or a security verdict", () => {
    const data = transport();
    render(
      <IntelligencePanel
        report={data.report}
        simulation={data.simulation}
        originalXdr="synthetic"
      />,
    );
    expect(
      screen.getByText(/No supported movements could be established/),
    ).toBeVisible();
    expect(screen.getByText(/Totals are unavailable/)).toBeVisible();
    expect(screen.getByText(/No safety verdict is generated/)).toBeVisible();
    expect(
      screen.queryByRole("button", { name: /^sign|^submit/ }),
    ).not.toBeInTheDocument();
  });
  it("renders supported gross flow independently from net and marks incomplete totals unknown", () => {
    const data = transport();
    data.report.movements = [
      {
        id: "movement",
        type: "TRANSFER",
        asset,
        from: SOURCE,
        to: RECIPIENT,
        amount: "100",
        humanAmount: "0.00001",
        direction: "OUTFLOW",
        basis: "PREDICTED_EXECUTION",
        evidence: ["event"],
        confidence: "SUPPORTED",
        explanation: "Synthetic movement fixture.",
      },
    ];
    data.report.aggregates = [
      {
        asset,
        reviewedAccount: SOURCE,
        supportedInflow: "90",
        supportedOutflow: "100",
        supportedNet: "-10",
        predictedInflow: null,
        predictedOutflow: null,
        predictedNet: null,
        movementCount: 2,
        uniqueRecipients: [RECIPIENT],
        uniqueSenders: [RECIPIENT],
        completeness: "PARTIAL",
        limitations: [],
      },
    ];
    render(
      <IntelligencePanel
        report={data.report}
        simulation={data.simulation}
        originalXdr="synthetic"
      />,
    );
    expect(screen.getByText("-10")).toBeVisible();
    expect(screen.getByText("Unknown: incomplete evidence")).toBeVisible();
    expect(screen.getByRole("table")).toBeVisible();
    expect(
      screen.getByText("Gross supported outflow").nextElementSibling,
    ).toHaveTextContent("100 base units");
  });
  it("expands individual authorization scopes and copies only supported decoded arguments", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    render(<AuthorizationTree entries={[entry()]} />);
    const scope = screen.getByText("UNSUPPORTED_CREATION_SCOPE / UNSUPPORTED");
    const details = scope.closest("details")!;
    expect(details.open).toBe(false);
    await userEvent.click(scope);
    expect(details.open).toBe(true);
    await userEvent.click(screen.getAllByText(/Decoded arguments/)[0]!);
    await userEvent.click(
      screen.getAllByRole("button", { name: "Copy supported arguments" })[0]!,
    );
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining('"value":"1"'),
    );
    expect(
      screen.getAllByRole("link", {
        name: "View supporting authorization evidence",
      })[0],
    ).toHaveAttribute("href", "#evidence-auth");
  });
  it("uses one wallet-free intelligence request and invalidates on reviewed-account change", async () => {
    const data = transport();
    const decoded = {
      sourceAccount: SOURCE,
      sequence: "101",
      fee: "100",
      feeXlm: "0.00001",
      network: "TESTNET",
      hash: data.simulation.originalHash,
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
    const fetcher = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (url) =>
        Response.json(
          url === "/api/stellar/decode"
            ? {
                transaction: decoded,
                warnings: [],
                coverage: decoded.coverage,
                simulation: { eligible: true, reason: null },
              }
            : data,
        ),
      );
    render(<TransactionInspector />);
    fireEvent.change(
      screen.getByRole("textbox", { name: "Transaction envelope XDR" }),
      { target: { value: "AAAA" } },
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Decode Transaction" }),
    );
    await screen.findByRole("heading", { name: "Decoded transaction" });
    await userEvent.click(
      screen.getByRole("button", { name: "Simulate Transaction" }),
    );
    await screen.findByRole("heading", {
      name: "The evidence behind the effects.",
    });
    expect(
      fetcher.mock.calls.filter(
        (c) => c[0] === "/api/transactions/intelligence",
      ),
    ).toHaveLength(1);
    expect(
      fetcher.mock.calls.filter((c) => c[0] === "/api/simulate"),
    ).toHaveLength(0);
    fireEvent.change(
      screen.getByLabelText("Reviewed public account (optional)"),
      { target: { value: RECIPIENT } },
    );
    expect(
      screen.queryByRole("heading", {
        name: "The evidence behind the effects.",
      }),
    ).not.toBeInTheDocument();
  });
  it("rejects a report paired with a different simulation context", async () => {
    const data = transport();
    data.report.ledger = 101;
    vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json(data));
    const hook = renderHook(() => useSimulation({ intelligence: true }));
    await act(async () => {
      await hook.result.current.run("synthetic", "a".repeat(64));
    });
    expect(hook.result.current.report).toBeNull();
    expect(hook.result.current.error).toContain("unavailable or invalid");
  });
  it("rejects a silently changed transaction-source review default", async () => {
    const data = transport();
    data.report.reviewedAccount = RECIPIENT;
    vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json(data));
    const hook = renderHook(() => useSimulation({ intelligence: true }));
    await act(async () => {
      await hook.result.current.run("synthetic", "a".repeat(64));
    });
    expect(hook.result.current.report).toBeNull();
  });
});
