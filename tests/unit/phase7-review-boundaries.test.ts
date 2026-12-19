// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { apiRequest } from "@/lib/api-client";
import { retryRead } from "@/core/stellar/read-retry";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
describe("Independent Phase 7 response and retry review", () => {
  const schema = z.object({ eligibleForSigningReview: z.boolean() });
  it.each([
    { success: true, requestId: "invalid", schemaVersion: "1.0" },
    {
      success: true,
      requestId: "10000000-0000-4000-8000-000000000007",
      schemaVersion: "2.0",
    },
    { success: false, requestId: "invalid", schemaVersion: "1.0" },
    { schemaVersion: "2.0" },
  ])(
    "does not reinterpret a malformed API envelope as a legacy eligibility response %#",
    async (envelope) => {
      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValue(
            Response.json({ ...envelope, eligibleForSigningReview: true }),
          ),
      );
      await expect(
        apiRequest("/api/transactions/review", schema),
      ).rejects.toThrow();
    },
  );
  it("supports genuine legacy domain responses and the current API envelope", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          Response.json({ eligibleForSigningReview: false }),
        )
        .mockResolvedValueOnce(
          Response.json({
            success: true,
            requestId: "10000000-0000-4000-8000-000000000007",
            schemaVersion: "1.0",
            data: { eligibleForSigningReview: false },
          }),
        ),
    );
    expect(await apiRequest("legacy", schema)).toEqual({
      eligibleForSigningReview: false,
    });
    expect(await apiRequest("current", schema)).toEqual({
      eligibleForSigningReview: false,
    });
  });
  it("accepts successful current envelopes retaining a legacy null error field", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json({
          success: true,
          requestId: "10000000-0000-4000-8000-000000000007",
          schemaVersion: "1.0",
          error: null,
          data: { eligibleForSigningReview: false },
        }),
      ),
    );
    expect(await apiRequest("/api/stellar/assets", schema)).toEqual({
      eligibleForSigningReview: false,
    });
  });
  it("does not start a metadata retry after the caller budget expires during backoff", async () => {
    vi.useFakeTimers();
    const read = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error("fetch failed")), 950),
          ),
      )
      .mockResolvedValue(1);
    const pending = retryRead(read, 1000).then(
      (value) => ({ value, error: null }),
      (error) => ({ value: undefined, error }),
    );
    await vi.runAllTimersAsync();
    expect((await pending).error).toBeInstanceOf(Error);
    expect((await pending).error.message).toBe("fetch failed");
    expect(read).toHaveBeenCalledOnce();
  });
});
