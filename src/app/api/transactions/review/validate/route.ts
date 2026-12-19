import { getStellarConfig } from "@/config/stellar";
import { validateReviewRequestSchema } from "@/core/transactions/review-types";
import { readLimitedJson } from "@/server/stellar-http";
import {
  withTransactionAccess,
  transactionJson,
} from "@/server/transaction-http";
import { apiHandler } from "@/server/api-handler";
import { validateTransactionReview } from "@/server/review-service";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  return apiHandler("/api/transactions/review/validate", () =>
    withTransactionAccess(async () => {
      const config = getStellarConfig();
      const input = validateReviewRequestSchema.parse(
        await readLimitedJson(
          request,
          Math.ceil(config.maxXdrBytes / 3) * 4 + 24576,
        ),
      );
      return transactionJson(await validateTransactionReview(input, config));
    }),
  );
}
