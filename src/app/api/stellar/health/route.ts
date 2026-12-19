import { withTransactionAccess } from "@/server/transaction-http";
import { apiHandler } from "@/server/api-handler";
import { reviewSecret } from "@/config/review";
import { getStellarConfig } from "@/config/stellar";
import { createStellarClient } from "@/core/stellar/client";
import { errorResponse } from "@/server/stellar-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function handle() {
  try {
    const health = await createStellarClient(getStellarConfig()).health();
    return Response.json(
      {
        ...health,
        securityEngine: {
          ready: true,
          version: "1.0.0",
          ruleSetVersion: "1.0",
        },
        reviewArtifacts: {
          configured: !!reviewSecret(),
          executionReviewReady:
            !!reviewSecret() &&
            health.networkVerified &&
            !!health.latestLedger &&
            !health.error,
        },
      },
      {
        status: health.error ? 503 : 200,
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export function GET() {
  return apiHandler("/api/stellar/health", () =>
    withTransactionAccess(() => handle()),
  );
}
