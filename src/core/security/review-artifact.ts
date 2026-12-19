import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { securityResponseSchema, type SecurityResponse } from "@/core/security";
import { fingerprint } from "./canonical";
import { publicAccountSchema } from "@/core/transactions/input";
import { resolvePolicy } from "./policy";
import { ApiError } from "@/core/api/errors";
const hash = z.string().regex(/^[a-f0-9]{64}$/);
export const reviewArtifactPayloadSchema = z.strictObject({
  schemaVersion: z.literal("1.0"),
  reviewId: z.uuid(),
  purpose: z.literal("XORN_TESTNET_SIGNING_REVIEW"),
  network: z.literal("TESTNET"),
  sourceAccount: publicAccountSchema,
  originalHash: hash,
  preparedHash: hash,
  intentFingerprint: hash,
  policyFingerprint: hash,
  policyId: z.literal("xorn-direct-native-transfer"),
  policyVersion: z.literal("1.0"),
  reportFingerprint: hash,
  engineVersion: z.literal("1.0.0"),
  ruleSetVersion: z.literal("1.0"),
  simulationLedger: z.number().int().positive().max(4294967295),
  simulationTimestamp: z.iso.datetime(),
  issuedAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
  eligibleForSigningReview: z.literal(true),
});
export type ReviewArtifactPayload = z.infer<typeof reviewArtifactPayloadSchema>;
const invalid = () =>
  new ApiError(
    "INVALID_REVIEW_ARTIFACT",
    "The review artifact is invalid. Request a new review.",
  );
/** Internal server primitive: called only by trusted orchestration, never with a browser report. */
export function issueReviewArtifact(
  reviewId: string,
  analysis: SecurityResponse,
  secret: Buffer | null,
  now = new Date(),
): string | null {
  const s = analysis.security;
  if (!securityResponseSchema.safeParse(analysis).success) return null;
  if (
    !secret ||
    secret.length !== 32 ||
    s.verdict !== "NO_FLAGS" ||
    !s.eligibility.eligibleForSigningReview ||
    !s.intent ||
    !s.preparedTransactionHash ||
    !s.intentFingerprint ||
    !s.simulationLedger ||
    !s.expiresAt ||
    Date.parse(s.expiresAt) <= now.getTime() ||
    !s.rpcVerified ||
    s.simulationStatus !== "SUCCESS"
  )
    return null;
  const policy = resolvePolicy(
    s.policy
      ? Object.fromEntries(
          Object.entries(s.policy).filter(
            ([k]) => !["id", "version", "network"].includes(k),
          ),
        )
      : {},
  );
  const { id, ...content } = s;
  if (
    id !== fingerprint(content) ||
    s.intentFingerprint !== fingerprint(s.intent) ||
    s.policyFingerprint !== fingerprint(policy) ||
    s.simulationFingerprint !== fingerprint(analysis.intelligence.simulation) ||
    s.preparedTransactionHash !==
      analysis.intelligence.simulation.prepared?.hash ||
    s.rules.some(
      (r) =>
        r.outcome !== "PASS" &&
        !(r.ruleId === "XORN-006" && r.outcome === "NOT_APPLICABLE"),
    ) ||
    now.getTime() - Date.parse(s.simulationTimestamp) >= policy.maximumAgeMs
  )
    return null;
  const payload = reviewArtifactPayloadSchema.parse({
    schemaVersion: "1.0",
    reviewId,
    purpose: "XORN_TESTNET_SIGNING_REVIEW",
    network: "TESTNET",
    sourceAccount: s.reviewedSourceAccount,
    originalHash: s.originalTransactionHash,
    preparedHash: s.preparedTransactionHash,
    intentFingerprint: s.intentFingerprint,
    policyFingerprint: s.policyFingerprint,
    policyId: policy.id,
    policyVersion: policy.version,
    reportFingerprint: fingerprint(s),
    engineVersion: s.engineVersion,
    ruleSetVersion: s.ruleSetVersion,
    simulationLedger: s.simulationLedger,
    simulationTimestamp: s.simulationTimestamp,
    issuedAt: now.toISOString(),
    expiresAt: s.expiresAt,
    eligibleForSigningReview: true,
  });
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  return `${encoded}.${createHmac("sha256", secret).update(encoded, "ascii").digest("base64url")}`;
}
export function authenticateReviewArtifact(
  token: unknown,
  secret: Buffer | null,
  now = new Date(),
): ReviewArtifactPayload {
  if (!secret || secret.length !== 32)
    throw new ApiError(
      "REVIEW_AUTH_UNAVAILABLE",
      "Authenticated review validation is unavailable.",
      503,
      true,
    );
  if (
    typeof token !== "string" ||
    token.length > 8192 ||
    !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/.test(token)
  )
    throw invalid();
  const [encoded, tag] = token.split(".") as [string, string];
  const received = Buffer.from(tag, "base64url"),
    expected = createHmac("sha256", secret).update(encoded, "ascii").digest();
  if (
    received.length !== expected.length ||
    received.toString("base64url") !== tag ||
    !timingSafeEqual(received, expected)
  )
    throw invalid();
  let payload: ReviewArtifactPayload;
  try {
    const bytes = Buffer.from(encoded, "base64url");
    if (bytes.toString("base64url") !== encoded) throw invalid();
    payload = reviewArtifactPayloadSchema.parse(
      JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)),
    );
  } catch {
    throw invalid();
  }
  const issued = Date.parse(payload.issuedAt),
    simulation = Date.parse(payload.simulationTimestamp),
    end = Date.parse(payload.expiresAt);
  if (
    issued > now.getTime() ||
    simulation > issued + 2000 ||
    end <= issued ||
    end > simulation + 60000 ||
    now.getTime() < simulation - 2000
  )
    throw invalid();
  if (end <= now.getTime())
    throw new ApiError(
      "REVIEW_EXPIRED",
      "The review expired. Request a new review.",
      410,
    );
  return payload;
}
