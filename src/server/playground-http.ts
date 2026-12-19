import "server-only";
import { createAccountAccess } from "./account-access";
import { ApiError } from "@/core/api/errors";
const access = createAccountAccess(Date.now, { concurrent: 2, perMinute: 12 });
export async function withPlaygroundAccess(action: () => Promise<Response>) {
  const release = access.enter();
  if (!release)
    throw new ApiError(
      "RATE_LIMITED",
      "Playground requests are busy. Wait one minute before retrying.",
      429,
      true,
    );
  try {
    return await action();
  } finally {
    release();
  }
}
