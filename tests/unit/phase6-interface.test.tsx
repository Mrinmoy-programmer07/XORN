import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, it, expect, vi } from "vitest";
import { useSecurityAnalysis } from "@/hooks/use-security-analysis";
import { SecurityReportPanel } from "@/components/security/security-report";
import { TransactionInspector } from "@/components/inspector/transaction-inspector";
import {
  inspectorReviewTransport,
  securityTransport,
} from "../fixtures/security-transport";
import { SOURCE } from "../fixtures/stellar";
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
describe("Phase 6 security interface with explicit synthetic transport", () => {
  it("shows observational blocking, unknown effects and report export without an execution bypass", () => {
    const r = securityTransport();
    render(<SecurityReportPanel report={r.security} />);
    expect(screen.getByText(/Observational analysis/)).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Blocking reasons" }),
    ).toBeVisible();
    expect(screen.getByText(/Unknown; essential evidence/)).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Copy security report JSON" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Download security report JSON" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", {
        name: /sign transaction|submit transaction|bypass|override/i,
      }),
    ).toBeNull();
  });
  it("does not populate independent expectations from pasted XDR", async () => {
    render(<TransactionInspector />);
    const user = userEvent.setup();
    await user.click(
      screen.getByRole("checkbox", {
        name: "Verify separately declared intent",
      }),
    );
    expect(screen.getByLabelText("Expected source public account")).toHaveValue(
      "",
    );
    expect(
      screen.getByLabelText("Expected recipient public account"),
    ).toHaveValue("");
    expect(
      screen.getByLabelText("Expected exact amount in base units"),
    ).toHaveValue("");
    expect(
      screen.getByRole("button", { name: "Simulate and Verify" }),
    ).toBeDisabled();
  });
  it("posts only trusted-pipeline inputs and validates observational report context", async () => {
    const fixture = securityTransport(),
      fetcher = vi
        .fn()
        .mockResolvedValue(Response.json(inspectorReviewTransport(fixture)));
    vi.stubGlobal("fetch", fetcher);
    const { result } = renderHook(() => useSecurityAnalysis());
    await act(async () => {
      await result.current.run({
        xdr: "synthetic unsigned XDR",
        expectedHash: fixture.security.originalTransactionHash,
      });
    });
    expect(result.current.response?.security.verdict).toBe("INCONCLUSIVE");
    expect(JSON.parse(fetcher.mock.calls[0]![1].body)).toEqual({
      mode: "INSPECT_XDR",
      xdr: "synthetic unsigned XDR",
      network: "TESTNET",
    });
    expect(
      result.current.response?.security.eligibility.eligibleForSigningReview,
    ).toBe(false);
  });
  it("ignores late responses after invalidation and expires the report", async () => {
    let finish!: (v: Response) => void;
    const fixture = securityTransport();
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            finish = resolve;
          }),
      ),
    );
    const { result } = renderHook(() => useSecurityAnalysis());
    let pending!: Promise<unknown>;
    act(() => {
      pending = result.current.run({
        xdr: "fixture",
        expectedHash: fixture.security.originalTransactionHash,
      });
    });
    act(() => result.current.invalidate());
    await act(async () => {
      finish(Response.json(inspectorReviewTransport(fixture)));
      await pending;
    });
    expect(result.current.response).toBeNull();
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(Response.json(inspectorReviewTransport(fixture))),
    );
    await act(async () => {
      await result.current.run({
        xdr: "fixture",
        expectedHash: fixture.security.originalTransactionHash,
      });
    });
    expect(result.current.response).not.toBeNull();
    await act(async () => vi.advanceTimersByTimeAsync(60001));
    expect(result.current.response).toBeNull();
    expect(result.current.error).toMatch(/Review expired/);
  });
  it("rejects a report for a changed hash and clears old results", async () => {
    const fixture = securityTransport();
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(Response.json(inspectorReviewTransport(fixture))),
    );
    const { result } = renderHook(() => useSecurityAnalysis());
    await act(async () => {
      await result.current.run({
        xdr: "fixture",
        expectedHash: "f".repeat(64),
      });
    });
    expect(result.current.response).toBeNull();
    expect(result.current.error).toMatch(/does not match/);
  });
  it("runs wallet-independent observational Inspector security and invalidates on expectation edits", async () => {
    const fixture = securityTransport(),
      hash = fixture.security.originalTransactionHash;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url.includes("decode")
          ? Response.json({
              transaction: {
                hash,
                sourceAccount: SOURCE,
                sequence: "1",
                feeXlm: "0.00001",
                fee: "100",
                network: "TESTNET",
                signatures: { count: 0 },
                operations: [],
                operationCount: 0,
              },
              warnings: [],
              coverage: {
                supportedOperations: 0,
                unsupportedOperations: 0,
                unsupportedValues: 0,
              },
              simulation: { eligible: false, reason: "Synthetic UI scope" },
            })
          : Response.json(inspectorReviewTransport(fixture)),
      ),
    );
    render(<TransactionInspector />);
    fireEvent.change(screen.getByLabelText("Transaction envelope XDR"), {
      target: { value: "synthetic" },
    });
    await userEvent.click(
      screen.getByRole("button", { name: "Decode Transaction" }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Analyze Security" }),
      ).toBeEnabled(),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Analyze Security" }),
    );
    await screen.findByRole("heading", { name: "Security review" });
    await userEvent.click(
      screen.getByRole("checkbox", {
        name: "Verify separately declared intent",
      }),
    );
    expect(
      screen.queryByRole("heading", { name: "Security review" }),
    ).toBeNull();
  });
});
