import { render as baseRender, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { WalletProvider } from "@/providers/wallet-provider";
import { walletAdapter } from "../fixtures/wallet";
import { SideNav } from "@/ui/shell/side-nav";
import { WalletPanel } from "@/ui/shell/wallet-panel";
import { SidebarToggle } from "@/ui/shell/sidebar-toggle";
import { WalletControl } from "@/ui/shell/wallet-control";
import { AppShell } from "@/ui/shell/app-shell";
import { Hero } from "@/ui/overview/hero";
import { VerificationScene } from "@/ui/overview/verification-scene";
import { Anatomy } from "@/ui/overview/anatomy";
import { Scenarios } from "@/ui/overview/scenarios";
import { Overview } from "@/ui/overview/overview";
import { PortalIntro } from "@/ui/components/portal-intro";
import { LoadingValue } from "@/ui/components/loading-value";

vi.mock("next/navigation", () => ({ usePathname: () => "/inspector" }));
// WebGL scenes are verified in the browser; tests cover their HTML controls.
vi.mock("next/dynamic", () => ({ default: () => () => null }));

function render(ui: React.ReactNode) {
  const adapter = walletAdapter();
  vi.mocked(adapter.installed).mockResolvedValue(false);
  return baseRender(<WalletProvider adapter={adapter}>{ui}</WalletProvider>);
}

describe("proof interface", () => {
  it("lists exactly five destinations and marks the current one", () => {
    baseRender(<SideNav />);
    const nav = screen.getByRole("navigation", { name: "Primary" });
    const links = within(nav).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([
      "Overview",
      "Transactions",
      "Transaction Inspector",
      "Playground",
      "Developer Hub",
    ]);
    expect(
      within(nav).getByRole("link", { name: /Transaction Inspector/ }),
    ).toHaveAttribute("aria-current", "page");
  });

  it("keeps utilities, network label and legacy routes reachable in the shell", () => {
    render(
      <AppShell>
        <p>Legacy route</p>
      </AppShell>,
    );
    const utilities = screen.getByRole("navigation", { name: "Utilities" });
    for (const name of ["Activity", "Documentation", "Settings"])
      expect(within(utilities).getByRole("link", { name })).toBeVisible();
    expect(
      screen.getByLabelText(/Configured network: Stellar Testnet/),
    ).toBeVisible();
    expect(screen.getByText("Legacy route").parentElement).toHaveClass(
      "px-legacy",
    );
  });

  it("never renders the intro without the pre-paint gate", () => {
    const { container } = baseRender(<PortalIntro />);
    expect(container.querySelector(".px-intro")).toHaveAttribute(
      "data-phase",
      "idle",
    );
    expect(
      screen.queryByRole("button", { name: "Skip intro" }),
    ).not.toBeInTheDocument();
  });

  it("offers wallet connection without any signing or submission control", async () => {
    render(<Hero />);
    expect(
      await screen.findByRole("button", { name: "Connect Varial wallet" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: /sign|submit/i }),
    ).not.toBeInTheDocument();
  });

  it("keeps the illustrative review distinct from real simulation and execution", () => {
    render(<Hero />);
    const illustration = screen.getByRole("figure");
    expect(
      within(illustration).getByText("Illustrative example"),
    ).toBeVisible();
    expect(
      within(illustration).getByText("Your independent intent"),
    ).toBeVisible();
    expect(within(illustration).getByText("10 XLM")).toBeVisible();
    expect(within(illustration).getByText("100 XLM")).toBeVisible();
    expect(
      within(illustration).getByText(/No live simulation has run here/),
    ).toBeVisible();
    expect(within(illustration).getByText("Intent mismatch")).toBeVisible();
    expect(
      within(illustration).getByText(/Each requires your separate approval/),
    ).toBeVisible();
    expect(
      within(illustration).queryByRole("button", { name: /sign|submit/i }),
    ).not.toBeInTheDocument();
    expect(
      within(illustration).getByRole("group", { name: "Change the example" }),
    ).toBeVisible();
    expect(
      within(illustration).getByRole("button", { name: "Excess amount" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      within(illustration).getByRole("button", {
        name: "Illustration motion disabled by your preference",
      }),
    ).toBeDisabled();
  });

  it("lets pointer and keyboard users compare illustrative cases without implying safety", async () => {
    const user = userEvent.setup();
    baseRender(<VerificationScene />);
    const finding = screen.getByRole("status");
    await user.click(screen.getByRole("button", { name: "Matching intent" }));
    expect(finding).toHaveTextContent("No illustrated mismatch");
    expect(finding).toHaveTextContent("never guarantees safety");
    expect(screen.getAllByText("10 XLM")).toHaveLength(2);
    const recipient = screen.getByRole("button", { name: "Changed recipient" });
    recipient.focus();
    await user.keyboard("{Enter}");
    expect(recipient).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Recipient B")).toBeVisible();
    expect(finding).toHaveTextContent("Intent mismatch");
    expect(finding).toHaveTextContent("predicted recipient differs");
  });

  it("walks the exploded review layers with arrow, Home and End keys", async () => {
    const user = userEvent.setup();
    baseRender(<Anatomy />);
    const tabs = screen.getAllByRole("tab");
    expect(tabs).toHaveLength(6);
    tabs[0]!.focus();
    await user.keyboard("{ArrowDown}");
    expect(
      screen.getByRole("tab", { name: /Structural decode/ }),
    ).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{End}");
    expect(screen.getByRole("tabpanel")).toHaveTextContent(
      /Inconclusive is never safe/,
    );
    await user.keyboard("{Home}");
    expect(
      screen.getByRole("tab", { name: /Unsigned envelope/ }),
    ).toHaveFocus();
  });

  it("separates designed outcomes from real results on the scenario rail", () => {
    baseRender(<Scenarios />);
    const rail = screen.getByRole("region", { name: "Playground scenarios" });
    expect(within(rail).getAllByRole("listitem")).toHaveLength(6);
    expect(within(rail).getAllByText(/Designed outcome:/)).toHaveLength(6);
    expect(
      within(rail).getByRole("button", { name: "Previous cards" }),
    ).toBeDisabled();
  });

  it("states evidence limits and reads nothing before a wallet connects", () => {
    render(<Overview />);
    expect(screen.getByText("Connect to read")).toBeVisible();
    expect(
      screen.getByText(/will never guarantee transaction safety/),
    ).toBeVisible();
  });

  it("always shows what XORN knows about the wallet, without signing", async () => {
    render(<WalletPanel />);
    const panel = screen.getByRole("region", { name: "Varial wallet" });
    expect(await within(panel).findByText("Varial not found")).toBeVisible();
    expect(
      within(panel).getByRole("button", { name: "Connect" }),
    ).toBeEnabled();
    expect(
      within(panel).queryByRole("button", { name: /sign|submit/i }),
    ).not.toBeInTheDocument();
  });

  it("explains the header wallet state in plain words, without signing", async () => {
    const user = userEvent.setup();
    render(<WalletControl />);
    const group = screen.getByRole("group", { name: "Varial wallet" });
    expect(
      within(group).getByRole("button", { name: "Wallet connection details" }),
    ).toHaveTextContent("Details");
    expect(
      within(group).getByRole("button", { name: /Connect Wallet|Checking/ }),
    ).toBeInTheDocument();
    await user.click(
      within(group).getByRole("button", { name: "Wallet connection details" }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("Varial not found")).toBeVisible();
    expect(
      within(dialog).getByRole("link", { name: "Install Varial" }),
    ).toHaveAttribute("href", "https://varialwallet.com/");
    expect(
      within(dialog).getByRole("button", { name: "Retry detection" }),
    ).toBeVisible();
    expect(
      within(dialog).queryByRole("button", { name: /Disconnect|sign|submit/i }),
    ).not.toBeInTheDocument();
  });

  it("collapses the index behind a menu button on narrow screens", async () => {
    const user = userEvent.setup();
    baseRender(<SideNav />);
    const menu = screen.getByRole("button", { name: "Transaction Inspector" });
    expect(menu).toHaveAttribute("aria-expanded", "false");
    await user.click(menu);
    expect(menu).toHaveAttribute("aria-expanded", "true");
  });

  it("retracts and restores the sidebar, remembering the choice", async () => {
    const user = userEvent.setup();
    baseRender(<SidebarToggle />);
    expect(
      screen.getByRole("button", { name: "Collapse sidebar" }),
    ).toHaveAttribute("aria-controls", "workspace-sidebar-navigation");
    await user.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    expect(document.documentElement.dataset.sidebar).toBe("collapsed");
    expect(
      screen.getByRole("button", { name: "Expand sidebar" }),
    ).toHaveAttribute("aria-expanded", "false");
    expect(localStorage.getItem("xorn:sidebar")).toBe("collapsed");
    await user.click(screen.getByRole("button", { name: "Expand sidebar" }));
    expect(document.documentElement.dataset.sidebar).toBeUndefined();
    expect(localStorage.getItem("xorn:sidebar")).toBe("open");
  });

  it("speaks the label of a loading value", () => {
    baseRender(<LoadingValue label="Reading the Testnet ledger" />);
    expect(screen.getByText("Reading the Testnet ledger")).toBeInTheDocument();
  });
});
