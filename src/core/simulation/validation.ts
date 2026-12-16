import {
  Address,
  Networks,
  Transaction,
  TransactionBuilder,
  scValToNative,
} from "@stellar/stellar-sdk/base";
import { decodeTransaction } from "@/core/stellar/decoder";
import { classifyAddress } from "@/core/stellar/address";
import { BlockchainError } from "@/core/stellar/errors";
import { MAX_CLASSIC_AMOUNT } from "@/utils/amount";
import { nativeContractId } from "@/core/transactions/input";
export function validateSimulationTransaction(
  input: string,
  network: unknown,
  now = Date.now(),
) {
  const decoded = decodeTransaction(input, network);
  const reject = (message: string): never => {
    throw new BlockchainError(
      "UNSUPPORTED_SIMULATION",
      message,
      false,
      undefined,
      "Use an unsigned, bounded direct native XLM SAC transfer from a standard account.",
    );
  };
  if (decoded.signatures.present)
    reject(
      "Signed envelopes are inspection-only; simulation requires an unsigned envelope.",
    );
  const tx = TransactionBuilder.fromXdr(
    decoded.rawEnvelopeXdr,
    Networks.TESTNET,
  );
  if (
    !(tx instanceof Transaction) ||
    classifyAddress(tx.source) !== "ACCOUNT" ||
    tx.operations.length !== 1
  )
    return reject("Only one direct Soroban transfer operation is supported.");
  const op = tx.operations[0];
  if (
    !op ||
    op.type !== "invokeHostFunction" ||
    op.func.type !== "hostFunctionTypeInvokeContract" ||
    (op.source && op.source !== tx.source) ||
    tx.memo.type !== "none"
  )
    return reject(
      "Classic, deployment, restoration and other operations are not supported by this simulation pipeline.",
    );
  if ((op.auth?.length ?? 0) > 0)
    return reject(
      "Existing authorization entries are inspection-only in this phase. Simulate the original unsigned draft before authorization assembly.",
    );
  const call = op.func.invokeContract;
  if (
    Address.fromScAddress(call.contractAddress).toString() !==
      nativeContractId() ||
    call.functionName.toString() !== "transfer" ||
    call.args.length !== 3
  )
    return reject(
      "Only the derived native XLM Stellar Asset Contract transfer interface is supported.",
    );
  const [from, to, amount] = call.args;
  if (
    !from ||
    !to ||
    !amount ||
    from.type !== "scvAddress" ||
    to.type !== "scvAddress" ||
    amount.type !== "scvI128"
  )
    return reject(
      "Transfer arguments must be source/recipient addresses and an exact i128 amount.",
    );
  const source = Address.fromScVal(from).toString(),
    recipient = Address.fromScVal(to).toString(),
    units = scValToNative(amount);
  if (
    source !== tx.source ||
    classifyAddress(recipient) !== "ACCOUNT" ||
    typeof units !== "bigint" ||
    units <= 0n ||
    units > MAX_CLASSIC_AMOUNT
  )
    return reject(
      "Transfer source, recipient or amount is outside supported account-transfer semantics.",
    );
  const bounds = tx.timeBounds;
  if (!bounds || !/^[0-9]+$/.test(bounds.maxTime) || bounds.maxTime === "0")
    return reject("Simulation requires a finite transaction expiration.");
  const seconds = BigInt(Math.floor(now / 1000));
  if (BigInt(bounds.maxTime) <= seconds)
    throw new BlockchainError(
      "TRANSACTION_EXPIRED",
      "This transaction has expired.",
      false,
      undefined,
      "Build a new draft with fresh sequence and bounds.",
    );
  if (
    BigInt(bounds.minTime) > seconds ||
    BigInt(bounds.maxTime) > seconds + 900n
  )
    return reject(
      "Simulation supports currently valid transactions expiring within fifteen minutes.",
    );
  if (BigInt(tx.sequence) <= 0n)
    return reject("A positive transaction sequence is required.");
  return {
    transaction: tx,
    decoded,
    recipient,
    amount: units.toString(),
    expiresAt: new Date(Number(bounds.maxTime) * 1000).toISOString(),
  };
}
export function simulationEligibility(
  input: string,
  network: unknown,
): { eligible: boolean; reason: string | null } {
  try {
    validateSimulationTransaction(input, network);
    return { eligible: true, reason: null };
  } catch (error) {
    return {
      eligible: false,
      reason:
        error instanceof BlockchainError
          ? error.message
          : "The transaction is not supported for simulation.",
    };
  }
}
