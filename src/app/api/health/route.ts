import { apiHandler } from "@/server/api-handler";
import { appConfig } from "@/config/app";
import { reviewSecret } from "@/config/review";
import { getEnvironment } from "@/config/env";

export const dynamic = "force-dynamic";

/** Application liveness only. Does not contact or certify Stellar RPC. */
function handle() {
  const { XORN_NETWORK } = getEnvironment();
  return Response.json(
    {
      application: appConfig.name,
      version: appConfig.version,
      status: "ok",
      intendedNetwork: XORN_NETWORK,
      securityEngine: { ready: true, version: "1.0.0", ruleSetVersion: "1.0" },
      reviewArtifacts: {
        configured: !!reviewSecret(),
        executionReviewReady: false,
        reason:
          "Application liveness only; each execution requires a fresh verified Testnet review and separate signing/submission approvals.",
      },
      stellarConnectivity: { checked: false, endpoint: "/api/stellar/health" },
      timestamp: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export function GET() {
  return apiHandler("/api/health", () => handle());
}
