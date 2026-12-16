import "server-only";
import {
  Account,
  Address,
  Contract,
  Networks,
  TransactionBuilder,
  nativeToScVal,
} from "@stellar/stellar-sdk/base";
import type { StellarConfig } from "@/config/stellar";
import { createStellarClient } from "@/core/stellar/client";
import { verifyNativeAsset } from "@/core/stellar/assets";
import {
  assertTestnetConfig,
  createSorobanReader,
  type SorobanReader,
} from "@/core/stellar/soroban";
import { BlockchainError } from "@/core/stellar/errors";
import {
  captureIntent,
  intentSnapshotSchema,
  type IntentSnapshot,
} from "./intent";
import {
  validateTransferInput,
  DRAFT_LIFETIME_SECONDS,
  transferAmount,
  nativeContractId,
} from "./input";
import type { BuildResult } from "./draft";
export async function buildTransfer(
  input: unknown,
  config: StellarConfig,
  reader: SorobanReader = createSorobanReader(config),
  now = new Date(),
  intent?: IntentSnapshot,
): Promise<BuildResult> {
  assertTestnetConfig(config);
  const form = validateTransferInput(input);
  // Capture declaration before retrieving/building XDR. It is never extracted from XDR.
  const declaration = intent
      ? intentSnapshotSchema.parse(intent)
      : captureIntent(form, now),
    amount = transferAmount(form.amount);
  if (
    declaration.action !== "CONTRACT_INVOCATION" ||
    declaration.maximumFee !== form.maximumFee ||
    Date.parse(declaration.createdAt) > now.getTime() + 1000 ||
    now.getTime() - Date.parse(declaration.createdAt) > 300000
  )
    throw new BlockchainError(
      "INVALID_TRANSACTION_INPUT",
      "The intent is stale or does not match the declared fee/action. Capture a new intent before building.",
    );
  if (
    declaration.sourceAccount !== form.sourceAccount ||
    declaration.expectedRecipients.length !== 1 ||
    declaration.expectedRecipients[0] !== form.recipient ||
    declaration.expectedAmount !== amount ||
    declaration.network !== "TESTNET" ||
    declaration.expectedAsset.kind !== "CONTRACT" ||
    declaration.expectedAsset.contractId !== nativeContractId() ||
    declaration.tokenDecimals !== 7 ||
    declaration.maximumOutflow !== amount
  )
    throw new BlockchainError(
      "INVALID_TRANSACTION_INPUT",
      "The independent intent and construction inputs do not match.",
    );
  Object.freeze(declaration.expectedAsset);
  Object.freeze(declaration.expectedRecipients);
  if (declaration.permittedContracts)
    Object.freeze(declaration.permittedContracts);
  if (declaration.permittedAuthorizationActions)
    Object.freeze(declaration.permittedAuthorizationActions);
  Object.freeze(declaration);
  const asset = await verifyNativeAsset(config, reader);
  let source;
  try {
    source = await createStellarClient(config, reader).getAccount(
      form.sourceAccount,
    );
  } catch (error) {
    if (error instanceof BlockchainError && error.code === "ACCOUNT_NOT_FOUND")
      throw new BlockchainError(
        "ACCOUNT_NOT_FUNDED",
        "The source account does not exist on Stellar Testnet.",
        false,
        undefined,
        "Fund the account yourself using official Testnet tools, then refresh.",
      );
    throw error;
  }
  if (BigInt(source.sequence) >= (1n << 63n) - 1n)
    throw new BlockchainError(
      "TRANSACTION_BUILD_FAILED",
      "The source sequence cannot be incremented safely.",
    );
  const maxTime = Math.floor(now.getTime() / 1000) + DRAFT_LIFETIME_SECONDS;
  const transaction = new TransactionBuilder(
    new Account(source.address, source.sequence),
    { fee: "100", networkPassphrase: Networks.TESTNET },
  )
    .addOperation(
      new Contract(asset.contractId).call(
        "transfer",
        new Address(form.sourceAccount).toScVal(),
        new Address(form.recipient).toScVal(),
        nativeToScVal(BigInt(amount), { type: "i128" }),
      ),
    )
    .setTimebounds(0, maxTime)
    .build();
  const draft = {
    id: crypto.randomUUID(),
    intentId: declaration.id,
    network: "TESTNET" as const,
    sourceAccount: form.sourceAccount,
    recipient: form.recipient,
    asset,
    amount,
    unsignedXdr: transaction.toXdr(),
    hash: Buffer.from(transaction.hash()).toString("hex"),
    accountSequence: source.sequence,
    transactionSequence: transaction.sequence,
    createdAt: now.toISOString(),
    expiresAt: new Date(maxTime * 1000).toISOString(),
    timeBounds: { minTime: "0", maxTime: String(maxTime) },
    preliminaryFee: transaction.fee,
    status: "BUILT" as const,
  };
  return { intent: declaration, draft };
}
