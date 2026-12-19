/** One bounded retry for transport/503 read failures only. Simulation is never retried. */
export async function retryRead<T>(
  read: () => Promise<T>,
  timeoutMs = Infinity,
): Promise<T> {
  const started = performance.now();
  try {
    return await read();
  } catch (error) {
    const status =
      typeof error === "object" && error !== null && "response" in error
        ? (error.response as { status?: unknown } | undefined)?.status
        : undefined;
    const transient =
      error instanceof Error &&
      (error.message === "fetch failed" ||
        ("code" in error &&
          ["ECONNRESET", "ECONNREFUSED", "EAI_AGAIN"].includes(
            String(error.code),
          )));
    if (!transient && ![502, 503, 504].includes(Number(status))) throw error;
    if (performance.now() - started + 100 >= timeoutMs) throw error;
    await new Promise((resolve) => setTimeout(resolve, 100));
    if (performance.now() - started >= timeoutMs) throw error;
    return read();
  }
}
