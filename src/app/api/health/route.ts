import { appConfig } from "@/config/app";
import { getEnvironment } from "@/config/env";

export const dynamic = "force-dynamic";

/** Application liveness only. Does not contact or certify Stellar RPC. */
export function GET() {
  const { XORN_NETWORK } = getEnvironment();
  return Response.json(
    {
      application: appConfig.name,
      version: appConfig.version,
      status: "ok",
      intendedNetwork: XORN_NETWORK,
      stellarConnectivity: { checked: false, endpoint: "/api/stellar/health" },
      timestamp: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
