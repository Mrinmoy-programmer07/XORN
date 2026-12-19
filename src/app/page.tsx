import Link from "next/link";
import { ScanLine, BookOpen, Info, Command } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { GlassPanel } from "@/components/ui/glass-panel";
import { WorkflowSculpture } from "@/components/overview/workflow-sculpture";
import { CapabilityGrid } from "@/components/overview/capability-grid";
import { LiveOverview } from "@/components/overview/live-overview";

export default function Home() {
  return (
    <>
      <LiveOverview />
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <h1 id="hero-title">
            Know what <br />
            you sign, <br />
            <span className="accent">before you sign.</span>
          </h1>
          <p>
            Transaction security and intent verification for Stellar and
            Soroban. Make proposed actions understandable, and unexpected
            behavior visible.
          </p>
          <div className="actions">
            <Link href="/inspector" className={buttonVariants({ size: "lg" })}>
              <ScanLine aria-hidden="true" size={19} />
              Open inspector
            </Link>
            <Link
              href="/docs"
              className={buttonVariants({ size: "lg", variant: "outline" })}
            >
              <BookOpen aria-hidden="true" size={18} />
              Read documentation
            </Link>
          </div>
          <div className="hero-principles">
            <span>Independently declared intent</span>
            <span>Evidence over assumptions</span>
          </div>
        </div>
        <WorkflowSculpture />
      </section>
      <GlassPanel className="foundation-banner">
        <div className="foundation-banner-icon">
          <Info size={23} aria-hidden="true" />
        </div>
        <div>
          <h2>Evidence before each Testnet signature.</h2>
          <p>
            Structural XDR inspection, Varial public-account access and
            supported Testnet simulation and independent intent review are
            available. Eligible native XLM SAC transfers support separately
            approved Varial signing and Testnet submission. Scope and evidence
            limits remain explicit.
          </p>
        </div>
        <Link href="/docs">Explore the scope</Link>
      </GlassPanel>
      <div className="technology-strip" aria-label="Project focus">
        <span>
          <Command size={19} aria-hidden="true" /> Built for the moment before
          signing
        </span>
        <div>
          <span>STELLAR</span>
          <span>SOROBAN</span>
          <span>TESTNET ONLY</span>
        </div>
      </div>
      <CapabilityGrid />
      <section className="closing-section">
        <div className="closing-symbol" aria-hidden="true">
          <ScanLine size={40} strokeWidth={1.2} />
        </div>
        <h2>
          A signature should
          <br />
          start with <span className="accent">clarity.</span>
        </h2>
        <p>
          Evidence has limits. XORN will never guarantee transaction safety or
          future execution, and will never ask for your private keys or recovery
          phrase.
        </p>
        <Link
          href="/docs"
          className={buttonVariants({ variant: "outline", size: "lg" })}
        >
          Understand the security model
        </Link>
      </section>
    </>
  );
}
