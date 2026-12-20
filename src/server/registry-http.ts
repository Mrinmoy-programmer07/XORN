import "server-only";
import { apiHandler } from "./api-handler";
import { withTransactionAccess, transactionJson } from "./transaction-http";
import { readLimitedJson } from "./stellar-http";
import { createRegistryClient } from "@/core/registry/client";
export function registryInfo() {
  return apiHandler("/api/registry/info", () =>
    withTransactionAccess(async () =>
      transactionJson(await createRegistryClient().info()),
    ),
  );
}
export function registryVerify(request: Request) {
  return apiHandler("/api/registry/verify", () =>
    withTransactionAccess(async () =>
      transactionJson(
        await createRegistryClient().getReview(
          await readLimitedJson(request, 2048),
        ),
      ),
    ),
  );
}
