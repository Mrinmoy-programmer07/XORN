import "server-only";
import { randomUUID } from "node:crypto";
import { ApiError } from "@/core/api/errors";
import { BlockchainError } from "@/core/stellar/errors";
import { ZodError } from "zod";
/** A strict logging allowlist: no payloads, addresses, intent, tokens or exception text. */
export async function apiHandler(
  endpoint: string,
  action: () => Promise<Response> | Response,
): Promise<Response> {
  const requestId = randomUUID(),
    start = Date.now();
  let status = 500,
    verdict: string | undefined,
    simulation: string | undefined,
    code: string | undefined,
    validation: boolean | undefined;
  try {
    let response: Response;
    try {
      response = await action();
    } catch (e) {
      const known = e instanceof ApiError || e instanceof BlockchainError;
      const error = known
        ? { code: e.code, message: e.message, retryable: e.retryable }
        : e instanceof ZodError
          ? {
              code: "INVALID_REQUEST",
              message: "The request does not match the supported schema.",
              retryable: false,
            }
          : {
              code: "INTERNAL_ERROR",
              message: "The request could not be completed.",
              retryable: false,
            };
      const http =
        e instanceof ApiError
          ? e.status
          : e instanceof ZodError
            ? 400
            : e instanceof BlockchainError
              ? e.code === "XDR_SIZE_LIMIT_EXCEEDED"
                ? 413
                : e.retryable
                  ? 503
                  : 400
              : 500;
      response = Response.json({ error }, { status: http });
    }
    status = response.status;
    const value = (await response.json()) as Record<string, unknown>;
    const headers = new Headers(response.headers);
    headers.set("Cache-Control", "no-store");
    headers.set("X-Request-Id", requestId);
    headers.set("Content-Type", "application/json");
    let body: unknown;
    if (status >= 400 && value.error) {
      const error = value.error as {
        code?: string;
        message?: string;
        retryable?: boolean;
        action?: string;
      };
      code = error.code;
      body = {
        ...(endpoint === "/api/stellar/health"
          ? { ...value, data: value }
          : {}),
        success: false,
        requestId,
        schemaVersion: "1.0",
        error: {
          code: error.code ?? "INTERNAL_ERROR",
          message: error.message ?? "Request unavailable.",
          retryable: error.retryable ?? false,
          ...(error.action ? { action: error.action } : {}),
        },
      };
    } else {
      // Legacy fields are retained during the migration. New clients use data.
      const report = value.analysis as
        | {
            security?: { verdict: string };
            intelligence?: { simulation?: { status: string } };
          }
        | undefined;
      verdict =
        report?.security?.verdict ??
        (value.security as { verdict?: string } | undefined)?.verdict;
      simulation =
        report?.intelligence?.simulation?.status ??
        (value.simulation as { status?: string } | undefined)?.status;
      validation = typeof value.valid === "boolean" ? value.valid : undefined;
      body = {
        ...value,
        success: status < 400,
        requestId,
        schemaVersion: "1.0",
        data: value,
        limitations: Array.isArray(value.limitations) ? value.limitations : [],
      };
    }
    const serialized = JSON.stringify(body);
    if (Buffer.byteLength(serialized, "utf8") > 2 * 1024 * 1024) {
      status = 413;
      code = "RESPONSE_SIZE_LIMIT";
      return Response.json(
        {
          success: false,
          requestId,
          schemaVersion: "1.0",
          error: {
            code,
            message: "Evidence exceeds the response limit.",
            retryable: false,
          },
        },
        { status, headers },
      );
    }
    return new Response(serialized, { status, headers });
  } catch {
    status = 500;
    code = "INTERNAL_ERROR";
    return Response.json(
      {
        success: false,
        requestId,
        schemaVersion: "1.0",
        error: {
          code,
          message: "The request could not be completed.",
          retryable: false,
        },
      },
      {
        status,
        headers: { "Cache-Control": "no-store", "X-Request-Id": requestId },
      },
    );
  } finally {
    console.info(
      JSON.stringify({
        event: "api_request",
        requestId,
        endpoint,
        status,
        durationMs: Date.now() - start,
        ...(code ? { code } : {}),
        ...(verdict ? { verdict } : {}),
        ...(simulation ? { simulation } : {}),
        ...(validation !== undefined ? { validation } : {}),
      }),
    );
  }
}
