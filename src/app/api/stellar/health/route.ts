import { getStellarConfig } from "@/config/stellar";
import { createStellarClient } from "@/core/stellar/client";
import { errorResponse } from "@/server/stellar-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const health = await createStellarClient(getStellarConfig()).health();
    return Response.json(health, {
      status: health.error ? 503 : 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
