import { executionStatus } from "@/server/execution-http";
import { transactionHashSchema } from "@/core/transactions/execution-model";
import { getTransactionStatus } from "@/core/transactions/confirmation";
import { ApiError } from "@/core/api/errors";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function GET(request: Request) {
  return executionStatus(async () => {
    const url = new URL(request.url);
    if (
      request.url.length > 512 ||
      url.searchParams.size !== 1 ||
      !url.searchParams.has("hash")
    )
      throw new ApiError(
        "INVALID_REQUEST",
        "Provide one lowercase 64-character transaction hash.",
      );
    return getTransactionStatus(
      transactionHashSchema.parse(url.searchParams.get("hash")),
    );
  });
}
