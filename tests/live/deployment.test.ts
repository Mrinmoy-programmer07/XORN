import { expect, it, vi } from "vitest";
import { Networks, TransactionBuilder, xdr } from "@stellar/stellar-sdk/base";
import { captureIntent } from "@/core/transactions/intent";
import { transferInputSchema } from "@/core/transactions/input";
import { securityIntentSchema } from "@/core/security/intent";
import { reviewResultSchema } from "@/core/transactions/review-types";
import { playgroundResultSchema } from "@/core/playground/transport";
import { scenarios } from "@/core/playground/registry";
vi.mock("server-only", () => ({}));

const base = process.env.XORN_TEST_BASE_URL;
const target = base ? new URL(base) : null;
const publicHost =
  target?.protocol === "https:" &&
  !["localhost", "[::1]"].includes(target.hostname) &&
  !target.hostname.endsWith(".localhost") &&
  !/^127\./.test(target.hostname);
async function post(path: string, body: unknown) {
  return fetch(`${base}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    redirect: "manual",
    signal: AbortSignal.timeout(60000),
  });
}

it.skipIf(!publicHost || process.env.XORN_PLAYGROUND_LIVE !== "1")(
  "runs every real scenario through the deployed HTTPS Playground API",
  async () => {
    for (const scenario of scenarios) {
      const response = await post("/api/playground/run", {
        scenarioId: scenario.id,
      });
      expect(response.status).toBe(200);
      const result = playgroundResultSchema.parse((await response.json()).data);
      expect(result.provenance.mode).toBe("LIVE_TESTNET");
      expect(result.provenance.rpcVerified).toBe(true);
      expect(result.execution.enabled).toBe(false);
      expect(result.execution.artifact).toBeNull();
      expect(result.decoded.signatures.present).toBe(false);
      expect(result.comparison.match).toBe(true);
      process.stdout.write(
        JSON.stringify({
          event: "public_deployment_playground",
          origin: base,
          scenario: scenario.id,
          expected: scenario.expected,
          comparison: result.comparison,
          provenance: result.provenance,
          verdict: result.analysis.security.verdict,
          simulation: result.analysis.intelligence.simulation.status,
          signed: false,
          submitted: false,
        }) + "\n",
      );
    }
  },
  240000,
);

it.skipIf(
  !publicHost ||
    !process.env.STELLAR_TEST_ACCOUNT ||
    !process.env.STELLAR_TEST_RECIPIENT,
)(
  "validates a real deployed review and rejects altered bindings without signing",
  async () => {
    const input = transferInputSchema.parse({
      network: "TESTNET",
      sourceAccount: process.env.STELLAR_TEST_ACCOUNT,
      recipient: process.env.STELLAR_TEST_RECIPIENT,
      assetId: "testnet-xlm-sac",
      amount: "0.0000002",
      maximumFee: "100000",
    });
    const intent = securityIntentSchema.parse(captureIntent(input));
    const response = await post("/api/transactions/review", {
      mode: "BUILD_AND_REVIEW",
      input,
      intent,
      wallet: { account: input.sourceAccount, passphrase: Networks.TESTNET },
    });
    expect(response.status).toBe(200);
    const review = reviewResultSchema.parse((await response.json()).data);
    expect(review.analysis.security.verdict).toBe("NO_FLAGS");
    expect(review.eligibility.eligibleForSigningReview).toBe(true);
    expect(typeof review.artifact).toBe("string");
    const validation = {
      network: "TESTNET",
      artifact: review.artifact,
      xdr: review.preparedXdr,
      intent,
    };
    const valid = await post("/api/transactions/review/validate", validation);
    expect(valid.status).toBe(200);
    expect((await valid.json()).data.valid).toBe(true);
    const presign = await post("/api/transactions/prepare-signing", validation);
    expect(presign.status).toBe(200);
    const gate = (await presign.json()).data;
    expect(gate.signer).toBe(input.sourceAccount);
    const [payload, tag] = review.artifact!.split(".") as [string, string];
    const wire = TransactionBuilder.fromXdr(
      review.preparedXdr!,
      Networks.TESTNET,
    )
      .toEnvelope()
      .toXdrObject();
    if (wire.type !== 2) throw new Error("Expected v1 unsigned envelope");
    wire.v1.tx.fee += 1;
    for (const [changed, status, code] of [
      [
        {
          ...validation,
          artifact: `${payload}.${tag[0] === "A" ? "B" : "A"}${tag.slice(1)}`,
        },
        400,
        "INVALID_REVIEW_ARTIFACT",
      ],
      [
        {
          ...validation,
          xdr: xdr.TransactionEnvelope.fromXdrObject(wire).toXdr("base64"),
        },
        409,
        "REVIEW_BINDING_MISMATCH",
      ],
      [
        { ...validation, intent: { ...intent, maximumFee: "100001" } },
        409,
        "REVIEW_BINDING_MISMATCH",
      ],
    ]) {
      const rejected = await post("/api/transactions/review/validate", changed);
      expect(rejected.status).toBe(status);
      expect((await rejected.json()).error.code).toBe(code);
    }
    process.stdout.write(
      JSON.stringify({
        event: "public_deployment_unsigned_review",
        origin: base,
        verdict: review.analysis.security.verdict,
        originalHash: review.analysis.security.originalTransactionHash,
        preparedHash: review.analysis.security.preparedTransactionHash,
        simulationLedger: review.analysis.security.simulationLedger,
        expiresAt: review.expiresAt,
        genuineValidation: true,
        sourcePresignCheck: true,
        modifiedTagRejected: true,
        modifiedBodyRejected: true,
        modifiedIntentRejected: true,
        walletOpened: false,
        signed: false,
        submitted: false,
      }) + "\n",
    );
  },
  180000,
);
