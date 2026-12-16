import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TransactionInspector } from "@/components/inspector/transaction-inspector";

// UI transport fixture only; real SDK decoding is tested separately offline.
const result = {
  transaction: {
    sourceAccount: "test-source",
    sequence: "9007199254740993",
    fee: "100",
    feeXlm: "0.00001",
    network: "TESTNET",
    hash: "a".repeat(64),
    signatures: { count: 1, verified: false },
    operationCount: 1,
    operations: [
      {
        index: 0,
        kind: "CONTRACT_INVOCATION",
        operationType: "invokeHostFunction",
        contractId: "test-contract",
        functionName: "transfer",
        arguments: [],
        rawXdr: "fixture",
      },
    ],
  },
  warnings: ["Test structure, not security evidence."],
  coverage: {
    supportedOperations: 1,
    unsupportedOperations: 0,
    simulation: "NOT_RUN",
    securityAnalysis: "NOT_RUN",
  },
};
describe("functional structural inspector", () => {
  it("validates input, sends explicit Testnet context, displays structure and copies JSON", async () => {
    const user = userEvent.setup();
    const fetcher = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(JSON.stringify(result)));
    render(<TransactionInspector />);
    await user.click(
      screen.getByRole("button", { name: "Decode Transaction" }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Paste a Base64");
    expect(fetcher).not.toHaveBeenCalled();
    await user.type(
      screen.getByRole("textbox", { name: "Transaction envelope XDR" }),
      "AAAA",
    );
    await user.click(
      screen.getByRole("button", { name: "Decode Transaction" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Decoded transaction" }),
    ).toBeVisible();
    expect(fetcher).toHaveBeenCalledWith(
      "/api/stellar/decode",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ xdr: "AAAA", network: "TESTNET" }),
      }),
    );
    expect(screen.getByText("9007199254740993")).toBeVisible();
    expect(screen.getByText("Function: transfer")).toBeVisible();
    expect(screen.getByText(/1 present/)).toBeVisible();
    const clipboard = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue();
    await user.click(screen.getByRole("button", { name: "Copy decoded JSON" }));
    expect(clipboard).toHaveBeenCalledWith(JSON.stringify(result, null, 2));
    await user.click(screen.getByRole("button", { name: "Clear input" }));
    expect(
      screen.getByRole("textbox", { name: "Transaction envelope XDR" }),
    ).toHaveValue("");
    expect(
      screen.queryByRole("heading", { name: "Decoded transaction" }),
    ).not.toBeInTheDocument();
  });
  it("displays API errors without leaving the form stuck in loading", async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({ error: { message: "Invalid transaction envelope." } }),
        { status: 400 },
      ),
    );
    render(<TransactionInspector />);
    await user.type(
      screen.getByRole("textbox", { name: "Transaction envelope XDR" }),
      "AAAA",
    );
    await user.click(
      screen.getByRole("button", { name: "Decode Transaction" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid transaction envelope.",
    );
    expect(
      screen.getByRole("button", { name: "Decode Transaction" }),
    ).toBeEnabled();
  });
  it("discards stale responses when cleared during loading", async () => {
    let finish!: (response: Response) => void;
    vi.spyOn(globalThis, "fetch").mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const user = userEvent.setup();
    render(<TransactionInspector />);
    fireEvent.change(
      screen.getByRole("textbox", { name: "Transaction envelope XDR" }),
      {
        target: { value: "AAAA" },
      },
    );
    await user.click(
      screen.getByRole("button", { name: "Decode Transaction" }),
    );
    expect(screen.getByRole("button", { name: /Decoding/ })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Clear input" }));
    finish(new Response(JSON.stringify(result)));
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Decode Transaction" }),
      ).toBeEnabled(),
    );
    expect(
      screen.queryByRole("heading", { name: "Decoded transaction" }),
    ).not.toBeInTheDocument();
  });
});
