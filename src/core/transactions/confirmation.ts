import "server-only";
import { z } from "zod";
import {
  Address,
  Networks,
  StrKey,
  Transaction,
  TransactionBuilder,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk/base";
import type { StellarConfig } from "@/config/stellar";
import { getStellarConfig } from "@/config/stellar";
import { boundedRequest, createStellarClient } from "@/core/stellar/client";
import {
  createSorobanReader,
  assertTestnetConfig,
  type SorobanReader,
} from "@/core/stellar/soroban";
import { checkXdrResources } from "@/core/stellar/resource-limits";
import { createExecutionRpc, type ExecutionRpc } from "./execution-rpc";
import { executionScope } from "./execution-scope";
import { nativeContractId, publicAccountSchema } from "./input";
import {
  transactionHashSchema,
  rpcTimestampSchema,
  transactionStatusSchema,
  type TransactionStatus,
  type TransactionReceipt,
} from "./execution-model";
const common = z.object({
  status: z.enum(["SUCCESS", "FAILED", "NOT_FOUND"]),
  txHash: transactionHashSchema,
  latestLedger: z.number().int().positive(),
  latestLedgerCloseTime: rpcTimestampSchema,
});
export const testnetExplorerUrl = (hash: string) =>
  `https://stellar.expert/explorer/testnet/tx/${transactionHashSchema.parse(hash)}`;
export function normalizeTransactionStatus(
  hash: string,
  input: unknown,
  now = new Date(),
): TransactionStatus {
  const base = common.parse(input);
  if (base.txHash !== hash)
    throw new Error("RPC transaction identity mismatch");
  const initial: TransactionStatus = {
    hash,
    network: "TESTNET",
    sourceAccount: null,
    status: "NOT_FOUND",
    ledger: null,
    latestLedger: base.latestLedger,
    observedAt: now.toISOString(),
    receipt: null,
    errorCode: null,
    errorResultXdr: null,
    limitations: [
      "NOT_FOUND is not failure or proof that a transaction was never submitted; RPC history has bounded retention.",
    ],
  };
  if (base.status === "NOT_FOUND") return initial;
  const value = common
    .extend({
      ledger: z.number().int().positive(),
      createdAt: rpcTimestampSchema.refine((value) => value > 0),
      feeBump: z.literal(false),
      envelopeXdr: z.custom<xdr.TransactionEnvelope>(
        xdr.TransactionEnvelope.is,
      ),
      resultXdr: z.custom<xdr.TransactionResult>(
        (v) => v instanceof xdr.TransactionResult,
      ),
      diagnosticEventsXdr: z
        .array(
          z.custom<xdr.DiagnosticEvent>(
            (v) => v instanceof xdr.DiagnosticEvent,
          ),
        )
        .max(64)
        .optional(),
      events: z
        .object({
          contractEventsXdr: z
            .array(
              z
                .array(
                  z.custom<xdr.ContractEvent>(
                    (v) => v instanceof xdr.ContractEvent,
                  ),
                )
                .max(128),
            )
            .max(100),
        })
        .optional(),
    })
    .parse(input);
  if (
    value.ledger > value.latestLedger ||
    value.createdAt > value.latestLedgerCloseTime
  )
    throw new Error("Invalid ledger context");
  checkXdrResources(value.envelopeXdr, {
    depth: 48,
    nodes: 8192,
    bytes: 65536,
  });
  checkXdrResources(value.resultXdr, { depth: 48, nodes: 8192, bytes: 65536 });
  const diagnosticEventsXdr = value.diagnosticEventsXdr?.map((event) => {
    checkXdrResources(event, { depth: 32, nodes: 2048, bytes: 65536 });
    return event.toXdr("base64");
  });
  const tx = TransactionBuilder.fromXdr(
    value.envelopeXdr.toXdr("base64"),
    Networks.TESTNET,
  );
  if (
    !(tx instanceof Transaction) ||
    Buffer.from(tx.hash()).toString("hex") !== hash
  )
    throw new Error("Confirmed body mismatch");
  if (
    (value.status === "SUCCESS") !==
    (value.resultXdr.result.type === "txSuccess")
  )
    throw new Error("Inconsistent execution result");
  const fee = value.resultXdr.feeCharged;
  const source = publicAccountSchema.safeParse(tx.source);
  const sourceAccount = source.success ? source.data : null;
  if (fee < 0n || fee > (1n << 63n) - 1n)
    throw new Error("Invalid fee charged");
  if (value.status === "FAILED")
    return {
      ...initial,
      status: "FAILED",
      sourceAccount,
      ledger: value.ledger,
      errorCode: value.resultXdr.result.type,
      diagnosticEventsXdr,
      errorResultXdr: value.resultXdr.toXdr("base64"),
      limitations: [
        "The network reports failed execution; fees may still have been charged.",
      ],
    };
  let declared = null,
    observedTransfer: TransactionReceipt["observedTransfer"] = null;
  try {
    declared = executionScope(tx);
  } catch {
    /* Unknown scope can be confirmed without inventing transfer details. */
  }
  try {
    const events = value.events?.contractEventsXdr.flat() ?? [];
    if (events.length > 128) throw new Error("Too many events");
    const transfers: NonNullable<TransactionReceipt["observedTransfer"]>[] = [];
    for (const event of events) {
      checkXdrResources(event, { depth: 32, nodes: 2048, bytes: 65536 });
      if (
        event.type.name !== "contract" ||
        !event.contractId ||
        StrKey.encodeContract(event.contractId.toBytes()) !== nativeContractId()
      )
        continue;
      const { topics, data } = event.body.v0;
      if (
        topics.length !== 4 ||
        topics[0]?.type !== "scvSymbol" ||
        topics[0].sym.toString() !== "transfer" ||
        topics[1]?.type !== "scvAddress" ||
        topics[2]?.type !== "scvAddress" ||
        topics[3]?.type !== "scvString" ||
        topics[3].str.toString() !== "native" ||
        data.type !== "scvI128"
      )
        continue;
      const amount = scValToNative(data);
      if (typeof amount !== "bigint" || amount < 0n) continue;
      transfers.push({
        from: Address.fromScVal(topics[1]).toString(),
        to: Address.fromScVal(topics[2]).toString(),
        contract: nativeContractId(),
        amount: amount.toString(),
      });
    }
    if (
      transfers.length === 1 &&
      declared &&
      transfers[0]!.from === declared.source &&
      transfers[0]!.to === declared.recipient &&
      transfers[0]!.amount === declared.amount
    )
      observedTransfer = transfers[0]!;
  } catch {
    observedTransfer = null;
  }
  return transactionStatusSchema.parse({
    ...initial,
    status: "CONFIRMED",
    sourceAccount,
    diagnosticEventsXdr,
    ledger: value.ledger,
    limitations: [],
    receipt: {
      hash,
      network: "TESTNET",
      status: "CONFIRMED",
      ledger: value.ledger,
      ledgerCloseTime: new Date(value.createdAt * 1000).toISOString(),
      feeCharged: fee.toString(),
      declared,
      observedTransfer,
      reviewId: null,
      explorerUrl: testnetExplorerUrl(hash),
      limitations: [
        "Declared fields describe the confirmed transaction body; observedTransfer is populated only from a matching supported committed native SAC event.",
        ...(observedTransfer
          ? []
          : [
              "Actual native transfer event evidence is unavailable or outside supported interpretation.",
            ]),
        "Confirmation is network evidence, not a security guarantee or proof of wallet ownership.",
      ],
    },
  });
}
export async function getTransactionStatus(
  hash: string,
  config: StellarConfig = getStellarConfig(),
  reader: SorobanReader = createSorobanReader(config),
  rpc: ExecutionRpc = createExecutionRpc(config),
  clock = () => new Date(),
): Promise<TransactionStatus> {
  transactionHashSchema.parse(hash);
  assertTestnetConfig(config);
  try {
    await createStellarClient(config, reader).getNetwork();
    return normalizeTransactionStatus(
      hash,
      await boundedRequest(() => rpc.getTransaction(hash), config.timeoutMs),
      clock(),
    );
  } catch {
    return {
      hash,
      network: "TESTNET",
      status: "RPC_UNAVAILABLE",
      ledger: null,
      latestLedger: null,
      observedAt: clock().toISOString(),
      receipt: null,
      errorCode: "RPC_UNAVAILABLE",
      errorResultXdr: null,
      limitations: [
        "Confirmation cannot currently be established. Keep the original hash and check again; do not construct a replacement payment.",
      ],
    };
  }
}
