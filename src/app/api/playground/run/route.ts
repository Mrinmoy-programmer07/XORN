import { apiHandler } from "@/server/api-handler";
import { withPlaygroundAccess } from "@/server/playground-http";
import { readLimitedJson } from "@/server/stellar-http";
import { getDemoConfig } from "@/config/playground";
import { getStellarConfig } from "@/config/stellar";
import { createPlaygroundService } from "@/core/playground/service";
import { runRequestSchema } from "@/core/playground/registry";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function POST(request: Request) {
  return apiHandler("/api/playground/run", () =>
    withPlaygroundAccess(async () => {
      const input = runRequestSchema.parse(
        await readLimitedJson(request, 1024),
      );
      return Response.json(
        await createPlaygroundService(getStellarConfig(), getDemoConfig()).run(
          input,
        ),
      );
    }),
  );
}
