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
        The bounded security analysis endpoint is available at POST
        /api/security/analyze. A reusable SDK and broader developer
        orchestration remain planned; integration keys are not required.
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
        intelligence endpoint. Phase 6 adds deterministic intent/policy rules
        and bound security reports. Neither endpoint signs or submits
        transactions.
      </p>
    </DevelopmentState>
  );
}
