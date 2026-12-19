// @vitest-environment node
import { beforeAll, describe, it, expect, vi } from "vitest";
import { phase6Fixture } from "../fixtures/phase6";
import { evaluateSecurity } from "@/core/security/engine";
import { determineVerdict } from "@/core/security/verdict";
import type { RuleResult } from "@/core/security";
vi.mock("server-only", () => ({}));
let baseline: RuleResult[];
beforeAll(async () => {
  baseline = evaluateSecurity((await phase6Fixture()).input).rules;
});
describe("Phase11 release verdict boundary using actual existing rule results", () => {
  it("retains the supported direct-transfer baseline", () =>
    expect(determineVerdict(baseline)).toBe("NO_FLAGS"));
  it.each(
    Array.from(
      { length: 16 },
      (_, i) => `XORN-${String(i + 1).padStart(3, "0")}`,
    ).filter((id) => id !== "XORN-006"),
  )(
    "cannot classify mandatory %s as not applicable and return NO_FLAGS",
    (id) => {
      expect(
        determineVerdict(
          baseline.map((r) =>
            r.ruleId === id ? { ...r, outcome: "NOT_APPLICABLE" } : r,
          ),
        ),
      ).toBe("INCONCLUSIVE");
    },
  );
  it("does not accept sixteen unknown rule identifiers as a complete rule set", () => {
    expect(
      determineVerdict(
        baseline.map((r, i) => ({ ...r, ruleId: `XORN-${i + 101}` })),
      ),
    ).toBe("INCONCLUSIVE");
  });
  it("keeps known high-severity violations visible despite missing mandatory results", () => {
    expect(
      determineVerdict(
        baseline
          .filter((r) => r.ruleId !== "XORN-016")
          .map((r) =>
            r.ruleId === "XORN-001" ? { ...r, outcome: "FAIL" } : r,
          ),
      ),
    ).toBe("HIGH_RISK");
  });
});
