"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  ArrowLeftRight,
  Code2,
  FlaskConical,
  LayoutGrid,
  Menu,
  ScanLine,
  X,
} from "lucide-react";

/**
 * Five primary destinations (user decision, 2026-12-20). Activity,
 * Documentation and Settings stay reachable from the header and footer.
 */
export const destinations = [
  { href: "/", label: "Overview", icon: LayoutGrid },
  { href: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { href: "/inspector", label: "Transaction Inspector", icon: ScanLine },
  { href: "/playground", label: "Playground", icon: FlaskConical },
  { href: "/developers", label: "Developer Hub", icon: Code2 },
] as const;

function isCurrent(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

/**
 * Numbered index, like the contents page of a report. On narrow screens it
 * collapses behind a Menu button instead of squeezing into one row.
 */
export function SideNav() {
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const current = destinations.find((item) => isCurrent(pathname, item.href));
  return (
    <nav
      aria-label="Primary"
      id="workspace-sidebar-navigation"
      className="px-index"
      data-open={open || undefined}
    >
      <button
        type="button"
        className="px-menu-button"
        aria-expanded={open}
        aria-controls="primary-list"
        onClick={() => setOpen((value) => !value)}
      >
        {open ? (
          <X size={18} aria-hidden="true" />
        ) : (
          <Menu size={18} aria-hidden="true" />
        )}
        <span>{current?.label ?? "Menu"}</span>
      </button>
      <ol id="primary-list">
        {destinations.map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className="px-index-link"
                title={item.label}
                aria-label={item.label}
                aria-current={
                  isCurrent(pathname, item.href) ? "page" : undefined
                }
                onClick={() => setOpen(false)}
              >
                <Icon size={18} className="px-index-icon" aria-hidden="true" />
                <span className="px-index-label">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
