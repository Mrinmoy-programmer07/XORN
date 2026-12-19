"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  ArrowLeftRight,
  ScanLine,
  FlaskConical,
  Code2,
  BookOpen,
  Settings2,
  History,
} from "lucide-react";

const destinations = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { href: "/inspector", label: "Transaction Inspector", icon: ScanLine },
  { href: "/activity", label: "Activity", icon: History },
  { href: "/playground", label: "Playground", icon: FlaskConical },
  { href: "/developers", label: "Developer Hub", icon: Code2 },
  { href: "/docs", label: "Documentation", icon: BookOpen },
  { href: "/settings", label: "Settings", icon: Settings2 },
];

export function Navigation() {
  const pathname = usePathname();
  return (
    <nav aria-label="Main navigation" className="main-nav">
      {destinations.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href ? "page" : undefined}
          className={cn("nav-link", pathname === href && "nav-link-active")}
        >
          <Icon size={18} aria-hidden="true" />
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}
