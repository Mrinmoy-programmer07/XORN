import { getStellarConfig } from "@/config/stellar";
import { createAccountService } from "@/core/stellar/account";
import { requireStandardAccount } from "@/core/stellar/address";
import { BlockchainError } from "@/core/stellar/errors";
import { errorResponse } from "@/server/stellar-http";
import { accountAccess } from "@/server/account-access";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  let release: (() => void) | null = null;
  try {
    if (request.url.length > 512)
      throw new BlockchainError(
        "INVALID_REQUEST",
        "Use one public account address.",
      );
    const query = new URL(request.url).searchParams;
    if (query.size !== 1 || !query.has("address"))
      throw new BlockchainError(
        "INVALID_REQUEST",
        "Use only the address parameter.",
      );
    const address = requireStandardAccount(query.get("address") ?? "");
    release = accountAccess.enter();
    if (!release)
      return Response.json(
        {
          error: {
            code: "RATE_LIMITED",
            message: "Account reads are busy. Retry shortly.",
            retryable: true,
          },
        },
        {
          status: 429,
          headers: { "Cache-Control": "no-store", "Retry-After": "60" },
        },
      );
    const account =
      await createAccountService(getStellarConfig()).getAccount(address);
    return Response.json(
      { network: "TESTNET", retrievedAt: new Date().toISOString(), account },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  } finally {
    release?.();
  }
}
