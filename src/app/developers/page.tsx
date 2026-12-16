import type { Metadata } from "next";
import { Code2 } from "lucide-react";
import { DevelopmentState } from "@/components/layout/development-state";

export const metadata: Metadata = { title: "Developer Hub" };

export default function DevelopersPage() {
  return (
    <DevelopmentState
      icon={Code2}
      title="Developer Hub"
      description="Shared security logic, designed to travel beyond the interface."
    >
      <p>
        The developer API and reusable SDK are planned for Phases 7 and 10. No
        transaction-analysis API, installable XORN SDK or integration keys are
        available.
      </p>
      <p>
        The application health endpoint is available now at{" "}
        <a href="/api/health">GET /api/health</a>. It checks application
        liveness only, without contacting Stellar RPC.
      </p>
      <p>
        Phase 2 also provides read-only Stellar health and structural XDR
        decoding APIs. See{" "}
        <a href="/docs#stellar">Stellar integration documentation</a> for the
        request format and limits. Phase 4 adds bounded build, native asset and
        wallet-free simulation APIs. Phase 5 adds the bounded transaction
        intelligence endpoint; intent policy and verdict APIs remain future
        work.
      </p>
    </DevelopmentState>
  );
}
