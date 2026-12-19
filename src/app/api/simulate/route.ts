import { apiHandler } from "@/server/api-handler";
import { getStellarConfig } from "@/config/stellar";
import { simulateInputSchema } from "@/core/transactions/input";
import { simulateUnsigned } from "@/core/simulation/simulator";
import { BlockchainError } from "@/core/stellar/errors";
import { readLimitedJson } from "@/server/stellar-http";
import {
  withTransactionAccess,
  transactionJson,
} from "@/server/transaction-http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
async function handle(request: Request) {
  return withTransactionAccess(async () => {
    const config = getStellarConfig(),
      body = simulateInputSchema.safeParse(
        await readLimitedJson(
          request,
          Math.ceil(config.maxXdrBytes / 3) * 4 + 8192,
        ),
      );
    if (!body.success)
      throw new BlockchainError(
        "INVALID_REQUEST",
        "Provide only unsigned xdr and explicit TESTNET network context.",
      );
    if (
      Buffer.from(body.data.xdr.replace(/[\r\n\t ]/g, ""), "base64").length >
      config.maxXdrBytes
    )
      throw new BlockchainError(
        "XDR_SIZE_LIMIT_EXCEEDED",
        "Transaction exceeds the configured XDR limit.",
      );
    return transactionJson(
      await simulateUnsigned(body.data.xdr, body.data.network, config),
    );
  });
}

export function POST(request: Request) {
  return apiHandler("/api/simulate", () => handle(request));
}
