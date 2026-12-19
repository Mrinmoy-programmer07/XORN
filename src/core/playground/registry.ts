import { z } from "zod";
import {
  publicAccountSchema,
  nativeContractId,
} from "@/core/transactions/input";

export const scenarioIdSchema = z.enum([
  "legitimate-payment",
  "excessive-transfer",
  "unexpected-recipient",
  "unexpected-authorization",
  "failed-transaction",
  "review-tampering",
]);
export type ScenarioId = z.infer<typeof scenarioIdSchema>;
export const runRequestSchema = z.strictObject({
  scenarioId: scenarioIdSchema,
  evidenceMode: z.literal("LIVE_TESTNET").default("LIVE_TESTNET"),
});
export const evidenceModeSchema = z.enum([
  "LIVE_TESTNET",
  "RECORDED_TESTNET",
  "TEST_FIXTURE",
]);
export const scenarios = [
  {
    id: "legitimate-payment",
    title: "Legitimate payment",
    category: "Intent match",
    description: "Declare 10 XLM to recipient A; construct the same transfer.",
    expected: "NO_FLAGS",
    ruleIds: [],
  },
  {
    id: "excessive-transfer",
    title: "Excessive transfer",
    category: "Asset outflow",
    description:
      "Declare a 10 XLM maximum; construct 100 XLM. The difference is 90 XLM.",
    expected: "HIGH_RISK",
    ruleIds: ["XORN-001"],
  },
  {
    id: "unexpected-recipient",
    title: "Unexpected recipient",
    category: "Recipient integrity",
    description:
      "Declare recipient A; construct 10 XLM to controlled recipient B.",
    expected: "HIGH_RISK",
    ruleIds: ["XORN-002"],
  },
  {
    id: "unexpected-authorization",
    title: "Unexpected authorization",
    category: "Authorization scope",
    description:
      "Permit no authorization actions; observe the real requested transfer scope. Requested does not mean granted.",
    expected: "HIGH_RISK",
    ruleIds: ["XORN-004"],
  },
  {
    id: "failed-transaction",
    title: "Failed transaction",
    category: "Execution failure",
    description:
      "Attempt one XLM above the source’s freshly observed total balance. Report the RPC result without guessing the error’s cause.",
    expected: "SIMULATION_FAILED",
    ruleIds: [],
  },
  {
    id: "review-tampering",
    title: "Review tampering",
    category: "Review integrity",
    description:
      "Review 10 XLM, then compare a separately constructed 100 XLM payload against the original report. No authenticated execution artifact is issued.",
    expected: "BINDING_REJECTED",
    ruleIds: [],
  },
] as const;

export const demoConfigSchema = z
  .strictObject({
    source: publicAccountSchema,
    recipient: publicAccountSchema,
    alternate: publicAccountSchema.optional(),
    token: z
      .string()
      .refine(
        (v) => v === nativeContractId(),
        "Only the Testnet native SAC is supported.",
      ),
  })
  .superRefine((v, c) => {
    if (
      v.source === v.recipient ||
      (v.alternate && [v.source, v.recipient].includes(v.alternate))
    )
      c.addIssue({
        code: "custom",
        message: "Demo accounts must be distinct.",
      });
  });
export type DemoConfig = z.infer<typeof demoConfigSchema>;
export const executionDisabled = Object.freeze({
  enabled: false as const,
  eligibleForSigningReview: false as const,
  artifact: null,
  reason:
    "Public Playground is simulation-only. No execution authorization is issued.",
});
export function scenarioAvailability(config: DemoConfig | null) {
  return scenarios.map((s) => ({
    ...s,
    available:
      !!config && (s.id !== "unexpected-recipient" || !!config.alternate),
    unavailableReason: !config
      ? "Operator demo configuration is missing or invalid."
      : s.id === "unexpected-recipient" && !config.alternate
        ? "A distinct controlled alternate recipient is required."
        : null,
  }));
}

/** Network-observed prerequisites, distinct from catalog configuration availability. */
export function scenarioReadiness(
  config: DemoConfig | null,
  accounts: readonly { address: string; exists: boolean }[],
  assetVerified: boolean,
) {
  const exists = (address: string | undefined) =>
    !!address &&
    accounts.some((account) => account.address === address && account.exists);
  return scenarioAvailability(config).map((scenario) => {
    const accountsReady =
      !!config &&
      exists(config.source) &&
      exists(config.recipient) &&
      (scenario.id !== "unexpected-recipient" || exists(config.alternate));
    const available = scenario.available && accountsReady && assetVerified;
    return {
      ...scenario,
      available,
      unavailableReason:
        scenario.unavailableReason ??
        (!assetVerified
          ? "The native Testnet asset has not been verified."
          : !accountsReady
            ? "A required demonstration account is absent from Testnet."
            : null),
    };
  });
}
