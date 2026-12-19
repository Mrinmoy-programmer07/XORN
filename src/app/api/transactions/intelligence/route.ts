import { apiHandler } from "@/server/api-handler";
import { getStellarConfig } from "@/config/stellar";
import {
  intelligenceInputSchema,
  analyzeTransaction,
} from "@/core/analysis/service";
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
      body = intelligenceInputSchema.safeParse(
        await readLimitedJson(
          request,
          Math.ceil(config.maxXdrBytes / 3) * 4 + 8192,
        ),
      );
    if (!body.success)
      throw new BlockchainError(
        "INVALID_REQUEST",
        "Provide unsigned XDR, explicit TESTNET context and an optional standard public reviewed account only.",
      );
    return transactionJson(await analyzeTransaction(body.data, config));
  });
}

export function POST(request: Request) {
  return apiHandler("/api/transactions/intelligence", () => handle(request));
}
