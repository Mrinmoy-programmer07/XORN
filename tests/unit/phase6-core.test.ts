// @vitest-environment node
import { describe, it, expect, vi } from "vitest";
import { phase6Fixture } from "../fixtures/phase6";
import { SOURCE, RECIPIENT, CONTRACT } from "../fixtures/stellar";
import { evaluateSecurity, createReviewContext } from "@/core/security/engine";
import { securityRules } from "@/core/security/registry";
import { securityIntentSchema, immutableIntent } from "@/core/security/intent";
import {
  policyInputSchema,
  resolvePolicy,
  requiredCoverage,
} from "@/core/security/policy";
import { fingerprint, canonicalize } from "@/core/security/canonical";
import { validateReviewBinding } from "@/core/security/integrity";
import { determineVerdict } from "@/core/security/verdict";
import {
  TransactionBuilder,
  Transaction,
  Networks,
} from "@stellar/stellar-sdk/base";
import type { ReviewContext } from "@/core/security/rule";
import type { RuleResult } from "@/core/security";
vi.mock("server-only", () => ({}));
const rule = (n: number) =>
  securityRules.find((r) => r.id === `XORN-${String(n).padStart(3, "0")}`)!;
describe("Phase 6 deterministic security rules (synthetic offline evidence)", () => {
  it("blocks unimplemented extra-signer and sequence-age preconditions", async () => {
    const f = await phase6Fixture();
    const tx = TransactionBuilder.fromXdr(
      f.input.originalXdr,
      Networks.TESTNET,
    );
    expect(tx).toBeInstanceOf(Transaction);
    if (!(tx instanceof Transaction))
      throw new Error("Unexpected fixture envelope");
    const variants = [
      TransactionBuilder.cloneFrom(tx).setMinAccountSequenceAge(1n).build(),
      TransactionBuilder.cloneFrom(tx).setExtraSigners([RECIPIENT]).build(),
    ];
    for (const variant of variants) {
      const c = createReviewContext({
        ...f.input,
        originalXdr: variant.toXdr(),
      });
      expect(rule(14).evaluate(c).outcome).toBe("INCONCLUSIVE");
    }
  });
  it("registers all sixteen independently evaluable versioned rules and grants only narrow signing-review eligibility", async () => {
    const f = await phase6Fixture(),
      r = evaluateSecurity(f.input);
    expect(r.rules).toHaveLength(16);
    expect(new Set(r.rules.map((x) => x.ruleId)).size).toBe(16);
    expect(r.verdict).toBe("NO_FLAGS");
    expect(r.eligibility.eligibleForSigningReview).toBe(true);
    expect(r.findings).toEqual([]);
    expect(r.originalTransactionHash).not.toBe(r.preparedTransactionHash);
    expect(r.verdictLabel).toBe(
      "No risk flags detected within the supported analysis scope.",
    );
    expect(evaluateSecurity(f.input)).toEqual(r);
    expect(validateReviewBinding(r, f.context)).toBe(true);
  });
  it.each([1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16])(
    "rule %i passes a complete matching independent declaration",
    async (n) => {
      const { context } = await phase6Fixture();
      expect(rule(n).evaluate(context).outcome).toBe("PASS");
    },
  );
  it("does not substitute net for gross; detects excessive and smaller amounts exactly", async () => {
    const { context: c } = await phase6Fixture();
    c.report.aggregates[0]!.predictedOutflow = "100";
    c.report.aggregates[0]!.supportedNet = "-10";
    c.intent = { ...c.intent!, expectedAmount: "10", maximumOutflow: "10" };
    expect(rule(1).evaluate(c).outcome).toBe("FAIL");
    c.report.aggregates[0]!.predictedOutflow = "9";
    expect(rule(1).evaluate(c).outcome).toBe("FAIL");
    c.report.aggregates[0]!.predictedOutflow = "9007199254740993";
    c.intent = {
      ...c.intent,
      expectedAmount: "9007199254740992",
      maximumOutflow: "9007199254740992",
    };
    expect(rule(1).evaluate(c).outcome).toBe("FAIL");
  });
  it("detects unexpected and additional effect recipients rather than arguments", async () => {
    const { context: c } = await phase6Fixture();
    c.report.movements.push({ ...c.report.movements[0]!, to: SOURCE });
    expect(rule(2).evaluate(c).outcome).toBe("FAIL");
  });
  it("compares contract identities even with identical symbols", async () => {
    const { context: c } = await phase6Fixture();
    c.report.assets[0]!.contractId = CONTRACT;
    expect(rule(3).evaluate(c).outcome).toBe("FAIL");
    c.report.assets = [];
    expect(rule(3).evaluate(c).outcome).toBe("INCONCLUSIVE");
  });
  it("detects additional and nested authorization scopes and different authorizers", async () => {
    const { context: c } = await phase6Fixture();
    const root = c.report.authorizations[0]!.root!;
    root.children = [{ ...root, id: "child", parentId: root.id, children: [] }];
    expect(rule(4).evaluate(c).outcome).toBe("FAIL");
    root.children = [];
    root.authorizer = RECIPIENT;
    expect(rule(4).evaluate(c).outcome).toBe("FAIL");
  });
  it("detects unexpected observed contracts and recognizes bounded verified requested approvals", async () => {
    const { context: c } = await phase6Fixture();
    const root = c.report.authorizations[0]!.root!;
    root.contractId = CONTRACT;
    expect(rule(5).evaluate(c).outcome).toBe("FAIL");
    root.contractId = c.report.assets[0]!.contractId;
    root.functionName = "approve";
    root.arguments = [
      { type: "scvAddress", supported: true, value: SOURCE },
      { type: "scvAddress", supported: true, value: RECIPIENT },
      { type: "scvI128", supported: true, value: "100" },
      { type: "scvU32", supported: true, value: "1000" },
    ];
    expect(rule(6).evaluate(c)).toMatchObject({ outcome: "FAIL" });
    root.contractId = CONTRACT;
    expect(rule(6).evaluate(c).outcome).toBe("INCONCLUSIVE");
  });
  it("treats direct transfer approval checks as narrowly not applicable, never an allowance audit", async () => {
    const { context: c } = await phase6Fixture();
    expect(rule(6).evaluate(c).outcome).toBe("NOT_APPLICABLE");
  });
  it("checks prepared total fee once and enforces additional policy caps", async () => {
    const { context: c } = await phase6Fixture();
    c.intent = { ...c.intent!, maximumFee: "1" };
    expect(rule(7).evaluate(c).outcome).toBe("FAIL");
    c.intent.maximumFee = "100000";
    c.policy.maximumFee = "1";
    expect(rule(7).evaluate(c).outcome).toBe("FAIL");
  });
  it("rejects wallet Mainnet assertions and unverified RPC identity", async () => {
    const { context: c } = await phase6Fixture();
    c.wallet = {
      account: SOURCE,
      passphrase: "Public Global Stellar Network ; September 2015",
    };
    expect(rule(8).evaluate(c).outcome).toBe("FAIL");
    delete c.wallet;
    c.rpcVerified = false;
    expect(rule(8).evaluate(c).outcome).toBe("INCONCLUSIVE");
  });
  it.each([
    "FAILED",
    "RESTORE_REQUIRED",
    "UNAVAILABLE",
    "UNSUPPORTED",
  ] as const)(
    "blocks %s simulation without losing classification",
    async (status) => {
      const { context: c } = await phase6Fixture();
      c.simulation.status = status;
      expect(rule(9).evaluate(c).outcome).toBe("FAIL");
    },
  );
  it("missing movements, partial identity and missing requested auth never pass", async () => {
    const { context: c } = await phase6Fixture();
    c.report.movements = [];
    expect(rule(1).evaluate(c).outcome).toBe("INCONCLUSIVE");
    expect(rule(10).evaluate(c).outcome).toBe("INCONCLUSIVE");
    c.simulation.evidence.authorizations = null;
    expect(rule(10).evaluate(c).outcome).toBe("INCONCLUSIVE");
  });
  it("checks time and ledger staleness, future observations and absent ledger evidence", async () => {
    const { context: c } = await phase6Fixture();
    c.now += 60001;
    expect(rule(11).evaluate(c).outcome).toBe("FAIL");
    c.now -= 60001;
    c.latestLedger = c.simulation.ledger! + 13;
    expect(rule(11).evaluate(c).outcome).toBe("FAIL");
    c.latestLedger = null;
    expect(rule(11).evaluate(c).outcome).toBe("INCONCLUSIVE");
  });
  it("rejects original/prepared tampering and modified intelligence in integrity validation", async () => {
    const f = await phase6Fixture();
    f.input.intelligence.simulation.prepared!.hash = "a".repeat(64);
    const c = createReviewContext(f.input);
    expect(c.integrity).toBe(false);
    expect(rule(12).evaluate(c).outcome).toBe("FAIL");
    const fresh = await phase6Fixture();
    fresh.report.movements[0]!.amount = "1";
    expect(createReviewContext(fresh.input).integrity).toBe(false);
  });
  it("detects an unexpected source and explicitly unsupported scope", async () => {
    const { context: c } = await phase6Fixture();
    c.intent = { ...c.intent!, sourceAccount: RECIPIENT };
    expect(rule(13).evaluate(c).outcome).toBe("FAIL");
    c.supported = false;
    expect(rule(14).evaluate(c).outcome).toBe("INCONCLUSIVE");
  });
  it("checks expired intent/transaction, not-yet-valid time, and exclusive upper ledger bound", async () => {
    const { context: c } = await phase6Fixture();
    c.intent = { ...c.intent!, expiresAt: new Date(c.now - 1).toISOString() };
    expect(rule(15).evaluate(c).outcome).toBe("FAIL");
    c.intent = null;
    c.decoded.ledgerBounds = { minLedger: 0, maxLedger: c.latestLedger! };
    expect(rule(15).evaluate(c).outcome).toBe("FAIL");
    c.decoded.ledgerBounds = null;
    c.decoded.timeBounds = {
      minTime: "0",
      maxTime: String(Math.floor(c.now / 1000)),
    };
    expect(rule(15).evaluate(c).outcome).toBe("FAIL");
  });
  it("observational analysis cannot verify intent or become eligible", async () => {
    const f = await phase6Fixture();
    delete f.input.intent;
    const r = evaluateSecurity(f.input);
    expect(r.verdict).toBe("INCONCLUSIVE");
    expect(r.eligibility.eligibleForSigningReview).toBe(false);
    expect(r.intentFingerprint).toBeNull();
    expect(rule(16).evaluate({ ...f.context, intent: null }).outcome).toBe(
      "INCONCLUSIVE",
    );
  });
  it("keeps confirmed high severity failures visible ahead of incomplete evidence and failed simulation", async () => {
    const f = await phase6Fixture();
    const results = evaluateSecurity(f.input).rules;
    const bad = (id: string, outcome: RuleResult["outcome"]) =>
      results.map((r) => (r.ruleId === id ? { ...r, outcome } : r));
    expect(determineVerdict(bad("XORN-001", "FAIL"))).toBe("HIGH_RISK");
    expect(determineVerdict(bad("XORN-009", "FAIL"))).toBe("SIMULATION_FAILED");
    expect(determineVerdict(bad("XORN-010", "INCONCLUSIVE"))).toBe(
      "INCONCLUSIVE",
    );
    expect(determineVerdict(bad("XORN-011", "FAIL"))).toBe("WARNING");
  });
  it("canonicalizes set order and object keys, preserves semantic values and freezes independent copies", async () => {
    const { intent } = await phase6Fixture();
    const copy = immutableIntent(intent);
    expect(Object.isFrozen(copy)).toBe(true);
    expect(Object.isFrozen(copy.expectedRecipients)).toBe(true);
    expect(canonicalize({ b: 1, a: 2 })).toBe('{"a":2,"b":1}');
    expect(
      fingerprint({ ...intent, expectedRecipients: [SOURCE, RECIPIENT] }),
    ).toBe(fingerprint({ ...intent, expectedRecipients: [RECIPIENT, SOURCE] }));
    expect(fingerprint({ ...intent, maximumFee: "1" })).not.toBe(
      fingerprint(intent),
    );
  });
  it("rejects contradictory, excessive, imprecise and unsupported intent and weakening policies", async () => {
    const { intent } = await phase6Fixture();
    for (const patch of [
      { network: "PUBLIC" },
      { expectedAmount: "1.1" },
      { maximumOutflow: "0" },
      { maximumFee: "4294967296" },
      { sourceAccount: "Gbad" },
      { permittedAuthorizationActions: ["approve"] },
      { expiresAt: intent.createdAt },
    ])
      expect(
        securityIntentSchema.safeParse({ ...intent, ...patch }).success,
      ).toBe(false);
    for (const p of [
      { enabledRuleIds: [] },
      { maximumAgeMs: 60001 },
      { maximumLedgerDrift: 13 },
      { requiredCoverage: [...requiredCoverage].slice(1) },
      { onIncompleteEvidence: "PASS" },
    ])
      expect(policyInputSchema.safeParse(p).success).toBe(false);
    expect(resolvePolicy({ maximumAgeMs: 1000 }).maximumAgeMs).toBe(1000);
  });
  it("invalidates report bindings on intent, policy, transaction, prepared identity or elapsed time", async () => {
    const f = await phase6Fixture(),
      r = evaluateSecurity(f.input),
      c = f.context;
    const variants: ReviewContext[] = [
      { ...c, intent: { ...f.intent, maximumFee: "99999" } },
      { ...c, policy: resolvePolicy({ maximumAgeMs: 1000 }) },
      { ...c, decoded: { ...c.decoded, hash: "a".repeat(64) } },
      { ...c, now: c.now + 60001 },
      {
        ...c,
        simulation: {
          ...c.simulation,
          prepared: { ...c.simulation.prepared!, hash: "a".repeat(64) },
        },
      },
    ];
    for (const changed of variants)
      expect(validateReviewBinding(r, changed)).toBe(false);
    expect(validateReviewBinding({ ...r, verdict: "HIGH_RISK" }, c)).toBe(
      false,
    );
  });
});
