import { developerRoute } from "@/server/developer-http";
import { developerAnalyze } from "@/server/developer-service";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function POST(request: Request) {
  return developerRoute(request, "POST", () =>
    developerAnalyze(request, "simulate"),
  );
}
export function OPTIONS(request: Request) {
  return developerRoute(request, "POST", () => null);
}
