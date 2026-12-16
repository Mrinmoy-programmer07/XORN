import { describe, expect, it } from "vitest";
import { baseUnitAmountSchema } from "@/core/shared";
import {
  assetIdentitySchema,
  transactionIntentSchema,
} from "@/core/transaction";

// Opaque local fixtures, not Stellar addresses or simulation evidence.
const declaredIntent = {
  action: "PAYMENT",
  network: "TESTNET",
  sourceAccount: "declared-source",
  expectedAsset: { kind: "NATIVE" },
  maximumOutflow: "9007199254740993",
  expectedRecipients: ["declared-recipient"],
};

describe("foundation runtime contracts", () => {
  it("preserves quantities beyond JavaScript's safe integer range through JSON", () => {
    const intent = transactionIntentSchema.parse(declaredIntent);
    expect(JSON.parse(JSON.stringify(intent)).maximumOutflow).toBe(
      "9007199254740993",
    );
    expect(BigInt(intent.maximumOutflow) + 1n).toBe(9007199254740994n);
    expect(baseUnitAmountSchema.parse("0")).toBe("0");
  });
  it.each([
    1,
    -1,
    "-1",
    "1.2",
    "1e6",
    "01",
    "+1",
    " 1",
    "",
    "9".repeat(129),
    "1\n",
    "1\r\n",
    "1\t",
    "١",
    "１２",
  ])("rejects noncanonical or unbounded amount %s", (value) => {
    expect(baseUnitAmountSchema.safeParse(value).success).toBe(false);
  });
  it("requires independent intent fields and rejects unsupported networks", () => {
    expect(transactionIntentSchema.safeParse({}).success).toBe(false);
    expect(
      transactionIntentSchema.safeParse({
        ...declaredIntent,
        network: "MAINNET",
      }).success,
    ).toBe(false);
  });
  it("requires issuer identity for classic assets and contract identity for contract assets", () => {
    expect(
      transactionIntentSchema.safeParse({
        ...declaredIntent,
        expectedAsset: { kind: "CLASSIC", code: "USD" },
      }).success,
    ).toBe(false);
    expect(
      transactionIntentSchema.safeParse({
        ...declaredIntent,
        expectedAsset: { kind: "CONTRACT" },
      }).success,
    ).toBe(false);
  });
  it("rejects unexpected sensitive fields and bounds recipient input", () => {
    expect(
      transactionIntentSchema.safeParse({
        ...declaredIntent,
        privateKey: "never-accept",
      }).success,
    ).toBe(false);
    expect(
      transactionIntentSchema.safeParse({
        ...declaredIntent,
        expectedRecipients: Array(101).fill("recipient"),
      }).success,
    ).toBe(false);
  });
  it("preserves permitted contracts, actions and an exact optional maximum fee", () => {
    const intent = transactionIntentSchema.parse({
      ...declaredIntent,
      action: "CONTRACT_INVOCATION",
      expectedAsset: { kind: "CONTRACT", contractId: "opaque-contract" },
      permittedContracts: ["opaque-contract"],
      permittedAuthorizationActions: ["transfer"],
      maximumFee: "9007199254740993",
    });
    expect(JSON.parse(JSON.stringify(intent))).toMatchObject({
      maximumFee: "9007199254740993",
      permittedContracts: ["opaque-contract"],
      permittedAuthorizationActions: ["transfer"],
    });
    expect(
      transactionIntentSchema.safeParse({ ...declaredIntent, maximumFee: 1.5 })
        .success,
    ).toBe(false);
    expect(baseUnitAmountSchema.safeParse("9".repeat(128)).success).toBe(true);
  });
  it("keeps asset variants distinct and rejects fields from a different identity", () => {
    expect(
      assetIdentitySchema.parse({
        kind: "CLASSIC",
        code: "USD",
        issuer: "opaque-issuer",
      }),
    ).toEqual({ kind: "CLASSIC", code: "USD", issuer: "opaque-issuer" });
    expect(
      assetIdentitySchema.safeParse({ kind: "NATIVE", issuer: "opaque-issuer" })
        .success,
    ).toBe(false);
    expect(
      assetIdentitySchema.safeParse({
        kind: "CONTRACT",
        contractId: "opaque-contract",
        privateKey: "never-accept",
      }).success,
    ).toBe(false);
  });
});
