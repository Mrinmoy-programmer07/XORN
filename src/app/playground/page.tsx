import type { Metadata } from "next";
import { FlaskConical } from "lucide-react";
import { DevelopmentState } from "@/components/layout/development-state";

export const metadata: Metadata = { title: "Playground" };

export default function PlaygroundPage() {
  return (
    <DevelopmentState
      icon={FlaskConical}
      title="Testnet playground"
      description="Controlled scenarios for learning how transaction evidence and intent fit together."
    >
      <p>
        Testnet demonstration scenarios will be added in Phase 9, after the core
        analysis pipeline is implemented.
      </p>
      <p>
        The planned examples will cover intended payments, unexpected
        recipients, excessive outflows, authorization requests, and simulation
        failures. No live demonstrations or sample security results are
        available yet.
      </p>
    </DevelopmentState>
  );
}
