// @vitest-environment node
import { describe, it, expect, vi } from "vitest";
import { Address, xdr } from "@stellar/stellar-sdk/base";
import {
  phase5Fixture,
  transferEvent,
  nativeAnalysisAsset,
  otherAnalysisAsset,
} from "../fixtures/phase5";
import { SOURCE, RECIPIENT, CONTRACT } from "../fixtures/stellar";
import { fromAggregateBaseUnits } from "@/utils/amount";
import { emptySimulation } from "@/core/simulation";
import { diagnosticEvidence } from "@/core/simulation/evidence";
import { analyzeTokenEvents } from "@/core/analysis/token-events";
import { aggregateMovements } from "@/core/analysis/asset-aggregation";
import { analyzeAuthorizations } from "@/core/analysis/authorization";
import { buildIntelligenceReport } from "@/core/analysis/intelligence";
import { analyzeDiagnostics } from "@/core/analysis/diagnostics";
vi.mock("server-only", () => ({}));
function events(rows: xdr.DiagnosticEvent[]) {
  const sim = emptySimulation("SUCCESS");
  sim.evidence.diagnostics = rows.map(diagnosticEvidence);
  return sim;
}
describe("Phase 5 synthetic deterministic intelligence", () => {
  it("uses one simulation and corroborates native transfer amounts without double counting", async () => {
    const f = await phase5Fixture();
    expect(f.reader.simulateTransaction).toHaveBeenCalledOnce();
    expect(f.simulation.status).toBe("SUCCESS");
    expect(f.report.movements).toHaveLength(1);
    expect(f.report.movements[0]).toMatchObject({
      from: SOURCE,
      to: RECIPIENT,
      amount: "102500001",
      confidence: "CORROBORATED",
    });
    expect(f.report.aggregates[0]).toMatchObject({
      supportedOutflow: "102500001",
      supportedNet: "-102500001",
      predictedOutflow: "102500001",
    });
    expect(f.report.balanceDifferences).toHaveLength(2);
    expect(f.report.authorizationMode).toBe("RECORD");
    expect(f.report.authorizations[0]).toMatchObject({
      authorizer: SOURCE,
      identitySource: "OPERATION_SOURCE",
      signatureState: "SOURCE_ACCOUNT_REQUIRED",
    });
    expect(f.report.permissionActions[0]).toMatchObject({
      action: "transfer",
      state: "REQUESTED_INVOCATION_ONLY",
    });
    expect(
      f.report.coverage.find((c) => c.area === "PREPARED_BINDING")?.status,
    ).toBe("SUPPORTED");
    expect(f.report.intentComparison).toBe("NOT_RUN");
    expect(f.report).not.toHaveProperty("verdict");
    for (const movement of f.report.movements)
      for (const reference of movement.evidence)
        expect(f.report.evidence.some((e) => e.id === reference)).toBe(true);
  });
  it("preserves repeated identical transfers and multiple recipients", () => {
    const result = analyzeTokenEvents(
      events([
        transferEvent(2n),
        transferEvent(2n),
        transferEvent(3n, SOURCE, SOURCE),
      ]),
      [nativeAnalysisAsset],
      SOURCE,
      ["e0", "e1", "e2"],
    );
    expect(result.movements).toHaveLength(3);
    expect(new Set(result.movements.map((m) => m.id)).size).toBe(3);
  });
  it("aggregates gross versus net exactly and keeps contracts with the same symbol separate", () => {
    const result = analyzeTokenEvents(
      events([transferEvent(100n), transferEvent(90n, RECIPIENT, SOURCE)]),
      [nativeAnalysisAsset],
      SOURCE,
      ["e0", "e1"],
    );
    const rows = aggregateMovements(
      [
        ...result.movements,
        {
          ...result.movements[0]!,
          id: "other",
          asset: otherAnalysisAsset,
          amount: "900719925474099312345",
        },
      ],
      SOURCE,
      false,
    );
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      supportedOutflow: "100",
      supportedInflow: "90",
      supportedNet: "-10",
      predictedOutflow: null,
    });
    expect(rows[1]?.supportedOutflow).toBe("900719925474099312345");
  });
  it.each([
    "unknown-contract",
    "failed-call",
    "malformed",
    "unsupported-layout",
  ])("does not trust %s event evidence", (kind) => {
    const event =
      kind === "unknown-contract"
        ? transferEvent(1n, SOURCE, RECIPIENT, CONTRACT)
        : kind === "failed-call"
          ? transferEvent(1n, SOURCE, RECIPIENT, undefined, false)
          : kind === "unsupported-layout"
            ? transferEvent(1n, SOURCE, RECIPIENT, undefined, true, [
                xdr.ScVal.scvSymbol("transfer"),
              ])
            : transferEvent(-1n);
    const result = analyzeTokenEvents(
      events([event]),
      [nativeAnalysisAsset],
      SOURCE,
      ["event"],
    );
    expect(result.movements).toHaveLength(0);
    expect(result.unsupported).toBe(1);
  });
  it("does not convert failed or missing evidence into zero-effect certainty", () => {
    const sim = events([transferEvent()]);
    sim.status = "FAILED";
    expect(
      analyzeTokenEvents(sim, [nativeAnalysisAsset], SOURCE, ["e"]).movements,
    ).toEqual([]);
    expect(aggregateMovements([], SOURCE, false)).toEqual([]);
  });
  it("reports conflicts and incomplete state while retaining event-only evidence", async () => {
    const f = await phase5Fixture();
    const changed = structuredClone(f.simulation);
    changed.evidence.stateChanges = null;
    const report = buildIntelligenceReport(f.built.draft.unsignedXdr, changed);
    expect(report.movements[0]?.confidence).toBe("SUPPORTED");
    expect(report.aggregates[0]?.predictedOutflow).toBeNull();
    const conflict = structuredClone(f.simulation);
    const wrong = await phase5Fixture();
    conflict.evidence.stateChanges![0] =
      wrong.simulation.evidence.stateChanges![1]!;
    const partial = buildIntelligenceReport(
      f.built.draft.unsignedXdr,
      conflict,
    );
    expect(
      partial.coverage.find((c) => c.area === "ASSET_MOVEMENTS")?.status,
    ).toBe("PARTIAL");
  });
  it("rejects changed original/prepared hashes and marks stale coverage", async () => {
    const f = await phase5Fixture();
    expect(() =>
      buildIntelligenceReport(f.built.draft.unsignedXdr, {
        ...f.simulation,
        originalHash: "f".repeat(64),
      }),
    ).toThrow(/different transaction/);
    const changed = structuredClone(f.simulation);
    changed.prepared!.hash = "f".repeat(64);
    expect(() =>
      buildIntelligenceReport(f.built.draft.unsignedXdr, changed),
    ).toThrow(/bind/);
    const stale = buildIntelligenceReport(
      f.built.draft.unsignedXdr,
      f.simulation,
      undefined,
      new Date(Date.now() + 61000),
    );
    expect(stale.coverage.find((c) => c.area === "FRESHNESS")?.status).toBe(
      "UNSUPPORTED",
    );
  });
  it("keeps unknown numerical contract errors unknown and separates host/transport errors", () => {
    const sim = emptySimulation("FAILED");
    sim.error = {
      code: "SIMULATION_FAILED",
      message: "HostError: Error(Contract, #10)",
      retryable: false,
    };
    expect(analyzeDiagnostics(sim, [], "error")[0]).toMatchObject({
      category: "CONTRACT_EXECUTION_FAILURE",
      confidence: "UNVERIFIED",
    });
    sim.error.message = "HostError: Error(Auth, InvalidAction)";
    expect(analyzeDiagnostics(sim, [], "error")[0]?.category).toBe(
      "AUTHORIZATION_FAILURE",
    );
    sim.error = { code: "RPC_TIMEOUT", message: "Timed out", retryable: true };
    expect(analyzeDiagnostics(sim, [], "error")[0]?.category).toBe(
      "RPC_TIMEOUT",
    );
  });
  it.each(["V1", "V2"])(
    "decodes address credentials %s and bounded nested scopes without verifying signatures",
    async (version) => {
      const f = await phase5Fixture();
      const entry = xdr.SorobanAuthorizationEntry.fromXdr(
        f.simulation.evidence.authorizations![0]!.rawXdr,
        "base64",
      );
      const nested = new xdr.SorobanAuthorizedInvocation({
        function: entry.rootInvocation.function,
        subInvocations: [entry.rootInvocation],
      });
      const cred = new xdr.SorobanAddressCredentials({
        address: new Address(RECIPIENT).toScAddress(),
        nonce: 9007199254740993n,
        signatureExpirationLedger: 200,
        signature: xdr.ScVal.scvVoid(),
      });
      const raw = new xdr.SorobanAuthorizationEntry({
        credentials:
          version === "V1"
            ? xdr.SorobanCredentials.sorobanCredentialsAddress(cred)
            : xdr.SorobanCredentials.sorobanCredentialsAddressV2(cred),
        rootInvocation: nested,
      });
      f.simulation.evidence.authorizations = [
        {
          credentialType: raw.credentials.type,
          rootInvocationXdr: raw.rootInvocation.toXdr("base64"),
          rawXdr: raw.toXdr("base64"),
          authorization: "REQUESTED",
        },
      ];
      const report = analyzeAuthorizations(f.simulation, SOURCE, ["auth"]);
      expect(report.entries[0]).toMatchObject({
        authorizer: RECIPIENT,
        nonce: "9007199254740993",
        signatureState: "ABSENT",
      });
      expect(report.summary.nestedNodes).toBe(1);
      expect(report.entries[0]?.root?.children[0]?.parentId).toBe(
        report.entries[0]?.root?.id,
      );
    },
  );
  it("preserves malformed authorization evidence as unsupported", () => {
    const sim = emptySimulation();
    sim.evidence.authorizations = [
      {
        credentialType: "future",
        rawXdr: "!!!",
        rootInvocationXdr: "",
        authorization: "REQUESTED",
      },
    ];
    const result = analyzeAuthorizations(sim, SOURCE, ["raw"]);
    expect(result.summary.unsupportedCount).toBe(1);
    expect(result.entries[0]?.evidence).toEqual(["raw"]);
  });
  it("formats aggregate gross flows larger than a single i128 without rounding", () => {
    const total = (((1n << 127n) - 1n) * 2n).toString();
    expect(fromAggregateBaseUnits(total, 7)).toBe(
      "34028236692093846346337460743176.8211454",
    );
  });
});
