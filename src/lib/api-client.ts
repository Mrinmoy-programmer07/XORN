import { z } from "zod";
const envelopeSchema = z.object({
  success: z.boolean(),
  requestId: z.uuid(),
  schemaVersion: z.literal("1.0"),
  data: z.unknown().optional(),
  error: z
    .object({ code: z.string(), message: z.string(), retryable: z.boolean() })
    .nullish(),
});
/** Shared HTTP boundary. Legacy endpoints may retain their original top-level fields. */
export async function apiRequest<T>(
  path: string,
  schema: z.ZodType<T>,
  options: { body?: unknown; signal?: AbortSignal; timeoutMs?: number } = {},
): Promise<T> {
  const response = await fetch(path, {
    method: options.body === undefined ? "GET" : "POST",
    cache: "no-store",
    ...(options.body === undefined
      ? {}
      : {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(options.body),
        }),
    signal: AbortSignal.any([
      ...(options.signal ? [options.signal] : []),
      AbortSignal.timeout(options.timeoutMs ?? 45000),
    ]),
  });
  const raw: unknown = await response.json();
  const envelope = envelopeSchema.safeParse(raw);
  // An advertised API envelope must never fall back to permissive legacy parsing.
  const advertisedEnvelope =
    typeof raw === "object" &&
    raw !== null &&
    ["success", "requestId", "schemaVersion"].some((key) =>
      Object.hasOwn(raw, key),
    );
  if (advertisedEnvelope && !envelope.success)
    throw new Error(
      "API response unavailable or invalid; unsupported API envelope.",
    );
  if (!response.ok || (envelope.success && !envelope.data.success)) {
    const legacyError = z
      .object({
        error: z.object({
          code: z.string().max(80).optional(),
          message: z.string().max(1000),
        }),
      })
      .safeParse(raw);
    const error = envelope.success
      ? envelope.data.error
      : legacyError.success
        ? legacyError.data.error
        : null;
    throw new Error(
      error
        ? `${error.code ? `${error.code}: ` : ""}${error.message}`
        : "The API request failed. Check inputs and Testnet availability.",
    );
  }
  const value = schema.safeParse(envelope.success ? envelope.data.data : raw);
  if (!value.success)
    throw new Error(
      "API response unavailable or invalid; check the supported schema and retry.",
    );
  return value.data;
}
