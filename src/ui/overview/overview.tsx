import Link from "next/link";
import { OverviewMotion } from "@/ui/motion/overview-motion";
import { Marquee } from "@/ui/components/marquee";
import { Anatomy } from "./anatomy";
import { Checks } from "./checks";
import { Hero } from "./hero";
import { Modes } from "./modes";
import { PulseProvider } from "./pulse-context";
import { Scenarios } from "./scenarios";
import { Status } from "./status";

const principles = [
  "Testnet only",
  "Intent declared independently",
  "Requested is not granted",
  "Inconclusive is never safe",
  "Signing and submission approved separately",
  "No private keys, ever",
  "Any change voids the review",
] as const;

export function Overview() {
  return (
    <PulseProvider>
      <OverviewMotion>
        <Hero />
        <Marquee label="XORN principles" items={principles} />
        <Anatomy />
        <Checks />
        <Scenarios />
        <Modes />
        <Status />
        <section className="px-close" aria-labelledby="close-title">
          <h2 id="close-title" className="px-close-title">
            A signature should start with clarity
          </h2>
          <p>
            Evidence has limits. XORN will never guarantee transaction safety or
            future execution, does not intercept other applications, and will
            never ask for your private keys or recovery phrase.
          </p>
          <Link href="/docs" className="px-button px-button-paper">
            Understand the security model
          </Link>
        </section>
      </OverviewMotion>
    </PulseProvider>
  );
}
