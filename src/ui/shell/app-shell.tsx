import Link from "next/link";
import { appConfig } from "@/config/app";
import { Wordmark } from "@/ui/components/wordmark";
import { PortalIntro } from "@/ui/components/portal-intro";
import { SmoothScroll } from "@/ui/motion/smooth-scroll";
import { SideNav } from "./side-nav";
import { WalletControl } from "./wallet-control";
import { WalletPanel } from "./wallet-panel";
import { SidebarToggle } from "./sidebar-toggle";
import { RouteFrame } from "./route-frame";

const utilities = [
  { href: "/activity", label: "Activity" },
  { href: "/docs", label: "Documentation" },
  { href: "/settings", label: "Settings" },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SmoothScroll />
      <PortalIntro />
      <div className="px-shell">
        <aside className="px-sidebar" aria-label="Workspace sidebar">
          <div className="px-sidebar-head">
            <Link href="/" className="px-brand" aria-label="XORN overview">
              <Wordmark />
            </Link>
          </div>
          <div className="px-sidebar-heading">
            <span className="px-sidebar-heading-label">Contents</span>
            <SidebarToggle />
          </div>
          <SideNav />
          <div className="px-sidebar-foot">
            <WalletPanel />
            <Link href="/docs#scope" className="px-sidebar-scope">
              Testnet only · View current scope
            </Link>
          </div>
        </aside>
        <div className="px-stage">
          <header className="px-header">
            <span className="px-header-title">
              Stellar &amp; Soroban workspace
            </span>
            <span
              className="px-stamp"
              aria-label="Configured network: Stellar Testnet; connectivity not checked"
            >
              Stellar Testnet
            </span>
            <nav aria-label="Utilities" className="px-utilities">
              {utilities.map((item) => (
                <Link key={item.href} href={item.href} className="px-utility">
                  {item.label}
                </Link>
              ))}
            </nav>
            <WalletControl />
          </header>
          <main id="main-content" tabIndex={-1} className="px-main">
            <RouteFrame>{children}</RouteFrame>
          </main>
          <footer className="px-footer">
            <p>
              <Wordmark /> Built for the moment before signing.
            </p>
            <p className="px-footer-links">
              {utilities.map((item) => (
                <Link key={item.href} href={item.href}>
                  {item.label}
                </Link>
              ))}
              <span className="px-num">v{appConfig.version}</span>
              <span>Testnet only</span>
            </p>
          </footer>
        </div>
      </div>
    </>
  );
}
