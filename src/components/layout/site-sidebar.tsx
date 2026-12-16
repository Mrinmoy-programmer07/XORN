import Link from "next/link";
import { Hexagon, ShieldCheck } from "lucide-react";
import { Navigation } from "./navigation";

export function SiteSidebar() {
  return (
    <aside className="site-sidebar" aria-label="Workspace sidebar">
      <Link
        href="/"
        className="wordmark sidebar-brand"
        aria-label="XORN overview"
      >
        <Hexagon size={28} className="brand-symbol" aria-hidden="true" />
        XORN
      </Link>
      <p className="sidebar-caption">Transaction security workspace</p>
      <Navigation />
      <div className="sidebar-scope">
        <ShieldCheck size={21} aria-hidden="true" />
        <strong>Evidence before execution.</strong>
        <p>
          Public wallet access and structural inspection. Security analysis is
          planned.
        </p>
        <Link href="/docs#scope">View current scope</Link>
      </div>
    </aside>
  );
}
