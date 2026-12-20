import { z } from "zod";
import { classifyAddress } from "@/core/stellar/address";
export const registryAddressSchema = z
  .string()
  .length(56)
  .refine((v) => classifyAddress(v) === "CONTRACT");
export const registryAuthorSchema = z
  .string()
  .length(56)
  .refine((v) => ["ACCOUNT", "CONTRACT"].includes(classifyAddress(v)));
export const registryFingerprintSchema = z.string().regex(/^[a-f0-9]{64}$/);
export const registryVerifyInput = z.strictObject({
  author: registryAuthorSchema,
  fingerprint: registryFingerprintSchema,
});
export const registryLimitations = [
  "User-authored registration only; not proof XORN generated the report, endorsed its verdict or executed its transaction.",
  "Registration never grants signing or submission eligibility. Public author/fingerprint pairs permit correlation.",
  "Persistent records can archive and Testnet can reset. A missing ledger entry cannot distinguish absence from archival; no restoration is performed.",
];
export const registryInfoSchema = z
  .object({
    name: z.literal("XORN Security Attestation Registry"),
    network: z.literal("TESTNET"),
    contractId: registryAddressSchema.nullable(),
    availability: z.enum(["NOT_CONFIGURED", "AVAILABLE", "UNAVAILABLE"]),
    version: z.literal(1).nullable(),
    wasmHash: registryFingerprintSchema.nullable(),
    ledger: z.number().int().positive().nullable(),
    verifiedAt: z.iso.datetime(),
    explorerUrl: z.url().nullable(),
    limitations: z.array(z.string()),
  })
  .superRefine((v, c) => {
    const verified =
      v.contractId !== null &&
      v.version === 1 &&
      v.wasmHash !== null &&
      v.ledger !== null &&
      v.explorerUrl ===
        `https://stellar.expert/explorer/testnet/contract/${v.contractId}`;
    if (
      (v.availability === "AVAILABLE" && !verified) ||
      (v.availability !== "AVAILABLE" &&
        (v.version !== null ||
          v.wasmHash !== null ||
          v.ledger !== null ||
          v.explorerUrl !== null))
    )
      c.addIssue({
        code: "custom",
        message: "Registry availability lacks matching identity evidence.",
      });
  });
export const registryRecordSchema = z.strictObject({
  author: registryAuthorSchema,
  fingerprint: registryFingerprintSchema,
  ledger: z.number().int().positive().max(4294967295),
  timestamp: z
    .string()
    .regex(/^(0|[1-9][0-9]*)$/)
    .max(20)
    .refine(
      (v) =>
        /^(0|[1-9][0-9]*)$/.test(v) &&
        v.length <= 20 &&
        BigInt(v) <= (1n << 64n) - 1n,
    ),
  schemaVersion: z.literal(1),
});
export const registryVerifyResult = z
  .object({
    registry: registryInfoSchema,
    status: z.enum([
      "REGISTERED",
      "ABSENT_OR_ARCHIVED",
      "UNAVAILABLE",
      "NOT_CONFIGURED",
    ]),
    exists: z.literal(true).nullable(),
    record: registryRecordSchema.nullable(),
  })
  .superRefine((v, c) => {
    if (
      (v.status === "REGISTERED") !==
        (v.exists === true && v.record !== null) ||
      (v.status === "REGISTERED" && v.registry.availability !== "AVAILABLE") ||
      (v.status === "ABSENT_OR_ARCHIVED" &&
        v.registry.availability !== "AVAILABLE") ||
      (v.status === "NOT_CONFIGURED" &&
        v.registry.availability !== "NOT_CONFIGURED") ||
      (v.status !== "REGISTERED" && (v.exists !== null || v.record !== null))
    )
      c.addIssue({
        code: "custom",
        message: "Registry evidence is inconsistent.",
      });
  });
