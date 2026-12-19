import { getStellarConfig } from "@/config/stellar";
import { reviewRequestSchema } from "@/core/transactions/review-types";
import { readLimitedJson } from "@/server/stellar-http";
import {
  withTransactionAccess,
  transactionJson,
} from "@/server/transaction-http";
import { apiHandler } from "@/server/api-handler";
import { createTransactionReviewService } from "@/server/review-service";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  return apiHandler("/api/transactions/review", () =>
    withTransactionAccess(async () => {
      const config = getStellarConfig();
      const input = reviewRequestSchema.parse(
        await readLimitedJson(
          request,
          Math.ceil(config.maxXdrBytes / 3) * 4 + 24576,
        ),
      );
      return transactionJson(
        await createTransactionReviewService(config).review(input),
      );
    }),
  );
}
