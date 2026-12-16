import Link from "next/link";
import { Hexagon, Globe2 } from "lucide-react";
import { WalletDropdown } from "@/components/wallet/wallet-dropdown";

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="shell header-content">
        <Link href="/" className="wordmark" aria-label="XORN overview">
          <Hexagon
            aria-hidden="true"
            size={28}
            className="brand-symbol"
            strokeWidth={2.5}
          />
          XORN
        </Link>
        <span className="workspace-label">Stellar &amp; Soroban workspace</span>
        <span
          className="network-label"
          aria-label="Configured network: Stellar Testnet; connectivity not checked"
        >
          <Globe2 size={14} aria-hidden="true" />
          Stellar Testnet
        </span>
        <WalletDropdown />
      </div>
    </header>
  );
}
