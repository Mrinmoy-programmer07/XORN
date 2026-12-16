import Link from "next/link";
import { appConfig } from "@/config/app";

export function SiteFooter() {
  return (
    <footer className="site-footer shell">
      <div className="footer-wordmark" aria-hidden="true">
        XORN
      </div>
      <div className="footer-bottom">
        <p>
          XORN <span className="muted">/</span>{" "}
          <span className="muted">Built for the moment before signing.</span>
        </p>
        <div className="footer-meta">
          <Link href="/docs">Project scope</Link>
          <span>v{appConfig.version} · Testnet foundation</span>
        </div>
      </div>
    </footer>
  );
}
