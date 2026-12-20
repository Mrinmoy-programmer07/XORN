import { securityReportSchema } from "@/core/security";
import { canonicalize, fingerprint } from "@/core/security/canonical";
import { resolvePolicy } from "@/core/security/policy";

/** A content commitment only. Never an authentic review, signature or execution permission. */
export function fingerprintRegistryReport(input: unknown) {
  const parsed = securityReportSchema.parse(input);
  const { id, eligibility, walletContext, policy, ...report } = parsed;
  void id;
  void eligibility;
  void walletContext;
  const policyInput = Object.fromEntries(
    Object.entries(policy).filter(
      ([key]) => !["id", "version", "network"].includes(key),
    ),
  );
  const content = {
    format: "XORN_REGISTRY_REPORT_V1",
    network: "TESTNET",
    reportSchema: parsed.schemaVersion,
    engineVersion: parsed.engineVersion,
    reviewedTransaction: {
      original: parsed.originalTransactionHash,
      simulated: parsed.simulatedTransactionHash,
      prepared: parsed.preparedTransactionHash,
    },
    report: { ...report, policy: resolvePolicy(policyInput) },
  };
  const hex = fingerprint(content);
  return {
    format: content.format,
    network: content.network,
    hex,
    bytes: Uint8Array.from(Buffer.from(hex, "hex")),
    canonical: canonicalize(content),
  };
}
