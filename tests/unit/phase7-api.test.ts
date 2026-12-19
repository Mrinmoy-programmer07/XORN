// @vitest-environment node
import { afterEach, describe, it, expect, vi } from "vitest";
import { POST } from "@/app/api/transactions/review/route";
import { createTransactionReviewService } from "@/server/review-service";
import { BlockchainError } from "@/core/stellar/errors";
import { inspectorReviewTransport } from "../fixtures/security-transport";
import { GET as appHealth } from "@/app/api/health/route";
vi.mock("server-only", () => ({}));
vi.mock("@/server/review-service", () => ({
  createTransactionReviewService: vi.fn(),
  validateTransactionReview: vi.fn(),
}));
afterEach(() => vi.unstubAllEnvs());
const request = () =>
  new Request("http://localhost/api/transactions/review", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mode: "INSPECT_XDR",
      network: "TESTNET",
      xdr: "synthetic",
    }),
  });
describe("Phase 7 HTTP integration with mocked service boundary", () => {
  it("returns versioned correlated data while preserving legacy fields and high-risk/blocked domain results", async () => {
    const data = inspectorReviewTransport(),
      review = vi.fn().mockResolvedValue(data);
    vi.mocked(createTransactionReviewService).mockReturnValue({ review });
    const response = await POST(request()),
      body = await response.json();
    expect(response.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.data).toEqual(data);
    expect(body.analysis).toEqual(data.analysis);
    expect(body.schemaVersion).toBe("1.0");
    expect(body.requestId).toBe(response.headers.get("x-request-id"));
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(review).toHaveBeenCalledExactlyOnceWith({
      mode: "INSPECT_XDR",
      network: "TESTNET",
      xdr: "synthetic",
    });
  });
  it("bounds concurrent requests with retryable 429 and releases capacity after settlement", async () => {
    const resolvers: Array<
      (r: ReturnType<typeof inspectorReviewTransport>) => void
    > = [];
    const review = vi.fn(
      () =>
        new Promise<ReturnType<typeof inspectorReviewTransport>>((resolve) => {
          resolvers.push(resolve);
        }),
    );
    vi.mocked(createTransactionReviewService).mockReturnValue({ review });
    const first = POST(request()),
      second = POST(request());
    await vi.waitFor(() => expect(review).toHaveBeenCalledTimes(2));
    const spoofed = request();
    spoofed.headers.set("x-forwarded-for", "198.51.100.7");
    spoofed.headers.set("x-real-ip", "203.0.113.8");
    spoofed.headers.set("x-request-id", "attacker-controlled");
    const limited = await POST(spoofed);
    expect(limited.status).toBe(429);
    expect(limited.headers.get("x-request-id")).not.toBe("attacker-controlled");
    expect(limited.headers.get("retry-after")).toBe("60");
    expect(await limited.json()).toMatchObject({
      success: false,
      error: { code: "RATE_LIMITED", retryable: true },
    });
    resolvers.forEach((resolve) => resolve(inspectorReviewTransport()));
    expect((await first).status).toBe(200);
    expect((await second).status).toBe(200);
    vi.mocked(createTransactionReviewService).mockReturnValue({
      review: vi.fn().mockResolvedValue(inspectorReviewTransport()),
    });
    expect((await POST(request())).status).toBe(200);
  });
  it("maps upstream timeout safely and keeps internal errors opaque", async () => {
    vi.mocked(createTransactionReviewService).mockReturnValue({
      review: vi
        .fn()
        .mockRejectedValue(
          new BlockchainError(
            "RPC_TIMEOUT",
            "The blockchain request timed out.",
            true,
          ),
        ),
    });
    const timeout = await POST(request());
    expect(timeout.status).toBe(503);
    expect(await timeout.json()).toMatchObject({
      success: false,
      error: { code: "RPC_TIMEOUT", retryable: true },
    });
    vi.mocked(createTransactionReviewService).mockReturnValue({
      review: vi.fn().mockRejectedValue(new Error("internal-secret-stack")),
    });
    const internal = await POST(request());
    expect(internal.status).toBe(500);
    expect(JSON.stringify(await internal.json())).not.toContain(
      "internal-secret-stack",
    );
  });
  it("health reports readiness without exposing configured secret material or claiming an unchecked RPC", async () => {
    const secret = "C".repeat(42) + "A";
    vi.stubEnv("XORN_REVIEW_SECRET", secret);
    const response = await appHealth(),
      body = await response.json();
    expect(body.data.reviewArtifacts).toMatchObject({
      configured: true,
      executionReviewReady: false,
    });
    expect(body.data.securityEngine.ready).toBe(true);
    expect(body.data.stellarConnectivity.checked).toBe(false);
    expect(JSON.stringify(body)).not.toContain(secret);
    expect(JSON.stringify(body)).not.toContain("XORN_REVIEW_SECRET");
  });
});
