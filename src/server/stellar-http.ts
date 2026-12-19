import "server-only";
import { BlockchainError, safeBlockchainError } from "@/core/stellar/errors";
import { ApiError } from "@/core/api/errors";
import { ZodError } from "zod";

export function errorResponse(error: unknown) {
  if (error instanceof ApiError)
    return Response.json(
      {
        error: {
          code: error.code,
          message: error.message,
          retryable: error.retryable,
        },
      },
      { status: error.status, headers: { "Cache-Control": "no-store" } },
    );
  if (error instanceof ZodError)
    return Response.json(
      {
        error: {
          code: "INVALID_REQUEST",
          message: "The request does not match the supported schema.",
          retryable: false,
        },
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  if (!(error instanceof BlockchainError))
    return Response.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: "The request could not be completed.",
          retryable: false,
        },
      },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  const safe = safeBlockchainError(error);
  const status =
    safe.code === "XDR_SIZE_LIMIT_EXCEEDED"
      ? 413
      : [
            "RPC_UNAVAILABLE",
            "RPC_UNHEALTHY",
            "RPC_TIMEOUT",
            "INVALID_RPC_RESPONSE",
          ].includes(safe.code)
        ? 503
        : 400;
  return Response.json(
    { error: safe.toJSON() },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}
/** Bound actual streamed bytes, including requests with absent/dishonest Content-Length. */
export async function readLimitedJson(
  request: Request,
  limit: number,
): Promise<unknown> {
  if (
    request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !==
    "application/json"
  )
    throw new BlockchainError(
      "INVALID_REQUEST",
      "Use application/json for the decoding request.",
    );
  const length = request.headers.get("content-length");
  if (length && (!/^[0-9]+$/.test(length) || BigInt(length) > BigInt(limit)))
    throw new BlockchainError(
      "XDR_SIZE_LIMIT_EXCEEDED",
      "Request body exceeds the permitted size.",
    );
  if (!request.body)
    throw new BlockchainError(
      "INVALID_REQUEST",
      "A JSON request body is required.",
    );
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    void reader.cancel().catch(() => {});
  }, 8000);
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > limit) {
        // Cancellation is cleanup, not part of the rejection deadline.
        void reader.cancel().catch(() => {});
        throw new BlockchainError(
          "XDR_SIZE_LIMIT_EXCEEDED",
          "Request body exceeds the permitted size.",
        );
      }
      chunks.push(chunk.value);
    }
    if (timedOut)
      throw new BlockchainError(
        "INVALID_REQUEST",
        "The request body timed out.",
      );
    const bytes = Buffer.concat(chunks);
    try {
      return JSON.parse(
        new TextDecoder("utf-8", { fatal: true }).decode(bytes),
      );
    } catch {
      throw new BlockchainError(
        "INVALID_REQUEST",
        "Provide a valid UTF-8 JSON request body.",
      );
    }
  } catch (error) {
    if (error instanceof BlockchainError) throw error;
    throw new BlockchainError(
      "INVALID_REQUEST",
      "The request body could not be read.",
    );
  } finally {
    clearTimeout(timeout);
    reader.releaseLock();
  }
}
