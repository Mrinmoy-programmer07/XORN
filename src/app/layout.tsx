import type { Metadata } from "next";
import "./globals.css";
import "@/ui/styles/legacy-skin.css";
import "lenis/dist/lenis.css";
import "@/ui/styles/proof.css";
import { AppShell } from "@/ui/shell/app-shell";
import { WalletProvider } from "@/providers/wallet-provider";
import { ExecutionProvider } from "@/providers/execution-provider";

export const metadata: Metadata = {
  title: {
    default: "XORN — Know what you sign, before you sign.",
    template: "%s | XORN",
  },
  description:
    "Stellar Testnet transaction inspection, simulation and independent intent verification with explicit Varial approval.",
  applicationName: "XORN",
  icons: { icon: "/icon.svg" },
};

const introGate = `try{if(localStorage.getItem("xorn:sidebar")==="collapsed"){document.documentElement.dataset.sidebar="collapsed"}}catch(e){}try{if(!/[?&]nointro(=|&|$)/.test(location.search)&&!sessionStorage.getItem("xorn:intro")&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&document.createElement("canvas").getContext("webgl")){document.documentElement.dataset.intro="1"}}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        {/* Decides before first paint whether the once-per-session intro
            plays, so the page never flashes underneath it. */}
        <script dangerouslySetInnerHTML={{ __html: introGate }} />
      </head>
      <body className="px-body">
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>
        <WalletProvider>
          <ExecutionProvider>
            <AppShell>{children}</AppShell>
          </ExecutionProvider>
        </WalletProvider>
      </body>
    </html>
  );
}
