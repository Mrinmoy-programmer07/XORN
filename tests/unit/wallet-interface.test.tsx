import { ExecutionProvider } from "@/providers/execution-provider";
import { StrictMode } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, it, expect, vi } from "vitest";
import { Networks } from "@stellar/stellar-sdk/base";
import {
  WalletProvider,
  fetchWalletAccount,
} from "@/providers/wallet-provider";
import { WalletDropdown } from "@/components/wallet/wallet-dropdown";
import { TransactionWalletWorkspace } from "@/components/wallet/transaction-wallet-workspace";
import InspectorPage from "@/app/inspector/page";
import { SOURCE } from "../fixtures/stellar";
import { walletAdapter, walletAccount } from "../fixtures/wallet";
import { walletAccountResponseSchema } from "@/core/wallet/account";
beforeEach(() => sessionStorage.clear());
describe("global wallet interface", () => {
  it("starts the official watcher only for authorized sessions and stops it on disconnect", async () => {
    const adapter = walletAdapter(),
      stop = vi.fn();
    adapter.watchChanges = vi.fn().mockResolvedValue(stop);
    const user = userEvent.setup();
    render(
      <WalletProvider
        adapter={adapter}
        accountReader={vi.fn().mockResolvedValue(walletAccount())}
      >
        <ExecutionProvider>
          <TransactionWalletWorkspace />
        </ExecutionProvider>
      </WalletProvider>,
    );
    expect(await screen.findByText("10.25 XLM")).toBeVisible();
    await waitFor(() => expect(adapter.watchChanges).toHaveBeenCalledOnce());
    await user.click(screen.getByRole("button", { name: "Disconnect Wallet" }));
    expect(stop).toHaveBeenCalledOnce();
  });
  it("offers installation guidance and retry detection without an extension", async () => {
    const adapter = walletAdapter();
    vi.mocked(adapter.installed).mockResolvedValue(false);
    render(
      <WalletProvider adapter={adapter}>
        <WalletDropdown />
      </WalletProvider>,
    );
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", { name: "Wallet connection details" }),
    );
    expect(
      await screen.findByRole("link", { name: "Install Varial" }),
    ).toHaveAttribute("href", "https://varialwallet.com/");
    expect(
      screen.getByRole("button", { name: "Retry detection" }),
    ).toBeVisible();
    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });
  it("renders disconnected transactions with a real connect action", async () => {
    sessionStorage.setItem("xorn.wallet.restore", "off");
    render(
      <WalletProvider adapter={walletAdapter()}>
        <ExecutionProvider>
          <TransactionWalletWorkspace />
        </ExecutionProvider>
      </WalletProvider>,
    );
    expect(
      await screen.findByRole("button", { name: "Connect Varial Wallet" }),
    ).toBeEnabled();
    expect(screen.getByText(/No wallet is connected/)).toBeVisible();
    expect(
      screen.getByText(
        /Unsigned native XLM transfers and real Testnet simulation are available/,
      ),
    ).toBeVisible();
  });
  it("connects through a permission action and shows exact real-service totals", async () => {
    sessionStorage.setItem("xorn.wallet.restore", "off");
    const adapter = walletAdapter();
    const read = vi.fn().mockResolvedValue(walletAccount());
    const user = userEvent.setup();
    render(
      <WalletProvider adapter={adapter} accountReader={read}>
        <ExecutionProvider>
          <TransactionWalletWorkspace />
        </ExecutionProvider>
      </WalletProvider>,
    );
    await user.click(
      await screen.findByRole("button", { name: "Connect Varial Wallet" }),
    );
    expect(await screen.findByText("10.25 XLM")).toBeVisible();
    expect(screen.getByText(SOURCE)).toBeVisible();
    expect(screen.getByText(/not spendable/)).toBeVisible();
    expect(adapter.requestAccess).toHaveBeenCalledOnce();
    await user.click(screen.getByRole("button", { name: "Disconnect Wallet" }));
    await waitFor(() =>
      expect(screen.queryByText("10.25 XLM")).not.toBeInTheDocument(),
    );
  });
  it("shows unsupported network text and never fetches balances", async () => {
    const adapter = walletAdapter();
    vi.mocked(adapter.network).mockResolvedValue({
      name: "Testnet",
      passphrase: Networks.PUBLIC,
    });
    const read = vi.fn();
    render(
      <WalletProvider adapter={adapter} accountReader={read}>
        <ExecutionProvider>
          <TransactionWalletWorkspace />
        </ExecutionProvider>
      </WalletProvider>,
    );
    expect(await screen.findByText(/Balance reads are paused/)).toBeVisible();
    expect(read).not.toHaveBeenCalled();
  });
  it("shows unfunded guidance without turning connectivity into failure", async () => {
    const result = walletAccountResponseSchema.parse({
      network: "TESTNET",
      retrievedAt: "2026-12-15T19:00:00.000Z",
      account: {
        address: SOURCE,
        exists: false,
        balances: null,
        error: {
          code: "ACCOUNT_NOT_FOUND",
          message: "Absent",
          retryable: false,
        },
      },
    });
    render(
      <WalletProvider
        adapter={walletAdapter()}
        accountReader={vi.fn().mockResolvedValue(result)}
      >
        <ExecutionProvider>
          <TransactionWalletWorkspace />
        </ExecutionProvider>
      </WalletProvider>,
    );
    expect(
      await screen.findByText(/Your Varial wallet is connected, but/),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "official Testnet funding tools" }),
    ).toBeVisible();
    expect(screen.queryByText("0 XLM")).not.toBeInTheDocument();
  });
  it("supports dropdown address copy and refresh controls", async () => {
    const user = userEvent.setup();
    const read = vi.fn().mockResolvedValue(walletAccount());
    render(
      <WalletProvider adapter={walletAdapter()} accountReader={read}>
        <WalletDropdown />
      </WalletProvider>,
    );
    await user.click(
      await screen.findByRole("button", { name: /Varial · GAFQ/ }),
    );
    await user.click(screen.getByRole("button", { name: "Copy address" }));
    expect(await screen.findByText("Address copied.")).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Refresh connection" }),
    ).toBeEnabled();
    expect(screen.getByText("10.25 XLM")).toBeVisible();
  });
  it("keeps global session state when route children change and tolerates StrictMode", async () => {
    const adapter = walletAdapter(),
      read = vi.fn().mockResolvedValue(walletAccount());
    const tree = (route: React.ReactNode) => (
      <StrictMode>
        <WalletProvider adapter={adapter} accountReader={read}>
          <WalletDropdown />
          {route}
        </WalletProvider>
      </StrictMode>
    );
    const view = render(
      tree(
        <ExecutionProvider>
          <TransactionWalletWorkspace />
        </ExecutionProvider>,
      ),
    );
    expect(await screen.findByText("10.25 XLM")).toBeVisible();
    view.rerender(tree(<InspectorPage />));
    expect(
      screen.getByRole("textbox", { name: "Transaction envelope XDR" }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: /Varial · GAFQ/ })).toBeVisible();
    expect(adapter.requestAccess).not.toHaveBeenCalled();
  });
  it("leaves the Inspector usable while disconnected", async () => {
    const adapter = walletAdapter();
    vi.mocked(adapter.installed).mockResolvedValue(false);
    render(
      <WalletProvider adapter={adapter}>
        <InspectorPage />
      </WalletProvider>,
    );
    expect(
      screen.getByRole("button", { name: "Decode Transaction" }),
    ).toBeEnabled();
    expect(
      screen.getByRole("textbox", { name: "Transaction envelope XDR" }),
    ).toBeVisible();
  });
  it("rejects malformed and mismatched account responses", async () => {
    const fetch = vi.spyOn(globalThis, "fetch");
    fetch.mockResolvedValueOnce(Response.json({ network: "MAINNET" }));
    await expect(
      fetchWalletAccount(SOURCE, new AbortController().signal),
    ).rejects.toMatchObject({ detail: { code: "BALANCE_FETCH_FAILED" } });
    fetch.mockResolvedValueOnce(Response.json(walletAccount().account));
    await expect(
      fetchWalletAccount(SOURCE, new AbortController().signal),
    ).rejects.toMatchObject({ detail: { code: "BALANCE_FETCH_FAILED" } });
    fetch.mockRestore();
  });
});
