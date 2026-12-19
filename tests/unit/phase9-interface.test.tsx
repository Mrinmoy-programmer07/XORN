import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { afterEach, describe, it, expect, vi } from "vitest";
import { Playground } from "@/components/playground/playground";
import { scenarioAvailability } from "@/core/playground/registry";
import { nativeContractId } from "@/core/transactions/input";
import { SOURCE, RECIPIENT } from "../fixtures/stellar";
import { TransactionInspector } from "@/components/inspector/transaction-inspector";
import * as decoder from "@/core/stellar/decoder";
vi.mock("server-only", () => ({}));
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  sessionStorage.clear();
  window.history.replaceState(null, "", "/");
});
describe("Phase 9 wallet-free interface with mocked transport", () => {
  it.each(["MAINNET", "APPROVAL", "SIGNED"])(
    "Inspector rejects %s handoff without analysis or transferred eligibility",
    async (kind) => {
      const decode = vi.spyOn(decoder, "decodeTransaction").mockReturnValue({
        signatures: { present: kind === "SIGNED" },
      } as ReturnType<typeof decoder.decodeTransaction>);
      sessionStorage.setItem(
        "xorn.inspector.handoff",
        JSON.stringify({
          origin: "PLAYGROUND",
          network: kind === "MAINNET" ? "MAINNET" : "TESTNET",
          xdr: "synthetic-transport",
          ...(kind === "APPROVAL" ? { artifact: "fabricated" } : {}),
        }),
      );
      window.history.replaceState(null, "", "/inspector?source=playground");
      const fetcher = vi.fn();
      vi.stubGlobal("fetch", fetcher);
      render(<TransactionInspector />);
      await waitFor(() =>
        expect(sessionStorage.getItem("xorn.inspector.handoff")).toBeNull(),
      );
      expect(
        screen.getByRole("textbox", { name: /transaction envelope/i }),
      ).toHaveValue("");
      expect(
        screen.queryByText(/Unsigned Playground example loaded/),
      ).not.toBeInTheDocument();
      expect(fetcher).not.toHaveBeenCalled();
      expect(decode).toHaveBeenCalledTimes(kind === "SIGNED" ? 1 : 0);
    },
  );
  it("preserves catalog failures across selection and recovers through explicit retry", async () => {
    const fetcher = vi
      .fn()
      .mockRejectedValueOnce(new Error("Catalog offline"))
      .mockResolvedValueOnce(
        Response.json({
          network: "TESTNET",
          scenarios: scenarioAvailability({
            source: SOURCE,
            recipient: RECIPIENT,
            token: nativeContractId(),
          }),
        }),
      );
    vi.stubGlobal("fetch", fetcher);
    render(<Playground />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Catalog offline",
    );
    fireEvent.click(screen.getByRole("button", { name: /Excessive transfer/ }));
    expect(screen.getByRole("alert")).toHaveTextContent("Catalog offline");
    expect(
      screen.queryByText("Loading demo availability…"),
    ).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Retry scenario configuration" }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Run live scenario" }),
      ).toBeEnabled(),
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it("shows unavailable state without wallet, signing or submission controls", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json({
          network: "TESTNET",
          scenarios: scenarioAvailability(null),
        }),
      ),
    );
    render(<Playground />);
    expect(
      screen.getByRole("heading", { name: "Security Playground" }),
    ).toBeVisible();
    await screen.findByText(/Operator demo configuration is missing/);
    expect(
      screen.getByRole("button", { name: "Run live scenario" }),
    ).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: /sign|submit|connect wallet/i }),
    ).not.toBeInTheDocument();
  });
  it("prevents duplicate runs, sends predefined ID only, and reports failure without fallback", async () => {
    let rejectRun: (reason: Error) => void = () => {};
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          network: "TESTNET",
          scenarios: scenarioAvailability({
            source: SOURCE,
            recipient: RECIPIENT,
            token: nativeContractId(),
          }),
        }),
      )
      .mockImplementationOnce(
        () =>
          new Promise((_resolve, reject) => {
            rejectRun = reject;
          }),
      );
    vi.stubGlobal("fetch", fetcher);
    render(<Playground />);
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Run live scenario" }),
      ).toBeEnabled(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Run live scenario" }));
    expect(
      screen.getByRole("button", { name: /Running live Testnet/ }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: /Excessive transfer/ }),
    ).toBeDisabled();
    expect(JSON.parse(fetcher.mock.calls[1]![1].body)).toEqual({
      scenarioId: "legitimate-payment",
      evidenceMode: "LIVE_TESTNET",
    });
    rejectRun(new Error("RPC unavailable"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "RPC unavailable",
    );
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it("Inspector handoff consumes unsigned XDR only and never automatically analyzes", async () => {
    const xdr = "synthetic-unsigned-ui-transport";
    vi.spyOn(decoder, "decodeTransaction").mockReturnValue({
      signatures: { present: false },
    } as ReturnType<typeof decoder.decodeTransaction>);
    sessionStorage.setItem(
      "xorn.inspector.handoff",
      JSON.stringify({ origin: "PLAYGROUND", network: "TESTNET", xdr }),
    );
    window.history.replaceState(null, "", "/inspector?source=playground");
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    render(<TransactionInspector />);
    expect(
      await screen.findByText(/Unsigned Playground example loaded/),
    ).toBeVisible();
    expect(
      screen.getByRole("textbox", { name: /transaction envelope/i }),
    ).toHaveValue(xdr);
    expect(sessionStorage.getItem("xorn.inspector.handoff")).toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
  });
});
