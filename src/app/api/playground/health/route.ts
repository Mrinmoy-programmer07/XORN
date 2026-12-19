import { apiHandler } from "@/server/api-handler";
import { withPlaygroundAccess } from "@/server/playground-http";
import { getDemoConfig } from "@/config/playground";
import { getStellarConfig } from "@/config/stellar";
import { createStellarClient } from "@/core/stellar/client";
import { verifyNativeAsset } from "@/core/stellar/assets";
import { createAccountService } from "@/core/stellar/account";
import {
  executionDisabled,
  scenarioReadiness,
} from "@/core/playground/registry";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function GET() {
  return apiHandler("/api/playground/health", () =>
    withPlaygroundAccess(async () => {
      const config = getStellarConfig(),
        demo = getDemoConfig();
      const ledger = await createStellarClient(config).getLatestLedger();
      const asset = await verifyNativeAsset(config);
      const accounts = demo
        ? await Promise.all(
            [
              demo.source,
              demo.recipient,
              ...(demo.alternate ? [demo.alternate] : []),
            ].map(async (address) => ({
              address,
              exists: (await createAccountService(config).getAccount(address))
                .exists,
            })),
          )
        : [];
      const scenarios = scenarioReadiness(
        demo,
        accounts,
        asset.verification === "VERIFIED" && asset.support === "SUPPORTED",
      );
      return Response.json({
        network: "TESTNET",
        rpcVerified: true,
        ledger,
        asset,
        configured: !!demo,
        accounts,
        ready: scenarios.every((scenario) => scenario.available),
        scenarios,
        optionalAuthorizationContract:
          "Not used; restrictive native transfer scope is demonstrated instead.",
        execution: executionDisabled,
        limitations: [
          "Ready means prerequisites for all six scenarios were observed. Balances, spendability and later simulation outcomes are not guaranteed by health checks.",
        ],
      });
    }),
  );
}
