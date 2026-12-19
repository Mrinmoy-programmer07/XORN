import { ExecutionProvider } from "@/providers/execution-provider";
import {
  act,
  render as baseRender,
  renderHook,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, it, vi, expect } from "vitest";
import { Networks } from "@stellar/stellar-sdk/base";
import { TransactionForm } from "@/components/transactions/transaction-form";
import { useTransactionReview } from "@/hooks/use-transaction-review";
import { captureIntent } from "@/core/transactions/intent";
import { securityIntentSchema } from "@/core/security/intent";
import { reviewResultSchema } from "@/core/transactions/review-types";
import { transferInputSchema } from "@/core/transactions/input";
import {
  eligibleReviewTransport,
  verifiedRegistryTransport,
} from "../fixtures/review-transport";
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
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
function render(ui: React.ReactNode) {
  return baseRender(ui, { wrapper: ExecutionProvider });
}
function request() {
  const input = transferInputSchema.parse({
    network: "TESTNET",
    sourceAccount: SOURCE,
    recipient: RECIPIENT,
    assetId: "testnet-xlm-sac",
    amount: "1",
    maximumFee: "100000",
  });
  return {
    mode: "BUILD_AND_REVIEW" as const,
    input,
    intent: securityIntentSchema.parse(captureIntent(input)),
    wallet: {
      account: SOURCE,
      passphrase: Networks.TESTNET as Networks.TESTNET,
    },
  };
}
async function fill() {
  fireEvent.change(screen.getByLabelText("Recipient public account"), {
    target: { value: RECIPIENT },
  });
  fireEvent.change(screen.getByLabelText("Amount in XLM"), {
    target: { value: "1" },
  });
  fireEvent.change(screen.getByLabelText(/Declared maximum fee/), {
    target: { value: "100000" },
  });
  await userEvent.click(screen.getByRole("checkbox"));
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Simulate and Verify" }),
    ).toBeEnabled(),
  );
}
function transport() {
  let expiresAt = "";
  return vi.fn(async (url: string, init?: RequestInit) => {
    if (url.includes("assets"))
      return Response.json(verifiedRegistryTransport());
    const body = JSON.parse(String(init?.body));
    if (url.endsWith("/validate"))
      return Response.json({
        valid: true,
        reviewId: "10000000-0000-4000-8000-000000000007",
        preparedHash: "e".repeat(64),
        expiresAt,
        latestLedger: 100,
        limitations: [],
      });
    const value = reviewResultSchema.parse(eligibleReviewTransport(body));
    expiresAt = value.expiresAt!;
    return Response.json(value);
  });
}
describe("Phase 7 frontend with synthetic transport only", () => {
  it("rejects a revalidation response that changes the authenticated expiry", async () => {
    const input = request(),
      value = eligibleReviewTransport(input);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(value)));
    const hook = renderHook(() => useTransactionReview());
    await act(async () => {
      await hook.result.current.run(input);
    });
    expect(hook.result.current.status).toBe("ELIGIBLE");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json({
          valid: true,
          reviewId: value.reviewId,
          preparedHash: "e".repeat(64),
          expiresAt: new Date(
            Date.parse(value.expiresAt!) + 1000,
          ).toISOString(),
          latestLedger: 100,
          limitations: [],
        }),
      ),
    );
    await act(async () => {
      await hook.result.current.revalidate();
    });
    expect(hook.result.current.review).toBeNull();
    expect(hook.result.current.status).toBe("STALE");
  });
  it("rejects a fabricated eligible response without an artifact", async () => {
    const input = request(),
      value = { ...eligibleReviewTransport(input), artifact: null };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(value)));
    const hook = renderHook(() => useTransactionReview());
    await act(async () => {
      await hook.result.current.run(input);
    });
    expect(hook.result.current.review).toBeNull();
    expect(hook.result.current.status).toBe("ERROR");
  });
  it("uses a single unified review request from the Transactions form and revalidates explicitly", async () => {
    const fetcher = transport();
    vi.stubGlobal("fetch", fetcher);
    render(<TransactionForm />);
    await fill();
    await userEvent.click(
      screen.getByRole("button", { name: "Simulate and Verify" }),
    );
    expect(
      await screen.findByText(
        "Security review complete. Ready for signing review.",
      ),
    ).toBeVisible();
    expect(fetcher.mock.calls.map((c) => c[0])).toEqual([
      "/api/stellar/assets",
      "/api/transactions/review",
    ]);
    const body = JSON.parse(String(fetcher.mock.calls[1]![1]?.body));
    expect(body.mode).toBe("BUILD_AND_REVIEW");
    expect(body.intent.expectedAmount).toBe("10000000");
    expect(body).not.toHaveProperty("report");
    expect(body).not.toHaveProperty("eligibleForSigningReview");
    await userEvent.click(
      screen.getByRole("button", { name: "Revalidate review integrity" }),
    );
    expect(
      await screen.findByText(/Review integrity verified at Testnet ledger/),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", {
        name: /^sign transaction|^submit transaction|bypass/i,
      }),
    ).toBeNull();
  });
  it.each(["address", "network", "disconnect"])(
    "invalidates the review after wallet %s changes",
    async (change) => {
      vi.stubGlobal("fetch", transport());
      const view = render(<TransactionForm />);
      await fill();
      await userEvent.click(
        screen.getByRole("button", { name: "Simulate and Verify" }),
      );
      await screen.findByText(
        "Security review complete. Ready for signing review.",
      );
      if (change === "address") context.state.address = RECIPIENT;
      if (change === "network") {
        context.state.networkStatus = "UNSUPPORTED_NETWORK";
        context.state.network = { passphrase: Networks.PUBLIC };
      }
      if (change === "disconnect") context.state.status = "DISCONNECTED";
      view.rerender(<TransactionForm />);
      expect(
        screen.queryByText(
          "Security review complete. Ready for signing review.",
        ),
      ).toBeNull();
      expect(
        screen.queryByRole("button", { name: "Revalidate review integrity" }),
      ).toBeNull();
    },
  );
  it("invalidates the review when transaction fields change", async () => {
    vi.stubGlobal("fetch", transport());
    render(<TransactionForm />);
    await fill();
    await userEvent.click(
      screen.getByRole("button", { name: "Simulate and Verify" }),
    );
    await screen.findByText(
      "Security review complete. Ready for signing review.",
    );
    fireEvent.change(screen.getByLabelText("Amount in XLM"), {
      target: { value: "2" },
    });
    expect(
      screen.queryByRole("heading", { name: "Security review" }),
    ).toBeNull();
  });
  it("gates duplicate requests, shows loading and discards a canceled late response", async () => {
    const input = request();
    let finish!: (r: Response) => void;
    const fetcher = vi.fn(
      () =>
        new Promise<Response>((r) => {
          finish = r;
        }),
    );
    vi.stubGlobal("fetch", fetcher);
    const hook = renderHook(() => useTransactionReview());
    let pending!: Promise<unknown>;
    act(() => {
      pending = hook.result.current.run(input);
    });
    expect(hook.result.current.status).toBe("REVIEWING");
    await act(async () => {
      await hook.result.current.run(input);
    });
    expect(fetcher).toHaveBeenCalledOnce();
    act(() => hook.result.current.invalidate());
    expect(
      (fetcher.mock.calls[0] as unknown as [string, RequestInit])[1].signal
        ?.aborted,
    ).toBe(true);
    await act(async () => {
      finish(Response.json(eligibleReviewTransport(input)));
      await pending;
    });
    expect(hook.result.current.review).toBeNull();
    expect(hook.result.current.status).toBe("INVALIDATED");
  });
  it("expires authenticated presentation and never extends it after validation", async () => {
    vi.useFakeTimers();
    const input = request(),
      value = eligibleReviewTransport(input);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(value)));
    const hook = renderHook(() => useTransactionReview());
    await act(async () => {
      await hook.result.current.run(input);
    });
    expect(hook.result.current.status).toBe("ELIGIBLE");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60001);
    });
    expect(hook.result.current.review).toBeNull();
    expect(hook.result.current.status).toBe("EXPIRED");
  });
  it("clears artifact eligibility when server revalidation fails", async () => {
    const input = request();
    vi.stubGlobal("fetch", transport());
    const hook = renderHook(() => useTransactionReview());
    await act(async () => {
      await hook.result.current.run(input);
    });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json(
          {
            success: false,
            schemaVersion: "1.0",
            requestId: crypto.randomUUID(),
            error: {
              code: "REVIEW_STALE",
              message: "Review again.",
              retryable: false,
            },
          },
          { status: 409 },
        ),
      ),
    );
    await act(async () => {
      await hook.result.current.revalidate();
    });
    expect(hook.result.current.review).toBeNull();
    expect(hook.result.current.status).toBe("STALE");
  });
});
