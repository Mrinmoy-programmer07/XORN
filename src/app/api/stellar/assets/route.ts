import { apiHandler } from "@/server/api-handler";
import { getStellarConfig } from "@/config/stellar";
import { nativeAsset, verifyNativeAsset } from "@/core/stellar/assets";
import { BlockchainError, safeBlockchainError } from "@/core/stellar/errors";
import {
  withTransactionAccess,
  transactionJson,
} from "@/server/transaction-http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
async function handle(request: Request) {
  return withTransactionAccess(async () => {
    if (new URL(request.url).searchParams.size)
      throw new BlockchainError(
        "INVALID_REQUEST",
        "The asset registry accepts no caller-selected networks, contracts or endpoints.",
      );
    try {
      return transactionJson({
        network: "TESTNET",
        assets: [await verifyNativeAsset(getStellarConfig())],
        error: null,
      });
    } catch (error) {
      const safe = safeBlockchainError(error);
      return transactionJson({
        network: "TESTNET",
        assets: [{ ...nativeAsset(), reason: safe.message }],
        error: safe.toJSON(),
      });
    }
  });
}

export function GET(request: Request) {
  return apiHandler("/api/stellar/assets", () => handle(request));
}
