import "server-only";
import { getStellarConfig } from "@/config/stellar";
import { createStellarClient } from "@/core/stellar/client";
import { decodeTransaction } from "@/core/stellar/decoder";
import { simulateUnsigned } from "@/core/simulation/simulator";
import { analyzeSecurity } from "@/core/security/service";
import { securityRules } from "@/core/security/registry";
import { ApiError } from "@/core/api/errors";
import {
  decodeRequestSchema,
  simulateRequestSchema,
  analyzeRequestSchema,
  publicSecurityReportSchema,
  analyzeResponseSchema,
  analysisBoundary,
  MAX_REQUEST_BYTES,
  MAX_RESPONSE_BYTES,
} from "@xorn/sdk";
import { readLimitedJson } from "@/server/stellar-http";
export function developerCapabilities() {
  const config = getStellarConfig();
  return {
    apiVersion: "1",
    network: "TESTNET",
    engineVersion: "1.0.0",
    ruleSetVersion: "1.0",
    boundary: analysisBoundary,
    envelopes: ["envelopeTypeTx"],
    decodingOperations: [
      "payment",
      "createAccount",
      "changeTrust",
      "setOptions",
      "accountMerge",
      "invokeHostFunction",
      "extendFootprintTtl",
      "restoreFootprint",
    ],
    simulationOperations: [
      "invokeHostFunction: verified native XLM SAC transfer",
    ],
    assets: ["Testnet native XLM SAC, 7 decimals"],
    categories: [...new Set(securityRules.map((r) => r.category))],
    rules: securityRules.map((r) => ({
      id: r.id,
      version: r.version,
      name: r.name,
      category: r.category,
      requiredEvidence: [...r.requiredEvidence],
    })),
    limits: {
      requestBytes: MAX_REQUEST_BYTES,
      responseBytes: MAX_RESPONSE_BYTES,
      xdrBytes: config.maxXdrBytes,
      concurrent: 2,
      startsPerMinute: 20,
    },
    limitations: [
      "Stellar Testnet only. Structural decoding is not simulation or security analysis.",
      "Analysis-only: no wallet ownership proof, review artifact, signing, submission or execution authorization.",
      "Only one unsigned direct native XLM SAC transfer has full supported analysis. Other behavior remains unsupported/inconclusive.",
      "NO_FLAGS is not a safety or future execution guarantee. Recording mode requests are not authorization grants.",
      "Rate/concurrency limits are process-local global controls, not distributed or per-IP protection.",
    ],
  };
}
export async function developerHealth() {
  const health = await createStellarClient(getStellarConfig()).health();
  return {
    apiVersion: "1",
    network: "TESTNET",
    available: true,
    readiness: {
      rpcVerified: health.networkVerified,
      latestLedger: health.latestLedger?.sequence ?? null,
      status: health.networkVerified && !health.error ? "READY" : "UNAVAILABLE",
    },
    timestamp: new Date().toISOString(),
    boundary: analysisBoundary,
    limitations: [
      "API availability and current read-only RPC readiness only. No execution approval or future availability guarantee.",
    ],
  };
}
export async function developerAnalyze(
  request: Request,
  kind: "decode" | "simulate" | "analyze",
) {
  const body = await readLimitedJson(request, MAX_REQUEST_BYTES);
  const schema =
    kind === "decode"
      ? decodeRequestSchema
      : kind === "simulate"
        ? simulateRequestSchema
        : analyzeRequestSchema;
  const input = schema.parse(body),
    config = getStellarConfig();
  const decoded = decodeTransaction(input.xdr, "TESTNET", config.maxXdrBytes);
  if (kind === "decode")
    return { boundary: analysisBoundary, transaction: decoded };
  if (decoded.signatures.present)
    throw new ApiError(
      "INVALID_REQUEST",
      "Public simulation and analysis require unsigned transaction XDR.",
    );
  if (kind === "simulate")
    return {
      boundary: analysisBoundary,
      simulation: await simulateUnsigned(input.xdr, "TESTNET", config),
    };
  const full = analyzeRequestSchema.parse(input);
  const analysis = await analyzeSecurity(full, config);
  const { id, eligibility, walletContext, ...advisory } = analysis.security;
  void eligibility;
  void walletContext;
  const report = publicSecurityReportSchema.parse({
    ...advisory,
    engineReportFingerprint: id,
    boundary: analysisBoundary,
  });
  return analyzeResponseSchema.parse({
    boundary: analysisBoundary,
    report,
    simulation: analysis.intelligence.simulation,
    intelligence: analysis.intelligence.report,
  });
}
