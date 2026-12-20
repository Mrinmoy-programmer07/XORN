import { render as baseRender, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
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
import PlaygroundPage from "@/app/playground/page";
import DocumentationPage from "@/app/docs/page";
import RootLayout from "@/app/layout";

vi.mock("next/navigation", () => ({ usePathname: () => "/inspector" }));
// WebGL rendering is checked in the browser; interface tests exercise its controls.
vi.mock("next/dynamic", () => ({ default: () => () => null }));
// Layout's CSS/font imports have no runtime behavior under test.

describe("foundation interface", () => {
  it("renders the functional Developer Hub with read-only versioned endpoints", () => {
    render(<DevelopersPage />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Developer Hub" }),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Use the local SDK" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Execute read-only request" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", {
        name: /sign transaction|submit transaction/i,
      }),
    ).not.toBeInTheDocument();
  });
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
    const demo = screen.getByRole("link", { name: "Watch the demo video" });
    expect(demo).toHaveAttribute(
      "href",
      "https://www.youtube.com/watch?v=nJDMGG4dFvU",
    );
    expect(demo).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByText(/Supported analysis scope/)).toBeVisible();
    expect(
      screen.getByText(/Scope and evidence limits remain explicit/),
    ).toBeVisible();
  });
  it("provides a keyboard skip link and real main target in the shared layout", () => {
    // Render the body contents to avoid nesting a document inside jsdom's body.
    const layout = RootLayout({ children: <p>Route content</p> });
    const body = [layout.props.children]
      .flat()
      .find((child: React.ReactElement) => child?.type === "body");
    render(body.props.children);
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
});
