import { apiHandler } from "@/server/api-handler";
import { getDemoConfig } from "@/config/playground";
import {
  scenarioAvailability,
  executionDisabled,
} from "@/core/playground/registry";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function GET() {
  return apiHandler("/api/playground/scenarios", () =>
    Response.json({
      network: "TESTNET",
      evidenceModes: ["LIVE_TESTNET"],
      execution: executionDisabled,
      scenarios: scenarioAvailability(getDemoConfig()),
      limitations: [
        "Availability reflects configuration only. Every run verifies live accounts and native SAC identity.",
        "Recorded replay and test fixtures are not offered by the public API.",
      ],
    }),
  );
}
