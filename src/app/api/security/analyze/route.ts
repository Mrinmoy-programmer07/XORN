import { apiHandler } from "@/server/api-handler";
import { getStellarConfig } from "@/config/stellar";
import { securityInputSchema, analyzeSecurity } from "@/core/security/service";
import { readLimitedJson } from "@/server/stellar-http";
import {
  withTransactionAccess,
  transactionJson,
} from "@/server/transaction-http";
import { BlockchainError } from "@/core/stellar/errors";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
async function handle(request: Request) {
  return withTransactionAccess(async () => {
    const config = getStellarConfig(),
      parsed = securityInputSchema.safeParse(
        await readLimitedJson(
          request,
          Math.ceil(config.maxXdrBytes / 3) * 4 + 16384,
        ),
      );
    if (!parsed.success)
      throw new BlockchainError(
        "INVALID_REQUEST",
        "Provide unsigned Testnet XDR and independently declared valid intent/policy only. Client evidence or verdicts are not accepted.",
      );
    return transactionJson(await analyzeSecurity(parsed.data, config));
  });
}

export function POST(request: Request) {
  return apiHandler("/api/security/analyze", () => handle(request));
}
