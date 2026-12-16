import "server-only";
import { createAccountAccess } from "./account-access";
import { errorResponse } from "./stellar-http";
import { BlockchainError } from "@/core/stellar/errors";
const access = createAccountAccess(Date.now, { concurrent: 2, perMinute: 20 });
export function transactionJson(value: unknown) {
  const body = JSON.stringify(value);
  if (Buffer.byteLength(body) > 2 * 1024 * 1024)
    throw new BlockchainError(
      "VALUE_LIMIT_EXCEEDED",
      "The response exceeds the supported evidence size.",
    );
  return new Response(body, {
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}
export async function withTransactionAccess(action: () => Promise<Response>) {
  const release = access.enter();
  if (!release)
    return Response.json(
      {
        error: {
          code: "RATE_LIMITED",
          message: "Testnet preparation requests are busy. Retry shortly.",
          retryable: true,
          action: "Wait before retrying.",
        },
      },
      {
        status: 429,
        headers: { "Cache-Control": "no-store", "Retry-After": "60" },
      },
    );
  try {
    return await action();
  } catch (error) {
    return errorResponse(error);
  } finally {
    release();
  }
}
