import { SorobanDataBuilder, xdr } from "@stellar/stellar-sdk/base";
import { Api } from "@stellar/stellar-sdk/rpc";
import { z } from "zod";
import { emptySimulation, type SimulationResult } from "@/core/simulation";
import { BlockchainError } from "@/core/stellar/errors";
import { decodeScVal } from "@/core/stellar/scval";
import { checkXdrResources } from "@/core/stellar/resource-limits";
import { rawXdr, diagnosticEvidence, authorizationEvidence } from "./evidence";
import { fromBaseUnits, MAX_CLASSIC_AMOUNT } from "@/utils/amount";
const amount = z
  .string()
  .max(19)
  .regex(/^(0|[1-9][0-9]*)$/)
  .refine(
    (value) =>
      /^[0-9]{1,19}$/.test(value) && BigInt(value) <= MAX_CLASSIC_AMOUNT,
  );
const transactionData = z.instanceof(SorobanDataBuilder);
const base = z.object({
  _parsed: z.literal(true),
  latestLedger: z.number().int().positive().max(4294967295),
  events: z.array(z.instanceof(xdr.DiagnosticEvent)).max(128),
});
const success = base.extend({
  transactionData,
  minResourceFee: amount,
  result: z.object({
    auth: z.array(z.instanceof(xdr.SorobanAuthorizationEntry)).max(64),
    retval: z.custom<xdr.ScVal>(xdr.ScVal.is),
  }),
  stateChanges: z
    .array(
      z
        .object({
          type: z.union([
            z.number().int(),
            z.enum(["created", "updated", "deleted"]),
          ]),
          key: z.custom<xdr.LedgerKey>(xdr.LedgerKey.is),
          before: z.instanceof(xdr.LedgerEntry).nullable(),
          after: z.instanceof(xdr.LedgerEntry).nullable(),
        })
        .refine((change) => {
          if (change.type === "created")
            return change.before === null && change.after !== null;
          if (change.type === "deleted")
            return change.before !== null && change.after === null;
          if (change.type === "updated")
            return change.before !== null && change.after !== null;
          return change.before !== null || change.after !== null;
        }, "Ledger change evidence must match its documented availability."),
    )
    .max(128)
    .optional(),
  restorePreamble: z
    .object({ minResourceFee: amount, transactionData })
    .optional(),
});
function invalid(): never {
  throw new BlockchainError(
    "INVALID_RPC_RESPONSE",
    "The RPC simulation response was missing required fields or contained malformed evidence.",
    true,
    undefined,
    "Retry the simulation; no execution or safety result is available.",
  );
}
export function normalizeSimulation(
  input: unknown,
  now = new Date(),
): {
  result: SimulationResult;
  success: Api.SimulateTransactionSuccessResponse | null;
} {
  if (!base.safeParse(input).success) return invalid();
  checkXdrResources(input, { depth: 64, nodes: 20000, bytes: 512 * 1024 });
  const known = input as Api.SimulateTransactionResponse;
  const result = emptySimulation("UNSUPPORTED", now);
  result.ledger = known.latestLedger;
  result.evidence.diagnostics = known.events.map(diagnosticEvidence);
  if (Api.isSimulationError(known)) {
    const parsed = base
      .extend({ error: z.string().min(1).max(4096) })
      .safeParse(input);
    if (!parsed.success) return invalid();
    result.status = "FAILED";
    result.error = {
      code: "SIMULATION_FAILED",
      message: parsed.data.error,
      retryable: false,
      action: "Review the actual RPC diagnostics and transaction inputs.",
    };
    return { result, success: null };
  }
  if (!Api.isSimulationSuccess(known)) {
    result.error = {
      code: "UNSUPPORTED_SIMULATION",
      message: "The RPC response structure is not supported.",
      retryable: false,
    };
    return { result, success: null };
  }
  const parsed = success.safeParse(input);
  if (!parsed.success) return invalid();
  const value = parsed.data;
  result.evidence.transactionData = rawXdr(value.transactionData.build());
  result.fees.minimumResource = value.minResourceFee;
  result.fees.minimumResourceXlm = fromBaseUnits(
    value.minResourceFee,
    7,
    MAX_CLASSIC_AMOUNT,
  );
  result.evidence.returnValue = decodeScVal(value.result.retval);
  result.evidence.authorizations = value.result.auth.map(authorizationEvidence);
  result.evidence.stateChanges =
    value.stateChanges?.map((change) => ({
      type: change.type,
      keyXdr: rawXdr(change.key),
      beforeXdr: change.before ? rawXdr(change.before) : null,
      afterXdr: change.after ? rawXdr(change.after) : null,
    })) ?? null;
  if (Api.isSimulationRestore(known)) {
    if (!value.restorePreamble) return invalid();
    result.status = "RESTORE_REQUIRED";
    result.evidence.restore = {
      mode: "SEPARATE_RESTORATION",
      archivedEntryIndices: [],
      transactionData: rawXdr(value.restorePreamble.transactionData.build()),
      minResourceFee: value.restorePreamble.minResourceFee,
    };
    result.error = {
      code: "RESTORE_REQUIRED",
      message:
        "Archived ledger entries require restoration. The invocation was simulated as if they were restored.",
      retryable: false,
      action:
        "Restore entries through separate tooling if appropriate; XORN does not construct or execute restoration transactions.",
    };
    return { result, success: null };
  }
  const data = value.transactionData.build();
  const archived =
    data.ext.type === "resourceExt"
      ? data.ext.resourceExt.archivedSorobanEntries
      : [];
  if (archived.length) {
    if (
      archived.length > 128 ||
      archived.some(
        (index) => index >= data.resources.footprint.readWrite.length,
      )
    )
      return invalid();
    result.status = "RESTORE_REQUIRED";
    result.evidence.restore = {
      mode: "ARCHIVED_ENTRIES",
      archivedEntryIndices: [...archived],
      transactionData: rawXdr(data),
      minResourceFee: value.minResourceFee,
    };
    result.error = {
      code: "RESTORE_REQUIRED",
      message:
        "Simulation includes archived ledger entries that require restoration; unsigned preparation is withheld.",
      retryable: false,
      action:
        "Review restoration requirements using separate tooling. XORN does not prepare automatic restoration.",
    };
    return { result, success: null };
  }
  result.status = "SUCCESS";
  return { result, success: known as Api.SimulateTransactionSuccessResponse };
}
