import "server-only";
import { ApiError } from "@/core/api/errors";
import { apiHandler } from "./api-handler";
import { createAccountAccess } from "./account-access";
import { MAX_RESPONSE_BYTES } from "@xorn/sdk";
const access = createAccountAccess(Date.now, { concurrent: 2, perMinute: 20 });
function originAllowed(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return null;
  const configured = process.env.XORN_DEVELOPER_ORIGINS ?? "";
  if (configured.length > 4096)
    throw new ApiError(
      "INVALID_CONFIGURATION",
      "Developer origin configuration is invalid.",
      503,
    );
  const origins = configured
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (origins.length > 16)
    throw new ApiError(
      "INVALID_CONFIGURATION",
      "Developer origin configuration is invalid.",
      503,
    );
  for (const value of origins) {
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      throw new ApiError(
        "INVALID_CONFIGURATION",
        "Developer origin configuration is invalid.",
        503,
      );
    }
    if (
      url.origin !== value ||
      (url.protocol !== "https:" &&
        !(
          url.protocol === "http:" &&
          ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
        ))
    )
      throw new ApiError(
        "INVALID_CONFIGURATION",
        "Developer origin configuration is invalid.",
        503,
      );
  }
  if (origin !== new URL(request.url).origin && !origins.includes(origin))
    throw new ApiError(
      "ORIGIN_NOT_ALLOWED",
      "This origin is not allowed to use the developer API.",
      403,
    );
  return origin;
}
export async function developerRoute(
  request: Request,
  method: "GET" | "POST",
  action: () => Promise<unknown> | unknown,
) {
  let origin: string | null = null;
  const response = await apiHandler(new URL(request.url).pathname, async () => {
    origin = originAllowed(request);
    if (request.method === "OPTIONS") {
      const requested = request.headers.get("access-control-request-method");
      const headers = (
        request.headers.get("access-control-request-headers") ?? ""
      )
        .toLowerCase()
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (
        !origin ||
        requested !== method ||
        headers.some((h) => h !== "content-type")
      )
        throw new ApiError(
          "INVALID_REQUEST",
          "Unsupported analysis preflight.",
          400,
        );
      return Response.json({ preflight: true });
    }
    const release = access.enter();
    if (!release)
      throw new ApiError(
        "RATE_LIMITED",
        "Developer analysis is busy. Wait one minute and retry.",
        429,
        true,
      );
    try {
      return Response.json(await action());
    } finally {
      release();
    }
  });
  const envelope = await response.json();
  const headers = new Headers(response.headers);
  headers.set("Vary", "Origin");
  if (origin) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Expose-Headers", "X-Request-Id, Retry-After");
  }
  if (response.status === 429) headers.set("Retry-After", "60");
  if (request.method === "OPTIONS" && response.ok) {
    headers.set("Access-Control-Allow-Methods", method);
    headers.set("Access-Control-Allow-Headers", "Content-Type");
    return new Response(null, { status: 204, headers });
  }
  const body = JSON.stringify({
    apiVersion: "1",
    schemaVersion: "1.0",
    requestId: envelope.requestId,
    success: envelope.success,
    ...(envelope.success ? { data: envelope.data } : { error: envelope.error }),
  });
  if (Buffer.byteLength(body) > MAX_RESPONSE_BYTES)
    throw new Error("Public response exceeded the inherited response limit.");
  return new Response(body, { status: response.status, headers });
}
