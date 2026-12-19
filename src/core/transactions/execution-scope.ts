import {
  Address,
  Keypair,
  Networks,
  Transaction,
  TransactionBuilder,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk/base";
import { decodeTransaction } from "@/core/stellar/decoder";
import { ApiError } from "@/core/api/errors";
import { nativeContractId, publicAccountSchema } from "./input";
import type { ExecutionSummary } from "./execution-model";
export function parseExecutionTransaction(input: string, maxBytes = 65536) {
  const decoded = decodeTransaction(input, "TESTNET", maxBytes);
  const tx = TransactionBuilder.fromXdr(
    decoded.rawEnvelopeXdr,
    Networks.TESTNET,
  );
  if (!(tx instanceof Transaction) || tx.toEnvelope().type !== "envelopeTypeTx")
    throw new ApiError(
      "UNSUPPORTED_EXECUTION",
      "Only a standard transaction envelope is supported.",
    );
  return tx;
}
export function executionScope(tx: Transaction): ExecutionSummary {
  const fail = (): never => {
    throw new ApiError(
      "UNSUPPORTED_EXECUTION",
      "Execution requires one bounded native XLM SAC transfer with only matching source-account authorization.",
    );
  };
  const op = tx.operations[0];
  if (
    !publicAccountSchema.safeParse(tx.source).success ||
    tx.operations.length !== 1 ||
    tx.memo.type !== "none" ||
    tx.minAccountSequence !== undefined ||
    (tx.minAccountSequenceAge ?? 0n) !== 0n ||
    (tx.minAccountSequenceLedgerGap ?? 0) !== 0 ||
    (tx.extraSigners?.length ?? 0) ||
    !op ||
    op.type !== "invokeHostFunction" ||
    op.func.type !== "hostFunctionTypeInvokeContract" ||
    (op.source && op.source !== tx.source) ||
    !tx.timeBounds ||
    tx.timeBounds.maxTime === "0" ||
    tx.toEnvelope().type !== "envelopeTypeTx"
  )
    return fail();
  const call = op.func.invokeContract,
    auth = op.auth;
  if (
    Address.fromScAddress(call.contractAddress).toString() !==
      nativeContractId() ||
    call.functionName.toString() !== "transfer" ||
    call.args.length !== 3 ||
    call.args[0]?.type !== "scvAddress" ||
    call.args[1]?.type !== "scvAddress" ||
    call.args[2]?.type !== "scvI128" ||
    !auth ||
    auth.length !== 1 ||
    auth[0]?.credentials.type !== "sorobanCredentialsSourceAccount" ||
    auth[0].rootInvocation.subInvocations.length !== 0 ||
    auth[0].rootInvocation.function.type !==
      "sorobanAuthorizedFunctionTypeContractFn" ||
    auth[0].rootInvocation.function.contractFn.toXdr("base64") !==
      call.toXdr("base64")
  )
    return fail();
  const source = Address.fromScVal(call.args[0]).toString(),
    recipient = Address.fromScVal(call.args[1]).toString(),
    amount = scValToNative(call.args[2]);
  if (
    source !== tx.source ||
    !publicAccountSchema.safeParse(recipient).success ||
    typeof amount !== "bigint" ||
    amount <= 0n ||
    amount > (1n << 63n) - 1n
  )
    return fail();
  const env = tx.toEnvelope();
  if (env.type !== "envelopeTypeTx" || env.v1.tx.ext.type !== "sorobanData")
    return fail();
  return {
    source,
    recipient,
    contract: nativeContractId(),
    amount: amount.toString(),
    fee: tx.fee,
  };
}
export function unsignedBody(tx: Transaction) {
  const env = tx.toEnvelope();
  if (env.type !== "envelopeTypeTx")
    throw new ApiError(
      "UNSUPPORTED_EXECUTION",
      "Fee-bump envelopes are unsupported.",
    );
  return xdr.TransactionEnvelope.envelopeTypeTx(
    new xdr.TransactionV1Envelope({ tx: env.v1.tx, signatures: [] }),
  ).toXdr("base64");
}
export function verifySourceSignature(tx: Transaction) {
  if (tx.signatures.length !== 1)
    throw new ApiError(
      "INVALID_SIGNATURE",
      "Exactly one source master-key signature is required.",
    );
  const key = Keypair.fromPublicKey(tx.source),
    signature = tx.signatures[0]!;
  if (
    !Buffer.from(signature.hint.toBytes()).equals(
      Buffer.from(key.signatureHint()),
    ) ||
    signature.signature.toBytes().length !== 64 ||
    !key.verify(
      Buffer.from(tx.hash()),
      Buffer.from(signature.signature.toBytes()),
    )
  )
    throw new ApiError(
      "INVALID_SIGNATURE",
      "The transaction does not have a valid signature from the supported source key.",
    );
}
