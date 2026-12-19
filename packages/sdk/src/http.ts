import { z } from "zod";
import { XornError } from "./errors.js";
import {
  API_VERSION,
  MAX_RESPONSE_BYTES,
  MAX_REQUEST_BYTES,
} from "./contracts.js";
export interface RequestOptions {
  signal?: AbortSignal;
}
export interface XornClientConfig {
  baseUrl: string;
  network?: "TESTNET";
  timeoutMs?: number;
  fetch?: typeof globalThis.fetch;
}
const configSchema = z.strictObject({
  baseUrl: z.string().max(2048).url(),
  network: z.literal("TESTNET").default("TESTNET"),
  timeoutMs: z.number().int().min(100).max(180000).default(45000),
  fetch: z
    .custom<typeof globalThis.fetch>((v) => typeof v === "function")
    .optional(),
});
export function parseConfig(input: XornClientConfig) {
  if (input && input.network !== undefined && input.network !== "TESTNET")
    throw new XornError(
      "UNSUPPORTED_NETWORK",
      "Only Stellar Testnet is supported.",
    );
  const parsed = configSchema.safeParse(input);
  if (!parsed.success)
    throw new XornError(
      "INVALID_CONFIGURATION",
      "Provide a XORN deployment URL, TESTNET network and timeout of 100–180000 ms.",
    );
  const url = new URL(parsed.data.baseUrl);
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    (url.protocol !== "https:" && !(url.protocol === "http:" && loopback)) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== "/"
  )
    throw new XornError(
      "INVALID_CONFIGURATION",
      "Use an HTTPS XORN origin, or HTTP loopback for development; credentials, paths, query and fragment are forbidden.",
    );
  if (
    [
      "soroban-testnet.stellar.org",
      "horizon-testnet.stellar.org",
      "horizon.stellar.org",
    ].includes(url.hostname)
  )
    throw new XornError(
      "INVALID_CONFIGURATION",
      "Configure a XORN API deployment, not a Stellar RPC/Horizon endpoint.",
    );
  const fetcher = parsed.data.fetch ?? globalThis.fetch;
  if (typeof fetcher !== "function")
    throw new XornError(
      "INVALID_CONFIGURATION",
      "A Fetch implementation is required.",
    );
  return { ...parsed.data, baseUrl: url.origin, fetcher };
}
const envelopeSchema = z.object({
  apiVersion: z.literal(API_VERSION),
  schemaVersion: z.literal("1.0"),
  success: z.boolean(),
  requestId: z.uuid(),
  data: z.unknown().optional(),
  error: z
    .object({
      code: z.string().max(100),
      message: z.string().max(1000),
      retryable: z.boolean(),
    })
    .optional(),
});
function serverError(code: string, status: number) {
  if (status === 429) return "RATE_LIMITED" as const;
  if (code.startsWith("RPC_") || code === "NETWORK_MISMATCH")
    return "RPC_UNAVAILABLE" as const;
  if (code === "INVALID_XDR") return "INVALID_XDR" as const;
  if (status >= 500) return "API_UNAVAILABLE" as const;
  return "INVALID_REQUEST" as const;
}
export function createHttp(config: ReturnType<typeof parseConfig>) {
  return async function request<T>(
    path: string,
    schema: z.ZodType<T>,
    body?: unknown,
    options: RequestOptions = {},
  ): Promise<T> {
    const controller = new AbortController();
    let timedOut = false;
    const onAbort = () => controller.abort();
    if (options.signal?.aborted)
      throw new XornError("REQUEST_ABORTED", "Request cancelled.");
    options.signal?.addEventListener("abort", onAbort, { once: true });
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, config.timeoutMs);
    let status: number | undefined, requestId: string | undefined;
    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
    const aborted = new Promise<never>((_, reject) =>
      controller.signal.addEventListener(
        "abort",
        () =>
          reject(
            new XornError(
              timedOut ? "REQUEST_TIMEOUT" : "REQUEST_ABORTED",
              timedOut ? "XORN request timed out." : "Request cancelled.",
              status,
              requestId,
              timedOut,
            ),
          ),
        { once: true },
      ),
    );
    async function perform() {
      const serialized = body === undefined ? undefined : JSON.stringify(body);
      if (
        serialized &&
        new TextEncoder().encode(serialized).length > MAX_REQUEST_BYTES
      )
        throw new XornError(
          "INVALID_REQUEST",
          "Request exceeds the public API size limit.",
        );
      const response = await config.fetcher(
        `${config.baseUrl}/api/v1/${path}`,
        {
          method: serialized === undefined ? "GET" : "POST",
          credentials: "omit",
          cache: "no-store",
          redirect: "error",
          headers:
            serialized === undefined
              ? { Accept: "application/json" }
              : {
                  Accept: "application/json",
                  "Content-Type": "application/json",
                },
          body: serialized,
          signal: controller.signal,
        },
      );
      if (controller.signal.aborted) {
        void response.body?.cancel().catch(() => {});
        throw new XornError("REQUEST_ABORTED", "Request cancelled.");
      }
      status = response.status;
      requestId = response.headers.get("x-request-id") ?? undefined;
      const length = response.headers.get("content-length");
      if (
        (length &&
          (!/^\d+$/.test(length) ||
            BigInt(length) > BigInt(MAX_RESPONSE_BYTES))) ||
        !response.body
      )
        throw new XornError(
          "INVALID_RESPONSE",
          "Missing or oversized response body.",
          status,
          requestId,
        );
      reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      for (;;) {
        const chunk = await reader.read();
        if (chunk.done) break;
        size += chunk.value.byteLength;
        if (size > MAX_RESPONSE_BYTES)
          throw new XornError(
            "INVALID_RESPONSE",
            "Response exceeds the API limit.",
            status,
            requestId,
          );
        chunks.push(chunk.value);
      }
      const bytes = new Uint8Array(size);
      let offset = 0;
      for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.byteLength;
      }
      let raw: unknown;
      try {
        raw = JSON.parse(
          new TextDecoder("utf-8", { fatal: true }).decode(bytes),
        );
      } catch {
        throw new XornError(
          "INVALID_RESPONSE",
          "API returned invalid JSON.",
          status,
          requestId,
        );
      }
      if (
        typeof raw === "object" &&
        raw &&
        "apiVersion" in raw &&
        raw.apiVersion !== API_VERSION
      )
        throw new XornError(
          "UNSUPPORTED_API_VERSION",
          "Unsupported XORN API version.",
          status,
          requestId,
        );
      const pending: Array<[unknown, number]> = [[raw, 0]];
      let nodes = 0;
      while (pending.length) {
        const [value, depth] = pending.pop()!;
        if (++nodes > 50000 || depth > 64)
          throw new XornError(
            "INVALID_RESPONSE",
            "Response exceeds structural resource limits.",
            status,
            requestId,
          );
        if (value && typeof value === "object")
          for (const child of Object.values(value))
            pending.push([child, depth + 1]);
      }
      const parsed = envelopeSchema.safeParse(raw);
      if (!parsed.success)
        throw new XornError(
          "INVALID_RESPONSE",
          "Invalid XORN API envelope.",
          status,
          requestId,
        );
      const value = parsed.data;
      if (requestId && requestId !== value.requestId)
        throw new XornError(
          "INVALID_RESPONSE",
          "Request identifiers disagree.",
          status,
          requestId,
        );
      requestId = value.requestId;
      if (!response.ok || !value.success) {
        if (!value.error)
          throw new XornError(
            "INVALID_RESPONSE",
            "Missing structured API error.",
            status,
            requestId,
          );
        throw new XornError(
          serverError(value.error.code, status),
          value.error.message,
          status,
          requestId,
          value.error.retryable,
          value.error.code,
        );
      }
      if (value.error)
        throw new XornError(
          "INVALID_RESPONSE",
          "Contradictory API response.",
          status,
          requestId,
        );
      const result = schema.safeParse(value.data);
      if (!result.success)
        throw new XornError(
          "INVALID_RESPONSE",
          "Response does not match the public contract.",
          status,
          requestId,
        );
      return result.data;
    }
    try {
      return await Promise.race([perform(), aborted]);
    } catch (e) {
      if (e instanceof XornError) throw e;
      throw new XornError(
        "API_UNAVAILABLE",
        "XORN API could not be reached.",
        status,
        requestId,
        true,
      );
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", onAbort);
      if (reader) void reader.cancel().catch(() => {});
    }
  };
}
