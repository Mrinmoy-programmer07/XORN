import { render as baseRender, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import Home from "@/app/page";
import InspectorPage from "@/app/inspector/page";
import { WalletProvider } from "@/providers/wallet-provider";
import { walletAdapter } from "../fixtures/wallet";
function render(ui: React.ReactNode) {
  const adapter = walletAdapter();
  vi.mocked(adapter.installed).mockResolvedValue(false);
  return baseRender(<WalletProvider adapter={adapter}>{ui}</WalletProvider>);
}
import DevelopersPage from "@/app/developers/page";
import SettingsPage from "@/app/settings/page";
import { SiteHeader } from "@/components/layout/site-header";
import PlaygroundPage from "@/app/playground/page";
import DocumentationPage from "@/app/docs/page";
import RootLayout from "@/app/layout";
import { Navigation } from "@/components/layout/navigation";
import { WorkflowSculpture } from "@/components/overview/workflow-sculpture";

vi.mock("next/navigation", () => ({ usePathname: () => "/inspector" }));
// WebGL rendering is checked in the browser; interface tests exercise its controls.
vi.mock("next/dynamic", () => ({ default: () => () => null }));
// Layout's CSS/font imports have no runtime behavior under test.

describe("foundation interface", () => {
  it("exposes the global Varial entry without claiming connectivity", async () => {
    render(<SiteHeader />);
    expect(
      await screen.findByRole("button", { name: "Connect Wallet" }),
    ).toBeEnabled();
    expect(
      screen.getByText("Varial is not available in this browser."),
    ).toBeVisible();
    expect(
      screen.getByLabelText(/Configured network: Stellar Testnet/),
    ).toBeVisible();
  });

  it.each([
    [DevelopersPage, "Developer Hub", /A reusable SDK remains planned/],
  ] as const)(
    "renders the %s route as an honest development state",
    (Page, heading, limitation) => {
      render(<Page />);
      expect(
        screen.getByRole("heading", { level: 1, name: heading }),
      ).toBeVisible();
      expect(
        screen.getByRole("heading", { name: "In development" }),
      ).toBeVisible();
      expect(screen.getByText(limitation)).toBeVisible();
      expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
      expect(screen.queryByRole("button")).not.toBeInTheDocument();
    },
  );
  it("offers restrictive settings without integrity bypasses", () => {
    render(<SettingsPage />);
    expect(
      screen.getByRole("combobox", { name: "Maximum review age" }),
    ).toBeVisible();
    expect(
      screen.getByText(
        /Mandatory integrity and evidence requirements cannot be disabled/,
      ),
    ).toBeVisible();
  });
  it("explains the product, links to real routes, and marks planned work", () => {
    render(<Home />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Know what you sign, before you sign.",
    );
    expect(
      screen.getByRole("link", { name: "Open inspector" }),
    ).toHaveAttribute("href", "/inspector");
    expect(
      screen.getByRole("link", { name: "Read documentation" }),
    ).toHaveAttribute("href", "/docs");
    expect(screen.getByText("Supported analysis scope")).toBeVisible();
    expect(
      screen.getByText(/Scope and evidence limits remain explicit/),
    ).toBeVisible();
  });
  it("exposes all destinations and identifies the current page for assistive technology", async () => {
    const user = userEvent.setup();
    render(<Navigation />);
    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    expect(within(nav).getAllByRole("link")).toHaveLength(8);
    expect(
      screen.getByRole("link", { name: "Transaction Inspector" }),
    ).toHaveAttribute("aria-current", "page");
    await user.tab();
    expect(screen.getByRole("link", { name: "Overview" })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("link", { name: "Transactions" })).toHaveFocus();
    await user.tab();
    expect(
      screen.getByRole("link", { name: "Transaction Inspector" }),
    ).toHaveFocus();
  });
  it("provides a keyboard skip link and real main target in the shared layout", () => {
    // Render the body contents to avoid nesting a document inside jsdom's body.
    const layout = RootLayout({ children: <p>Route content</p> });
    render(layout.props.children.props.children);
    expect(
      screen.getByRole("link", { name: "Skip to content" }),
    ).toHaveAttribute("href", "#main-content");
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
    expect(screen.getByText("Stellar Testnet")).toBeVisible();
    expect(
      screen.getByRole("complementary", { name: "Workspace sidebar" }),
    ).toBeVisible();
  });
  it("offers structural decoding without wallet or execution controls", () => {
    render(<InspectorPage />);
    expect(
      screen.getByRole("textbox", { name: "Transaction envelope XDR" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Decode Transaction" }),
    ).toBeVisible();
    expect(screen.getByText(/Structural inspection only/)).toBeVisible();
    expect(
      screen.queryByRole("button", { name: /sign|submit/i }),
    ).not.toBeInTheDocument();
  });
  it("offers simulation-only playground scenarios without prepopulated results", () => {
    render(<PlaygroundPage />);
    expect(
      screen.getByRole("heading", { name: "Security Playground" }),
    ).toBeVisible();
    expect(screen.getByText(/No wallet connection required/)).toBeVisible();
    expect(screen.queryByText(/Actual result:/)).not.toBeInTheDocument();
  });
  it("documents the application-only health boundary", () => {
    render(<DocumentationPage />);
    expect(
      screen.getByRole("link", { name: "GET /api/health" }),
    ).toHaveAttribute("href", "/api/health");
    expect(
      screen.getByText(/does not verify Stellar RPC connectivity/),
    ).toBeVisible();
  });
  it("explores the planned workflow with pointer and keyboard without claiming live analysis", async () => {
    const user = userEvent.setup();
    render(<WorkflowSculpture />);
    const controls = screen.getByRole("group", {
      name: "Explore the planned workflow",
    });
    const evidence = within(controls).getByRole("button", { name: /Evidence/ });
    await user.click(evidence);
    expect(evidence).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.getByRole("heading", { name: "Evidence, with its limits." }),
    ).toBeVisible();
    await user.tab();
    expect(
      within(controls).getByRole("button", { name: /Review/ }),
    ).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(
      screen.getByRole("heading", { name: "Make the differences visible." }),
    ).toBeVisible();
    expect(screen.getByText(/No result will guarantee safety/)).toBeVisible();
    expect(screen.getByText("Planned workflow")).toBeVisible();
  });
});
