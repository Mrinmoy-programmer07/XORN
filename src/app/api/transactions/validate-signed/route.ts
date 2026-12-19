import { executionPost } from "@/server/execution-http";
import { validateExecution } from "@/server/execution-service";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function POST(request: Request) {
  return executionPost(
    "/api/transactions/validate-signed",
    request,
    async (input) => (await validateExecution(input, true)).validation,
  );
}
