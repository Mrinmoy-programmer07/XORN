import { executionPost } from "@/server/execution-http";
import { secureExecutionService } from "@/server/execution-service";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function POST(request: Request) {
  return executionPost("/api/transactions/submit", request, (input) =>
    secureExecutionService.submit(input),
  );
}
