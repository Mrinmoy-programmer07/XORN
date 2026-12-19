import { developerRoute } from "@/server/developer-http";
import { developerHealth } from "@/server/developer-service";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function GET(request: Request) {
  return developerRoute(request, "GET", () => developerHealth());
}
export function OPTIONS(request: Request) {
  return developerRoute(request, "GET", () => null);
}
