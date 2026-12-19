import { securityIntentSchema } from "@/core/security/intent";
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Networks } from "@stellar/stellar-sdk/base";
import {
  ExecutionPanel,
  ConfirmationPanel,
} from "@/components/transactions/execution-panel";
import {
  ExecutionProvider,
  useExecution,
} from "@/providers/execution-provider";
import { captureIntent } from "@/core/transactions/intent";
import {
  transferInputSchema,
  nativeContractId,
} from "@/core/transactions/input";
import { reviewResultSchema } from "@/core/transactions/review-types";
import { eligibleReviewTransport } from "../fixtures/review-transport";
import { SOURCE, RECIPIENT } from "../fixtures/stellar";
import { readActivity, saveActivity } from "@/core/transactions/activity";
import { ActivityList } from "@/components/activity/activity-list";
import {
  transactionStatusSchema,
  submissionResultSchema,
} from "@/core/transactions/execution-model";
vi.mock("server-only", () => ({}));
const wallet = vi.hoisted(() => ({
  state: {} as Record<string, unknown>,
  refresh: vi.fn(),
  refreshBalances: vi.fn(),
  signTransaction: vi.fn(),
  requestSignature: vi.fn(),
}));
vi.mock("@/providers/wallet-provider", () => ({
  useWallet: () => ({ ...wallet, getSnapshot: () => wallet.state }),
}));
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  wallet.state = {
    address: SOURCE,
    authorized: true,
    status: "CONNECTED",
    networkStatus: "TESTNET",
    network: { passphrase: Networks.TESTNET },
  };
  wallet.refresh.mockResolvedValue(undefined);
  wallet.refreshBalances.mockResolvedValue(undefined);
  wallet.requestSignature.mockResolvedValue("synthetic-signed");
  wallet.signTransaction.mockImplementation(async (_xdr, _address, review) => {
    await review.beforeRequest();
    review.assertCurrent();
    return wallet.requestSignature();
  });
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value() {
      this.open = true;
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value() {
      this.open = false;
    },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
function fixture() {
  const input = transferInputSchema.parse({
    network: "TESTNET",
    sourceAccount: SOURCE,
    recipient: RECIPIENT,
    assetId: "testnet-xlm-sac",
    amount: "1",
    maximumFee: "100000",
  });
  const review = reviewResultSchema.parse(
    eligibleReviewTransport({
      mode: "BUILD_AND_REVIEW",
      input,
      intent: securityIntentSchema.parse(captureIntent(input)),
      wallet: { account: SOURCE, passphrase: Networks.TESTNET },
    }),
  );
  const hash = review.analysis.security.preparedTransactionHash!,
    reviewId = review.reviewId;
  const validation = {
    valid: true,
    hash,
    reviewId,
    expiresAt: review.expiresAt,
    latestLedger: 100,
    signer: SOURCE,
    summary: {
      source: SOURCE,
      recipient: RECIPIENT,
      contract: nativeContractId(),
      amount: "10000000",
      fee: "1100",
    },
    limitations: [],
  };
  const status = {
    hash,
    network: "TESTNET",
    status: "NOT_FOUND",
    ledger: null,
    latestLedger: 100,
    observedAt: new Date().toISOString(),
    receipt: null,
    errorCode: null,
    errorResultXdr: null,
    limitations: [],
  };
  const submission = {
    hash,
    network: "TESTNET",
    state: "PENDING_CONFIRMATION",
    submissionStatus: "PENDING",
    submittedAt: new Date().toISOString(),
    latestLedger: 100,
    errorResultXdr: null,
    status: null,
    reviewId,
    limitations: [],
  };
  const record = {
    hash,
    source: SOURCE,
    network: "TESTNET" as const,
    submittedAt: new Date().toISOString(),
    status: "SUBMITTING" as const,
    reviewId,
    ledger: null,
  };
  const confirmed = {
    ...status,
    status: "CONFIRMED",
    ledger: 101,
    receipt: {
      hash,
      network: "TESTNET",
      status: "CONFIRMED",
      ledger: 101,
      ledgerCloseTime: new Date().toISOString(),
      feeCharged: "1000",
      declared: validation.summary,
      observedTransfer: null,
      reviewId: null,
      explorerUrl: `https://stellar.expert/explorer/testnet/tx/${hash}`,
      limitations: ["Synthetic receipt for UI tests only."],
    },
  };
  return { review, validation, status, submission, record, confirmed };
}
describe("Phase 8 synthetic interface transport; no real wallet or broadcast", () => {
  it.each(["wallet-read", "approval"])(
    "invalidates the actual UI review clock during %s without enabling submission",
    async (stage) => {
      const f = fixture(),
        fetcher = vi.fn().mockResolvedValue(Response.json(f.validation));
      vi.stubGlobal("fetch", fetcher);
      const expire = () =>
        vi
          .spyOn(Date, "now")
          .mockReturnValue(Date.parse(f.review.expiresAt!) + 1);
      wallet.signTransaction.mockImplementation(
        async (_xdr, _address, review) => {
          if (stage === "wallet-read") expire();
          await review.beforeRequest();
          await wallet.requestSignature();
          expire();
          review.assertCurrent();
          return "synthetic-signed";
        },
      );
      render(
        <ExecutionProvider>
          <ExecutionPanel review={f.review} />
        </ExecutionProvider>,
      );
      fireEvent.click(
        screen.getByRole("button", { name: "Review signing request" }),
      );
      fireEvent.click(
        screen.getByRole("button", { name: "Request Varial signature" }),
      );
      await screen.findByRole("alert");
      expect(
        screen.queryByRole("button", { name: "Review Testnet submission" }),
      ).not.toBeInTheDocument();
      expect(
        fetcher.mock.calls.some(
          ([path]) =>
            String(path).endsWith("/submit") ||
            String(path).endsWith("/validate-signed"),
        ),
      ).toBe(false);
      if (stage === "wallet-read") {
        expect(wallet.requestSignature).not.toHaveBeenCalled();
        expect(fetcher).not.toHaveBeenCalled();
      }
    },
  );
  it.each([SOURCE, RECIPIENT, null])(
    "requires a verified matching source for failed Activity metadata: %s",
    async (sourceAccount) => {
      const f = fixture();
      saveActivity(f.record);
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          Response.json({
            ...f.status,
            status: "FAILED",
            ledger: 101,
            sourceAccount,
            errorResultXdr: "synthetic-result",
          }),
        ),
      );
      render(<ActivityList />);
      fireEvent.click(
        screen.getByRole("button", { name: "Check this hash on Testnet" }),
      );
      if (sourceAccount === SOURCE)
        await waitFor(() =>
          expect(readActivity(SOURCE)[0]?.status).toBe("FAILED"),
        );
      else {
        await screen.findByText(/source cannot be matched/);
        expect(readActivity(SOURCE)[0]?.status).toBe("SUBMITTING");
      }
    },
  );
  it("rejects receipt hash/ledger mismatches and unsupported confirmation claims", () => {
    const f = fixture();
    for (const value of [
      { ...f.confirmed, receipt: null },
      { ...f.confirmed, ledger: 102 },
      {
        ...f.confirmed,
        receipt: { ...f.confirmed.receipt, hash: "f".repeat(64) },
      },
      { ...f.confirmed, status: "NOT_FOUND" },
    ])
      expect(transactionStatusSchema.safeParse(value).success).toBe(false);
    expect(
      submissionResultSchema.safeParse({ ...f.submission, state: "CONFIRMED" })
        .success,
    ).toBe(false);
    expect(
      submissionResultSchema.safeParse({
        ...f.submission,
        state: "CONFIRMED",
        status: {
          ...f.confirmed,
          hash: "f".repeat(64),
          receipt: { ...f.confirmed.receipt, hash: "f".repeat(64) },
        },
      }).success,
    ).toBe(false);
  });
  it("updates account-scoped Activity metadata from a verified manual refresh", async () => {
    const f = fixture();
    saveActivity(f.record);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json(f.confirmed)),
    );
    render(<ActivityList />);
    fireEvent.click(
      screen.getByRole("button", { name: "Check this hash on Testnet" }),
    );
    await waitFor(() =>
      expect(readActivity(SOURCE)[0]?.status).toBe("CONFIRMED"),
    );
    expect(readActivity(RECIPIENT)).toEqual([]);
    expect(localStorage.getItem(`xorn.activity.TESTNET.${SOURCE}`)).not.toMatch(
      /receipt|artifact|signedXdr/,
    );
  });
  it("cancels an Activity lookup when the connected account changes", async () => {
    const f = fixture();
    saveActivity(f.record);
    let resolve!: (response: Response) => void, signal!: AbortSignal;
    vi.stubGlobal(
      "fetch",
      vi.fn((_url, options) => {
        signal = options.signal;
        return new Promise<Response>((done) => {
          resolve = done;
        });
      }),
    );
    const view = render(<ActivityList />);
    fireEvent.click(
      screen.getByRole("button", { name: "Check this hash on Testnet" }),
    );
    wallet.state = { ...wallet.state, address: RECIPIENT };
    view.rerender(<ActivityList />);
    expect(signal.aborted).toBe(true);
    await act(async () => resolve(Response.json(f.confirmed)));
    expect(
      screen.queryByText(/network status CONFIRMED/),
    ).not.toBeInTheDocument();
    expect(readActivity(SOURCE)[0]?.status).toBe("SUBMITTING");
    expect(readActivity(RECIPIENT)).toEqual([]);
  });
  it("does not authenticate tampered Activity ownership from another account's confirmed hash", async () => {
    const f = fixture();
    saveActivity(f.record);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json({
          ...f.confirmed,
          receipt: {
            ...f.confirmed.receipt,
            declared: { ...f.confirmed.receipt.declared, source: RECIPIENT },
          },
        }),
      ),
    );
    render(<ActivityList />);
    fireEvent.click(
      screen.getByRole("button", { name: "Check this hash on Testnet" }),
    );
    await screen.findByText(/source cannot be matched to this account/);
    expect(readActivity(SOURCE)[0]?.status).toBe("SUBMITTING");
  });
  it("requires two distinct confirmations, validates the signature and preserves pending hash after disconnect", async () => {
    const f = fixture(),
      calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        calls.push(url);
        return Response.json(
          url.endsWith("submit")
            ? f.submission
            : url.includes("status?")
              ? f.status
              : f.validation,
        );
      }),
    );
    render(
      <ExecutionProvider>
        <ExecutionPanel review={f.review} />
        <ConfirmationPanel />
      </ExecutionProvider>,
    );
    expect(wallet.signTransaction).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: "Review signing request" }),
    );
    expect(screen.getByRole("dialog")).toHaveTextContent(SOURCE);
    expect(wallet.signTransaction).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: "Request Varial signature" }),
    );
    await screen.findByRole("button", { name: "Review Testnet submission" });
    expect(wallet.signTransaction).toHaveBeenCalledWith(
      f.review.preparedXdr,
      SOURCE,
      expect.objectContaining({
        beforeRequest: expect.any(Function),
        assertCurrent: expect.any(Function),
      }),
    );
    expect(calls).toEqual([
      "/api/transactions/prepare-signing",
      "/api/transactions/validate-signed",
    ]);
    fireEvent.click(
      screen.getByRole("button", { name: "Review Testnet submission" }),
    );
    expect(screen.getByRole("dialog")).toHaveTextContent(
      /broadcasts a real Testnet transaction/,
    );
    expect(calls).not.toContain("/api/transactions/submit");
    fireEvent.click(
      screen.getByRole("button", { name: "Submit exact signed transaction" }),
    );
    await screen.findByRole("heading", { name: "PENDING CONFIRMATION" });
    expect(
      screen.getByRole("region", { name: "Transaction confirmation" }),
    ).toHaveFocus();
    expect(wallet.refreshBalances).not.toHaveBeenCalled();
    expect(screen.queryByText("TRACKING")).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: "View the transaction outcome and receipt",
      }),
    ).toHaveAttribute("href", "#transaction-confirmation");
    wallet.state = { status: "DISCONNECTED", address: null };
    fireEvent.click(
      screen.getByRole("button", { name: "Refresh network status" }),
    );
    await screen.findByRole("heading", { name: "NOT FOUND" });
    expect(screen.getByText(`Testnet hash: ${f.record.hash}`)).toBeVisible();
    const stored = JSON.stringify(readActivity(SOURCE));
    expect(stored).not.toMatch(
      /synthetic-signed|synthetic-prepared|artifact|signedXdr/,
    );
  });
  it("never opens the wallet after failed preflight and rejects mismatched validation", async () => {
    const f = fixture();
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ ...f.validation, hash: "a".repeat(64) }),
        ),
    );
    render(
      <ExecutionProvider>
        <ExecutionPanel review={f.review} />
      </ExecutionProvider>,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Review signing request" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Request Varial signature" }),
    );
    await screen.findByRole("alert");
    expect(wallet.requestSignature).not.toHaveBeenCalled();
  });
  it("retains unknown outcomes, prevents a second payment and refreshes balances only after confirmation", async () => {
    const f = fixture(),
      fetcher = vi
        .fn()
        .mockRejectedValueOnce(new Error("lost response"))
        .mockResolvedValue(Response.json(f.confirmed));
    vi.stubGlobal("fetch", fetcher);
    const { result } = renderHook(useExecution, { wrapper: ExecutionProvider });
    await act(() =>
      result.current.broadcast({ signedXdr: "synthetic" }, f.record),
    );
    expect(result.current.tracking?.record.status).toBe("UNKNOWN_OUTCOME");
    await expect(
      result.current.broadcast({}, { ...f.record, hash: "f".repeat(64) }),
    ).rejects.toThrow(/unresolved/);
    await act(() => result.current.check());
    expect(result.current.tracking?.record.status).toBe("CONFIRMED");
    expect(wallet.refreshBalances).toHaveBeenCalledOnce();
    await act(() => result.current.check());
    expect(wallet.refreshBalances).toHaveBeenCalledOnce();
  });
  it("aborts status polling on unmount", async () => {
    const f = fixture();
    let signal: AbortSignal | undefined;
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(Response.json(f.submission))
        .mockImplementation((_url, options) => {
          signal = options.signal;
          return new Promise(() => {});
        }),
    );
    const { result, unmount } = renderHook(useExecution, {
      wrapper: ExecutionProvider,
    });
    await act(() => result.current.broadcast({}, f.record));
    void result.current.check();
    await waitFor(() => expect(signal).toBeDefined());
    unmount();
    expect(signal!.aborted).toBe(true);
  });
  it("retains verified confirmation and receipt when a later lookup is not found or unavailable", async () => {
    const f = fixture();
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          ...f.submission,
          state: "CONFIRMED",
          status: f.confirmed,
        }),
      )
      .mockResolvedValueOnce(Response.json(f.status))
      .mockResolvedValueOnce(
        Response.json({ ...f.status, status: "RPC_UNAVAILABLE" }),
      );
    vi.stubGlobal("fetch", fetcher);
    const { result } = renderHook(useExecution, { wrapper: ExecutionProvider });
    await act(() => result.current.broadcast({}, f.record));
    for (const missing of ["NOT_FOUND", "RPC_UNAVAILABLE"]) {
      await act(() => result.current.check());
      expect(result.current.tracking?.record.status).toBe("CONFIRMED");
      expect(result.current.tracking?.status?.receipt?.hash).toBe(
        f.record.hash,
      );
      expect(result.current.tracking?.message).toContain(
        `Latest lookup: ${missing}`,
      );
    }
    expect(wallet.refreshBalances).toHaveBeenCalledOnce();
    expect(
      fetcher.mock.calls.filter(
        ([path]) => path === "/api/transactions/submit",
      ),
    ).toHaveLength(1);
  });
  it("does not accept fabricated confirmation without a matching receipt and ledger", async () => {
    const f = fixture();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json({
          ...f.submission,
          state: "CONFIRMED",
          status: { ...f.status, status: "CONFIRMED" },
        }),
      ),
    );
    const { result } = renderHook(useExecution, { wrapper: ExecutionProvider });
    await act(() => result.current.broadcast({}, f.record));
    expect(result.current.tracking?.record.status).toBe("UNKNOWN_OUTCOME");
    expect(wallet.refreshBalances).not.toHaveBeenCalled();
  });
  it("retains the specific submission error after read-only status refresh", async () => {
    const f = fixture();
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          Response.json(
            {
              error: {
                code: "REVIEW_EXPIRED",
                message: "The review expired. Request a new review.",
              },
            },
            { status: 410 },
          ),
        )
        .mockResolvedValue(Response.json(f.status)),
    );
    const { result } = renderHook(useExecution, { wrapper: ExecutionProvider });
    await act(() => result.current.broadcast({}, f.record));
    expect(result.current.tracking?.submissionError).toContain(
      "REVIEW_EXPIRED",
    );
    expect(result.current.tracking?.record.status).toBe("UNKNOWN_OUTCOME");
    await act(() => result.current.check());
    expect(result.current.tracking?.submissionError).toContain(
      "REVIEW_EXPIRED",
    );
    expect(result.current.tracking?.record.status).toBe("NOT_FOUND");
    expect(wallet.refreshBalances).not.toHaveBeenCalled();
  });
  it("scopes strict metadata by public account and rejects injected signed payloads", () => {
    const f = fixture();
    saveActivity(f.record);
    expect(readActivity(SOURCE)).toHaveLength(1);
    expect(readActivity(RECIPIENT)).toHaveLength(0);
    localStorage.setItem(
      `xorn.activity.TESTNET.${SOURCE}`,
      JSON.stringify([{ ...f.record, signedXdr: "secret" }]),
    );
    expect(readActivity(SOURCE)).toEqual([]);
  });
});
