import { apiHandler } from "@/server/api-handler";
import { getStellarConfig } from "@/config/stellar";
import { buildInputSchema } from "@/core/transactions/contracts";
import { buildTransfer } from "@/core/transactions/builder";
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
    const body = buildInputSchema.safeParse(
      await readLimitedJson(request, 8192),
    );
    if (!body.success)
      throw new BlockchainError(
        "INVALID_TRANSACTION_INPUT",
        "Provide validated transfer inputs and an independent intent snapshot only.",
        false,
        undefined,
        "Correct the form and capture a new declaration.",
      );
    return transactionJson(
      await buildTransfer(
        body.data.input,
        getStellarConfig(),
        undefined,
        new Date(),
        body.data.intent,
      ),
    );
  });
}

export function POST(request: Request) {
  return apiHandler("/api/transactions/build", () => handle(request));
}
