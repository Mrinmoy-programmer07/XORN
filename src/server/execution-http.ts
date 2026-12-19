import "server-only";
import { getStellarConfig } from "@/config/stellar";
import { ApiError } from "@/core/api/errors";
import { readLimitedJson } from "./stellar-http";
import { apiHandler } from "./api-handler";
import { withTransactionAccess, transactionJson } from "./transaction-http";
import { createAccountAccess } from "./account-access";
const statusAccess = createAccountAccess(Date.now, {
  concurrent: 4,
  perMinute: 120,
});
export function executionPost(
  path: string,
  request: Request,
  action: (input: unknown) => Promise<unknown>,
) {
  return apiHandler(path, () =>
    withTransactionAccess(async () => {
      const config = getStellarConfig();
      return transactionJson(
        await action(
          await readLimitedJson(
            request,
            Math.ceil(config.maxXdrBytes / 3) * 4 + 24576,
          ),
        ),
      );
    }),
  );
}
export function executionStatus(action: () => Promise<unknown>) {
  return apiHandler("/api/transactions/status", async () => {
    const release = statusAccess.enter();
    if (!release)
      throw new ApiError(
        "RATE_LIMITED",
        "Status requests are busy. Retry later.",
        429,
        true,
      );
    try {
      return transactionJson(await action());
    } finally {
      release();
    }
  });
}
