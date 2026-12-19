import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { afterEach, describe, it, expect, vi } from "vitest";
import { ApiConsole } from "@/components/developers/api-console";
import { analysisBoundary } from "@xorn/sdk";
import * as sdk from "@xorn/sdk";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
describe("Developer console with explicitly mocked transport", () => {
  it("surfaces constructor failures and releases the request controls", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    vi.spyOn(sdk, "XornClient").mockImplementationOnce(function () {
      throw new sdk.XornError(
        "INVALID_CONFIGURATION",
        "Use HTTPS or loopback for development.",
      );
    } as unknown as typeof sdk.XornClient);
    render(<ApiConsole />);
    fireEvent.click(
      screen.getByRole("button", { name: "Execute read-only request" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "INVALID_CONFIGURATION",
    );
    expect(
      screen.getByRole("button", { name: "Execute read-only request" }),
    ).toBeEnabled();
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("does not prepopulate results or expose execution routes", () => {
    render(<ApiConsole />);
    expect(
      screen.queryByRole("heading", { name: "Structured response JSON" }),
    ).not.toBeInTheDocument();
    expect(screen.getAllByRole("option")).toHaveLength(5);
    expect(
      screen.queryByRole("option", { name: /submit|sign/i }),
    ).not.toBeInTheDocument();
  });
  it("validates intent and XDR before sending a request", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    render(<ApiConsole />);
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "analyze" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Execute read-only request" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "valid independent intent",
    );
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("renders a real-request-shaped response, measured HTTP status and copy examples", async () => {
    const fetcher = vi.fn().mockResolvedValue(
      Response.json({
        apiVersion: "1",
        schemaVersion: "1.0",
        success: true,
        requestId: crypto.randomUUID(),
        data: {
          apiVersion: "1",
          network: "TESTNET",
          available: true,
          readiness: {
            rpcVerified: true,
            latestLedger: 100,
            status: "READY",
          },
          timestamp: new Date().toISOString(),
          boundary: analysisBoundary,
          limitations: [],
        },
      }),
    );
    vi.stubGlobal("fetch", fetcher);
    render(<ApiConsole />);
    fireEvent.click(
      screen.getByRole("button", { name: "Execute read-only request" }),
    );
    await screen.findByRole("heading", { name: "Structured response JSON" });
    expect(screen.getByText(/HTTP status: 200/)).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Copy response JSON" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Copy SDK, fetch and cURL requests"),
    ).toBeInTheDocument();
    expect(fetcher.mock.calls[0]![0]).toContain("/api/v1/health");
  });
  it("disables duplicate requests and displays structured failures", async () => {
    let resolve!: (response: Response) => void;
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>((r) => (resolve = r))),
    );
    render(<ApiConsole />);
    fireEvent.click(
      screen.getByRole("button", { name: "Execute read-only request" }),
    );
    expect(
      screen.getByRole("button", { name: "Request in progress…" }),
    ).toBeDisabled();
    resolve(
      Response.json(
        {
          apiVersion: "1",
          schemaVersion: "1.0",
          requestId: crypto.randomUUID(),
          success: false,
          error: {
            code: "RATE_LIMITED",
            message: "Wait before retrying.",
            retryable: true,
          },
        },
        { status: 429 },
      ),
    );
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("RATE_LIMITED"),
    );
  });
});
