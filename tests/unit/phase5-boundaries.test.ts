// @vitest-environment node
import { describe, it, expect, vi } from "vitest";
import {
  Address,
  Networks,
  Transaction,
  TransactionBuilder,
  xdr,
} from "@stellar/stellar-sdk/base";
import {
  phase5Fixture,
  transferEvent,
  accountChange,
  nativeAnalysisAsset,
  otherAnalysisAsset,
} from "../fixtures/phase5";
import { SOURCE, RECIPIENT, CONTRACT } from "../fixtures/stellar";
import { analyzeTokenEvents } from "@/core/analysis/token-events";
import { analyzeLedgerChanges } from "@/core/analysis/ledger-changes";
import { analyzeAuthorizations } from "@/core/analysis/authorization";
import { analyzeTransaction } from "@/core/analysis/service";
import { buildIntelligenceReport } from "@/core/analysis/intelligence";
import { diagnosticEvidence } from "@/core/simulation/evidence";
import { emptySimulation } from "@/core/simulation";
import { BlockchainError } from "@/core/stellar/errors";
vi.mock("server-only", () => ({}));
function authRecord(entry: xdr.SorobanAuthorizationEntry) {
  return {
    credentialType: entry.credentials.type,
    rawXdr: entry.toXdr("base64"),
    rootInvocationXdr: entry.rootInvocation.toXdr("base64"),
    authorization: "REQUESTED" as const,
  };
}
describe("Phase 5 failure and resource boundaries; synthetic SDK fixtures only", () => {
  it("rejects malformed XDR before any simulation", async () => {
    const f = await phase5Fixture();
    f.reader.simulateTransaction.mockClear();
    await expect(
      analyzeTransaction(
        { xdr: "!!!", network: "TESTNET" },
        f.config,
        f.reader,
      ),
    ).rejects.toMatchObject({ code: "INVALID_XDR" });
    expect(f.reader.simulateTransaction).not.toHaveBeenCalled();
  });
  it("reports real-adapter timeout classification without financial certainty", async () => {
    const f = await phase5Fixture();
    f.reader.simulateTransaction.mockRejectedValue(
      new BlockchainError(
        "RPC_TIMEOUT",
        "The blockchain request timed out.",
        true,
      ),
    );
    const response = await analyzeTransaction(
      { xdr: f.built.draft.unsignedXdr, network: "TESTNET" },
      f.config,
      f.reader,
    );
    expect(response.simulation.status).toBe("UNAVAILABLE");
    expect(response.report.diagnostics[0]?.category).toBe("RPC_TIMEOUT");
    expect(response.report.aggregates).toEqual([]);
  });
  it("keeps explicitly reviewed accounts distinct from transaction ownership", async () => {
    const f = await phase5Fixture();
    const report = buildIntelligenceReport(
      f.built.draft.unsignedXdr,
      f.simulation,
      RECIPIENT,
    );
    expect(report.reviewedAccountSource).toBe("EXPLICIT");
    expect(report.movements[0]?.direction).toBe("INFLOW");
    expect(report.aggregates[0]?.predictedInflow).toBe("102500001");
  });
  it("supports verified multiple assets only through explicit analyzer registry input", () => {
    const sim = emptySimulation("SUCCESS");
    sim.evidence.diagnostics = [
      diagnosticEvidence(transferEvent(5n)),
      diagnosticEvidence(
        transferEvent(6n, SOURCE, RECIPIENT, CONTRACT, true, [
          xdr.ScVal.scvSymbol("transfer"),
          new Address(SOURCE).toScVal(),
          new Address(RECIPIENT).toScVal(),
        ]),
      ),
    ];
    const result = analyzeTokenEvents(
      sim,
      [nativeAnalysisAsset, otherAnalysisAsset],
      SOURCE,
      ["a", "b"],
    );
    expect(result.movements.map((m) => m.amount)).toEqual(["5", "6"]);
  });
  it("retains very large i128 token amounts exactly", () => {
    const sim = emptySimulation("SUCCESS"),
      amount = (1n << 127n) - 1n;
    sim.evidence.diagnostics = [diagnosticEvidence(transferEvent(amount))];
    expect(
      analyzeTokenEvents(sim, [nativeAnalysisAsset], SOURCE, ["large"])
        .movements[0]?.amount,
    ).toBe(amount.toString());
  });
  it.each(["beforeXdr", "afterXdr"] as const)(
    "does not infer a zero balance from missing %s",
    async (field) => {
      const f = await phase5Fixture();
      f.simulation.evidence.stateChanges![0]![field] = null;
      const result = analyzeLedgerChanges(
        f.simulation,
        [nativeAnalysisAsset],
        ["a", "b"],
      );
      expect(result.unsupported).toBe(1);
      expect(result.differences).toHaveLength(1);
    },
  );
  it("detects conflicting event and ledger evidence without duplicate movements", async () => {
    const f = await phase5Fixture(),
      wrong = accountChange(SOURCE, 100000000000n, 99999999999n);
    f.simulation.evidence.stateChanges![0] = {
      type: "updated",
      keyXdr: wrong.key.toXdr("base64"),
      beforeXdr: wrong.before.toXdr("base64"),
      afterXdr: wrong.after.toXdr("base64"),
    };
    const report = buildIntelligenceReport(
      f.built.draft.unsignedXdr,
      f.simulation,
    );
    expect(report.inconsistencies).not.toHaveLength(0);
    expect(report.movements).toHaveLength(1);
    expect(report.movements[0]?.confidence).toBe("PARTIAL");
    expect(report.aggregates[0]?.predictedOutflow).toBeNull();
  });
  it("preserves missing authorization evidence as unavailable", () => {
    const result = analyzeAuthorizations(emptySimulation(), SOURCE, []);
    expect(result.summary.entryCount).toBeNull();
    expect(result.summary.completeness).toBe("UNAVAILABLE");
  });
  it.each(["depth", "nodes", "arguments"])(
    "bounds authorization %s",
    async (kind) => {
      const f = await phase5Fixture(),
        entry = xdr.SorobanAuthorizationEntry.fromXdr(
          f.simulation.evidence.authorizations![0]!.rawXdr,
          "base64",
        );
      let root = entry.rootInvocation;
      if (kind === "depth")
        for (let i = 0; i < 10; i++)
          root = new xdr.SorobanAuthorizedInvocation({
            function: root.function,
            subInvocations: [root],
          });
      else if (kind === "nodes")
        root = new xdr.SorobanAuthorizedInvocation({
          function: root.function,
          subInvocations: Array(128).fill(root),
        });
      else {
        const fn = root.function;
        if (fn.type !== "sorobanAuthorizedFunctionTypeContractFn")
          throw new Error();
        root = new xdr.SorobanAuthorizedInvocation({
          function:
            xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
              new xdr.InvokeContractArgs({
                contractAddress: fn.contractFn.contractAddress,
                functionName: "transfer",
                args: Array(17).fill(xdr.ScVal.scvVoid()),
              }),
            ),
          subInvocations: [],
        });
      }
      f.simulation.evidence.authorizations = [
        authRecord(
          new xdr.SorobanAuthorizationEntry({
            credentials: entry.credentials,
            rootInvocation: root,
          }),
        ),
      ];
      const result = analyzeAuthorizations(f.simulation, SOURCE, ["raw"]);
      expect(result.summary.unsupportedCount).toBe(1);
      expect(result.entries[0]?.root).toBeNull();
    },
  );
  it("rejects a prepared fee mutation even when its hash and fee fields are updated", async () => {
    const f = await phase5Fixture();
    const envelope = xdr.TransactionEnvelope.fromXdr(
      f.simulation.prepared!.unsignedXdr,
      "base64",
    ).toXdrObject();
    if (envelope.type !== 2) throw new Error();
    envelope.v1.tx.fee += 100;
    const changed = TransactionBuilder.fromXdr(
      xdr.TransactionEnvelope.fromXdrObject(envelope),
      Networks.TESTNET,
    );
    if (!(changed instanceof Transaction)) throw new Error();
    f.simulation.prepared = {
      ...f.simulation.prepared!,
      hash: Buffer.from(changed.hash()).toString("hex"),
      unsignedXdr: changed.toXdr(),
      fee: changed.fee,
    };
    f.simulation.fees.prepared = changed.fee;
    expect(() =>
      buildIntelligenceReport(f.built.draft.unsignedXdr, f.simulation),
    ).toThrow(/bind/);
  });

  it("preserves delegated credentials as unsupported and never treats signatures as verified", async () => {
    const f = await phase5Fixture(),
      entry = xdr.SorobanAuthorizationEntry.fromXdr(
        f.simulation.evidence.authorizations![0]!.rawXdr,
        "base64",
      );
    const addressCredentials = new xdr.SorobanAddressCredentials({
      address: new Address(SOURCE).toScAddress(),
      nonce: 1n,
      signatureExpirationLedger: 100,
      signature: xdr.ScVal.scvVec([]),
    });
    const raw = new xdr.SorobanAuthorizationEntry({
      credentials:
        xdr.SorobanCredentials.sorobanCredentialsAddressWithDelegates(
          new xdr.SorobanAddressCredentialsWithDelegates({
            addressCredentials,
            delegates: [],
          }),
        ),
      rootInvocation: entry.rootInvocation,
    });
    f.simulation.evidence.authorizations = [authRecord(raw)];
    expect(
      analyzeAuthorizations(f.simulation, SOURCE, ["raw"]).entries[0],
    ).toMatchObject({
      support: "UNSUPPORTED",
      authorizer: null,
      signatureState: "UNSUPPORTED",
    });
  });
  it("keeps an unsupported invocation scope and its parent relationship", async () => {
    const f = await phase5Fixture(),
      entry = xdr.SorobanAuthorizationEntry.fromXdr(
        f.simulation.evidence.authorizations![0]!.rawXdr,
        "base64",
      );
    const creation =
      xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeCreateContractHostFn(
        new xdr.CreateContractArgs({
          contractIdPreimage:
            xdr.ContractIdPreimage.contractIdPreimageFromAddress(
              new xdr.ContractIdPreimageFromAddress({
                address: new Address(SOURCE).toScAddress(),
                salt: new Uint8Array(32),
              }),
            ),
          executable: xdr.ContractExecutable.contractExecutableStellarAsset(),
        }),
      );
    const root = new xdr.SorobanAuthorizedInvocation({
      function: entry.rootInvocation.function,
      subInvocations: [
        new xdr.SorobanAuthorizedInvocation({
          function: creation,
          subInvocations: [],
        }),
      ],
    });
    f.simulation.evidence.authorizations = [
      authRecord(
        new xdr.SorobanAuthorizationEntry({
          credentials: entry.credentials,
          rootInvocation: root,
        }),
      ),
    ];
    const result = analyzeAuthorizations(f.simulation, SOURCE, ["raw"]);
    expect(result.entries[0]?.root?.children[0]?.support).toBe("UNSUPPORTED");
    expect(result.summary.completeness).toBe("PARTIAL");
  });
  it("keeps restoration-dependent effects conditional and diagnoses archived entries", async () => {
    const f = await phase5Fixture();
    const sim = structuredClone(f.simulation);
    sim.status = "RESTORE_REQUIRED";
    sim.prepared = null;
    sim.fees.prepared = null;
    sim.fees.preparedXlm = null;
    sim.evidence.restore = {
      mode: "SEPARATE_RESTORATION",
      archivedEntryIndices: [],
      transactionData: sim.evidence.transactionData!,
      minResourceFee: "1000",
    };
    sim.error = {
      code: "RESTORE_REQUIRED",
      message: "Archived entries require restoration.",
      retryable: false,
    };
    const report = buildIntelligenceReport(f.built.draft.unsignedXdr, sim);
    expect(report.movements).toEqual([]);
    expect(report.aggregates).toEqual([]);
    expect(report.diagnostics[0]?.category).toBe("ARCHIVED_ENTRIES");
  });
});
