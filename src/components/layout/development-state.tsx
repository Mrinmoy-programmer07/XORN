import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { GlassPanel } from "@/components/ui/glass-panel";

interface DevelopmentStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  children: React.ReactNode;
}

export function DevelopmentState({
  icon: Icon,
  title,
  description,
  children,
}: DevelopmentStateProps) {
  return (
    <div className="page-content">
      <h1 className="page-title">{title}</h1>
      <p className="page-description">{description}</p>
      <GlassPanel
        className="development-panel"
        aria-labelledby="development-title"
      >
        <Icon size={32} className="accent" aria-hidden="true" />
        <h2 id="development-title">In development</h2>
        <div className="reading-copy">{children}</div>
        <Link
          href="/docs"
          className={buttonVariants({ variant: "outline", size: "lg" })}
        >
          Read the development scope
        </Link>
      </GlassPanel>
    </div>
  );
}
