// @vitest-environment node
import { describe, it, expect, vi } from "vitest";
import { createHmac, randomBytes } from "node:crypto";
import { Networks, TransactionBuilder, xdr } from "@stellar/stellar-sdk/base";
import { phase6Fixture } from "../fixtures/phase6";
import { transferForm } from "../fixtures/phase4";
import { transaction } from "../fixtures/stellar";
import {
  createTransactionReviewService,
  validateTransactionReview,
} from "@/server/review-service";
import {
  issueReviewArtifact,
  authenticateReviewArtifact,
} from "@/core/security/review-artifact";
import { reviewSecret } from "@/config/review";
import { evaluateSecurity } from "@/core/security/engine";
import { reviewRequestSchema } from "@/core/transactions/review-types";
import { retryRead } from "@/core/stellar/read-retry";
import { apiHandler } from "@/server/api-handler";
import { POST } from "@/app/api/transactions/review/route";
import { POST as validatePost } from "@/app/api/transactions/review/validate/route";
vi.mock("server-only", () => ({}));
const secret = randomBytes(32);
async function setup() {
  const f = await phase6Fixture();
  const clock = () => new Date(f.input.now!);
  f.reader.getLatestLedger.mockResolvedValue({
    id: "a".repeat(64),
    sequence: 100,
    protocolVersion: 30,
    closeTime: String(Math.floor(clock().getTime() / 1000)),
  });
  vi.clearAllMocks();
  const request = reviewRequestSchema.parse({
    mode: "BUILD_AND_REVIEW",
    input: { ...transferForm, maximumFee: "100000" },
    intent: f.intent,
    wallet: {
      account: transferForm.sourceAccount,
      passphrase: Networks.TESTNET,
    },
  });
  const service = createTransactionReviewService(
    f.config,
    f.reader,
    secret,
    clock,
  );
  const review = await service.review(request);
  const validateInput = {
    artifact: review.artifact,
    network: "TESTNET",
    xdr: review.preparedXdr,
    intent: f.intent,
  };
  const validate = (
    input: unknown = validateInput,
    key: Buffer | null = secret,
    time = clock,
  ) => validateTransactionReview(input, f.config, f.reader, key, time);
  return { ...f, request, review, validateInput, validate, clock, service };
}
function authenticatedChange(token: string, change: Record<string, unknown>) {
  const payload = JSON.parse(
    Buffer.from(token.split(".")[0]!, "base64url").toString("utf8"),
  );
  const data = Buffer.from(JSON.stringify({ ...payload, ...change })).toString(
    "base64url",
  );
  return `${data}.${createHmac("sha256", secret).update(data).digest("base64url")}`;
}
describe("Phase 7 offline orchestration and authenticated review", () => {
  it("authenticates before RPC, allows documented replay without renewal, and rejects expiry during a ledger wait", async () => {
    const f = await setup();
    f.reader.getLatestLedger.mockClear();
    const [payload, tag] = f.review.artifact!.split(".") as [string, string];
    await expect(
      f.validate({
        ...f.validateInput,
        artifact: `${payload}.${tag[0] === "A" ? "B" : "A"}${tag.slice(1)}`,
      }),
    ).rejects.toMatchObject({ code: "INVALID_REVIEW_ARTIFACT" });
    expect(f.reader.getLatestLedger).not.toHaveBeenCalled();
    const first = await f.validate(),
      second = await f.validate();
    expect(first.expiresAt).toBe(second.expiresAt);
    expect(first.reviewId).toBe(second.reviewId);
    let time = f.clock().getTime();
    f.reader.getLatestLedger.mockImplementation(async () => {
      time = Date.parse(f.review.expiresAt!) + 1;
      return {
        id: "a".repeat(64),
        sequence: 100,
        protocolVersion: 30,
        closeTime: String(Math.floor(time / 1000)),
      };
    });
    await expect(
      f.validate(f.validateInput, secret, () => new Date(time)),
    ).rejects.toMatchObject({ code: "REVIEW_EXPIRED" });
  });
  it("keeps unsupported classic transactions inspectable without simulating or issuing an artifact", async () => {
    const f = await setup();
    f.reader.simulateTransaction.mockClear();
    const r = await f.service.review({
      mode: "INSPECT_XDR",
      network: "TESTNET",
      xdr: transaction().toXdr(),
    });
    expect(r.analysis.intelligence.simulation.status).toBe("UNSUPPORTED");
    expect(r.artifact).toBeNull();
    expect(r.eligibility.eligibleForSigningReview).toBe(false);
    expect(f.reader.simulateTransaction).not.toHaveBeenCalled();
  });
  it("builds, simulates exactly once, reuses metadata, authenticates and validates exact prepared bytes", async () => {
    const f = await setup();
    expect(f.review.analysis.security.verdict).toBe("NO_FLAGS");
    expect(f.review.eligibility.eligibleForSigningReview).toBe(true);
    expect(f.reader.simulateTransaction).toHaveBeenCalledOnce();
    expect(f.reader.getNetwork).toHaveBeenCalledOnce();
    expect(f.reader.getLedgerEntries).toHaveBeenCalledOnce();
    expect(f.review.draft?.hash).not.toBe(
      f.review.analysis.security.preparedTransactionHash,
    );
    const validated = await f.validate();
    expect(validated).toMatchObject({
      valid: true,
      reviewId: f.review.reviewId,
      preparedHash: f.review.analysis.security.preparedTransactionHash,
    });
    expect(validated.expiresAt).toBe(f.review.expiresAt);
  });
  it("does not cache simulation or identity across separate attempts on one service", async () => {
    const f = await setup();
    await f.service.review(f.request);
    expect(f.reader.simulateTransaction).toHaveBeenCalledTimes(2);
    expect(f.reader.getNetwork).toHaveBeenCalledTimes(2);
    expect(f.reader.getLedgerEntries).toHaveBeenCalledTimes(2);
  });
  it("keeps matching-intent Inspector independent and inspection-only, with no artifact", async () => {
    const f = await setup();
    f.reader.simulateTransaction.mockClear();
    const r = await f.service.review({
      mode: "INSPECT_XDR",
      xdr: f.built.draft.unsignedXdr,
      network: "TESTNET",
      intent: f.intent,
    });
    expect(r.analysis.security.verdict).toBe("NO_FLAGS");
    expect(r.eligibility.eligibleForSigningReview).toBe(false);
    expect(r.artifact).toBeNull();
    expect(f.reader.simulateTransaction).toHaveBeenCalledOnce();
    expect(r.analysis.security.walletContext).toBeNull();
  });
  it("keeps absent intent observational and missing secret fail-closed", async () => {
    const f = await setup();
    const observation = await f.service.review({
      mode: "INSPECT_XDR",
      xdr: f.built.draft.unsignedXdr,
      network: "TESTNET",
    });
    expect(observation.analysis.security.verdict).toBe("INCONCLUSIVE");
    expect(observation.artifact).toBeNull();
    const service = createTransactionReviewService(
      f.config,
      f.reader,
      null,
      f.clock,
    );
    const r = await service.review(f.request);
    expect(r.analysis.security.verdict).toBe("NO_FLAGS");
    expect(r.artifact).toBeNull();
    expect(r.eligibility.eligibleForSigningReview).toBe(false);
    await expect(f.validate(f.validateInput, null)).rejects.toMatchObject({
      code: "REVIEW_AUTH_UNAVAILABLE",
    });
  });
  it("never rewrites independent intent to match construction inputs", async () => {
    const f = await setup();
    f.reader.simulateTransaction.mockClear();
    await expect(
      f.service.review({
        ...f.request,
        intent: { ...f.intent, expectedAmount: "1", maximumOutflow: "1" },
      }),
    ).rejects.toThrow(/do not match/);
    expect(f.reader.simulateTransaction).not.toHaveBeenCalled();
  });
  it("blocks a restrictive high-risk build review without an artifact", async () => {
    const f = await setup();
    const r = await f.service.review({
      ...f.request,
      policy: { maximumTransfer: "1" },
    });
    expect(r.analysis.security.verdict).toBe("HIGH_RISK");
    expect(r.artifact).toBeNull();
    expect(r.eligibility.eligibleForSigningReview).toBe(false);
  });
  it("preserves RPC failure evidence and blocks missing latest ledger", async () => {
    const f = await setup();
    f.reader.getLatestLedger.mockRejectedValue(new Error("offline"));
    const r = await f.service.review(f.request);
    expect(r.analysis.security.verdict).toBe("INCONCLUSIVE");
    expect(r.artifact).toBeNull();
    await expect(f.validate()).rejects.toMatchObject({
      code: "REVIEW_LEDGER_UNAVAILABLE",
    });
    f.reader.simulateTransaction.mockRejectedValue(new Error("offline"));
    const unavailable = await f.service.review(f.request);
    expect(unavailable.analysis.intelligence.simulation.status).toBe(
      "UNAVAILABLE",
    );
    expect(unavailable.artifact).toBeNull();
  });
  it.each([
    "HIGH_RISK",
    "WARNING",
    "INCONCLUSIVE",
    "SIMULATION_FAILED",
  ] as const)("refuses artifact issuance for %s", async (verdict) => {
    const f = await setup();
    const analysis = structuredClone(f.review.analysis);
    analysis.security.verdict = verdict;
    expect(
      issueReviewArtifact(f.review.reviewId, analysis, secret, f.clock()),
    ).toBeNull();
  });
  it("blocks mismatched wallet accounts and non-Testnet assertions before RPC", async () => {
    const f = await setup();
    f.reader.simulateTransaction.mockClear();
    await expect(
      f.service.review({
        ...f.request,
        wallet: {
          account: transferForm.recipient,
          passphrase: Networks.TESTNET,
        },
      }),
    ).rejects.toMatchObject({ code: "WALLET_SOURCE_MISMATCH" });
    await expect(
      f.service.review({
        ...f.request,
        wallet: {
          account: transferForm.sourceAccount,
          passphrase: Networks.PUBLIC,
        },
      }),
    ).rejects.toThrow();
    expect(f.reader.simulateTransaction).not.toHaveBeenCalled();
  });
  it.each([
    undefined,
    "",
    "predictable",
    "a".repeat(42),
    "!".repeat(43),
    "a".repeat(44),
  ])("rejects invalid secret configuration %#", (value) => {
    expect(reviewSecret(value ?? "")).toBeNull();
  });
  it("accepts exactly 256-bit canonical base64url secret material", () =>
    expect(reviewSecret(secret.toString("base64url"))).toEqual(secret));
  it.each([
    "",
    "abc",
    ".",
    "x".repeat(8193),
    "ab.abc",
    null,
    { artifact: true },
  ])("rejects malformed or oversized artifacts %#", async (token) => {
    const f = await setup();
    expect(() =>
      authenticateReviewArtifact(token, secret, f.clock()),
    ).toThrow();
  });
  it("rejects modified payloads, bad tags and wrong secrets", async () => {
    const f = await setup(),
      token = f.review.artifact!;
    const [payload, tag] = token.split(".");
    expect(() =>
      authenticateReviewArtifact(`${payload}A.${tag}`, secret, f.clock()),
    ).toThrow();
    expect(() =>
      authenticateReviewArtifact(
        `${payload}.${"A".repeat(43)}`,
        secret,
        f.clock(),
      ),
    ).toThrow();
    expect(() =>
      authenticateReviewArtifact(token, randomBytes(32), f.clock()),
    ).toThrow();
  });
  it.each([
    { network: "PUBLIC" },
    { purpose: "SUBMIT" },
    { schemaVersion: "2.0" },
    { engineVersion: "2.0" },
    { ruleSetVersion: "2.0" },
    { policyId: "other" },
    { policyVersion: "2.0" },
    { eligibleForSigningReview: false },
    { issuedAt: "2999-01-01T00:00:00.000Z" },
    { simulationLedger: 0 },
  ])(
    "rejects authenticated but unsupported artifact context %#",
    async (change) => {
      const f = await setup();
      expect(() =>
        authenticateReviewArtifact(
          authenticatedChange(f.review.artifact!, change),
          secret,
          f.clock(),
        ),
      ).toThrow();
    },
  );
  it("rejects expired artifacts, stale ledgers and unreliable close times without renewing", async () => {
    const f = await setup();
    await expect(
      f.validate(
        f.validateInput,
        secret,
        () => new Date(Date.parse(f.review.expiresAt!) + 1),
      ),
    ).rejects.toMatchObject({ code: "REVIEW_EXPIRED" });
    for (const sequence of [99, 113]) {
      f.reader.getLatestLedger.mockResolvedValue({
        id: "a".repeat(64),
        sequence,
        protocolVersion: 30,
        closeTime: String(Math.floor(f.clock().getTime() / 1000)),
      });
      await expect(f.validate()).rejects.toMatchObject({
        code: "REVIEW_STALE",
      });
    }
    f.reader.getLatestLedger.mockResolvedValue({
      id: "a".repeat(64),
      sequence: 100,
      protocolVersion: 30,
      closeTime: "1",
    });
    await expect(f.validate()).rejects.toMatchObject({ code: "REVIEW_STALE" });
  });
  it("rejects changed intent, policy, source and exact prepared transaction bytes", async () => {
    const f = await setup();
    await expect(
      f.validate({
        ...f.validateInput,
        intent: { ...f.intent, maximumFee: "100001" },
      }),
    ).rejects.toMatchObject({ code: "REVIEW_BINDING_MISMATCH" });
    await expect(
      f.validate({ ...f.validateInput, policy: { maximumLedgerDrift: 1 } }),
    ).rejects.toMatchObject({ code: "REVIEW_BINDING_MISMATCH" });
    await expect(
      f.validate({
        ...f.validateInput,
        artifact: authenticatedChange(f.review.artifact!, {
          sourceAccount: transferForm.recipient,
        }),
      }),
    ).rejects.toMatchObject({ code: "REVIEW_BINDING_MISMATCH" });
    const tx = TransactionBuilder.fromXdr(
        f.review.preparedXdr!,
        Networks.TESTNET,
      ),
      wire = tx.toEnvelope().toXdrObject();
    if (wire.type !== 2) throw new Error("fixture envelope");
    wire.v1.tx.fee += 1;
    await expect(
      f.validate({
        ...f.validateInput,
        xdr: xdr.TransactionEnvelope.fromXdrObject(wire).toXdr("base64"),
      }),
    ).rejects.toMatchObject({ code: "REVIEW_BINDING_MISMATCH" });
  });
  it("never issues an artifact when deterministic evidence is incomplete", async () => {
    const f = await setup(),
      analysis = {
        intelligence: f.input.intelligence,
        security: evaluateSecurity({ ...f.input, latestLedger: null }),
      };
    expect(
      issueReviewArtifact(f.review.reviewId, analysis, secret, f.clock()),
    ).toBeNull();
  });
});
describe("Phase 7 HTTP boundary and read retries (offline)", () => {
  it.each([POST, validatePost])(
    "rejects fabricated approval, wrong content type and oversized streamed bytes",
    async (handler) => {
      const path = "http://localhost/api/transactions/review";
      const invalid = await handler(
        new Request(path, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ eligibleForSigningReview: true, report: {} }),
        }),
      );
      expect(invalid.status).toBe(400);
      expect(await invalid.json()).toMatchObject({
        success: false,
        schemaVersion: "1.0",
        error: { code: "INVALID_REQUEST", retryable: false },
      });
      const wrong = await handler(
        new Request(path, { method: "POST", body: "{}" }),
      );
      expect(wrong.status).toBe(400);
      const big = await handler(
        new Request(path, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ xdr: "A".repeat(120000) }),
        }),
      );
      expect(big.status).toBe(413);
    },
  );
  it("serializes unknown errors safely and logs only the operational allowlist", async () => {
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    const response = await apiHandler("test", () => {
      throw new Error("sensitive-secret-filesystem-stack");
    });
    const body = await response.json();
    expect(response.status).toBe(500);
    expect(body).toMatchObject({
      success: false,
      error: { code: "INTERNAL_ERROR", retryable: false },
    });
    expect(JSON.stringify(body) + JSON.stringify(log.mock.calls)).not.toContain(
      "sensitive-secret",
    );
    expect(body.requestId).toBe(response.headers.get("x-request-id"));
  });
  it("retries transient read transport failure once and never loops or retries deterministic errors", async () => {
    const read = vi
      .fn()
      .mockRejectedValueOnce(new Error("fetch failed"))
      .mockResolvedValue(1);
    expect(await retryRead(read)).toBe(1);
    expect(read).toHaveBeenCalledTimes(2);
    const permanent = vi
      .fn()
      .mockRejectedValue(new Error("HostError: Error(Contract, #10)"));
    await expect(retryRead(permanent)).rejects.toThrow(/HostError/);
    expect(permanent).toHaveBeenCalledOnce();
    const down = vi.fn().mockRejectedValue(new Error("fetch failed"));
    await expect(retryRead(down)).rejects.toThrow();
    expect(down).toHaveBeenCalledTimes(2);
  });
});
