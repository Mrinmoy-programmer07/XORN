import type { Metadata } from "next";
import "@fontsource/geist/400.css";
import "@fontsource/geist/500.css";
import "@fontsource/geist/600.css";
import "@fontsource/geist/700.css";
import "./globals.css";
import "./xorn.css";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteSidebar } from "@/components/layout/site-sidebar";
import { WalletProvider } from "@/providers/wallet-provider";
import { ExecutionProvider } from "@/providers/execution-provider";

export const metadata: Metadata = {
  title: {
    default: "XORN — Know what you sign, before you sign.",
    template: "%s | XORN",
  },
  description:
    "Desktop-first Stellar Testnet workspace with Varial public account connectivity and structural transaction inspection.",
  applicationName: "XORN",
  icons: { icon: "/icon.svg" },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="dark">
      <body>
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>
        <WalletProvider>
          <ExecutionProvider>
            <div className="workspace">
              <SiteHeader />
              <SiteSidebar />
              <main
                id="main-content"
                tabIndex={-1}
                className="shell main-content"
              >
                {children}
              </main>
              <SiteFooter />
            </div>
          </ExecutionProvider>
        </WalletProvider>
      </body>
    </html>
  );
}
