import { developerRoute } from "@/server/developer-http";
import { developerCapabilities } from "@/server/developer-service";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function GET(request: Request) {
  return developerRoute(request, "GET", () => developerCapabilities());
}
export function OPTIONS(request: Request) {
  return developerRoute(request, "GET", () => null);
}
