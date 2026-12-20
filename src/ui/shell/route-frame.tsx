"use client";

import { usePathname } from "next/navigation";

/** Routes rebuilt in the new world. Others keep their legacy panel. */
const migrated = new Set(["/"]);

export function RouteFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (migrated.has(pathname)) return <>{children}</>;
  return <div className="px-legacy">{children}</div>;
}
