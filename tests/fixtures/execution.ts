import { createHmac, randomBytes } from "node:crypto";
import { vi } from "vitest";
import {
  Account,
  Address,
  Contract,
  Keypair,
  Networks,
  SorobanDataBuilder,
  StrKey,
  TransactionBuilder,
  nativeToScVal,
  xdr,
} from "@stellar/stellar-sdk/base";
import { getStellarConfig } from "@/config/stellar";
import { captureIntent } from "@/core/transactions/intent";
import { nativeContractId } from "@/core/transactions/input";
import { resolvePolicy } from "@/core/security/policy";
import { fingerprint } from "@/core/security/canonical";
import { baseUnitAmountSchema } from "@/core/shared";
import { RECIPIENT } from "./stellar";
// Ephemeral random keys and synthetic HMAC artifacts exist only for offline cryptographic tests.
// No account is funded, no credentials are loaded, and nothing is broadcast.
export function executionFixture() {
  const key = Keypair.random(),
    secret = randomBytes(32),
    source = key.publicKey(),
    now = new Date(),
    seconds = Math.floor(now.getTime() / 1000);
  const call = new Contract(nativeContractId()).call(
    "transfer",
    new Address(source).toScVal(),
    new Address(RECIPIENT).toScVal(),
    nativeToScVal(2n, { type: "i128" }),
  );
  if (
    call.body.type !== "invokeHostFunction" ||
    call.body.invokeHostFunctionOp.hostFunction.type !==
      "hostFunctionTypeInvokeContract"
  )
    throw new Error("Fixture shape");
  const host = call.body.invokeHostFunctionOp;
  if (host.hostFunction.type !== "hostFunctionTypeInvokeContract")
    throw new Error("Fixture shape");
  const op = new xdr.Operation({
    sourceAccount: null,
    body: xdr.OperationBody.invokeHostFunction(
      new xdr.InvokeHostFunctionOp({
        hostFunction: host.hostFunction,
        auth: [
          new xdr.SorobanAuthorizationEntry({
            credentials:
              xdr.SorobanCredentials.sorobanCredentialsSourceAccount(),
            rootInvocation: new xdr.SorobanAuthorizedInvocation({
              function:
                xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
                  host.hostFunction.invokeContract,
                ),
              subInvocations: [],
            }),
          }),
        ],
      }),
    ),
  });
  const tx = new TransactionBuilder(new Account(source, "42"), {
    fee: "1100",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(op)
    .setSorobanData(
      new SorobanDataBuilder()
        .setResources(1000, 100, 100)
        .setResourceFee(1000n)
        .build(),
    )
    .setTimebounds(0, seconds + 300)
    .build();
  const unsignedXdr = tx.toXDR(),
    hash = Buffer.from(tx.hash()).toString("hex");
  const intent = captureIntent(
    {
      network: "TESTNET",
      sourceAccount: source,
      recipient: RECIPIENT,
      assetId: "testnet-xlm-sac",
      amount: "0.0000002",
      maximumFee: baseUnitAmountSchema.parse("100000"),
    },
    now,
  );
  const policy = resolvePolicy();
  const payload = {
    schemaVersion: "1.0",
    reviewId: "10000000-0000-4000-8000-000000000008",
    purpose: "XORN_TESTNET_SIGNING_REVIEW",
    network: "TESTNET",
    sourceAccount: source,
    originalHash: "a".repeat(64),
    preparedHash: hash,
    intentFingerprint: fingerprint(intent),
    policyFingerprint: fingerprint(policy),
    policyId: policy.id,
    policyVersion: policy.version,
    reportFingerprint: "b".repeat(64),
    engineVersion: "1.0.0",
    ruleSetVersion: "1.0",
    simulationLedger: 100,
    simulationTimestamp: now.toISOString(),
    issuedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + 60000).toISOString(),
    eligibleForSigningReview: true,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url"),
    artifact = `${encoded}.${createHmac("sha256", secret).update(encoded).digest("base64url")}`;
  const account = (
    seqNum = 42n,
    thresholds = [1, 0, 0, 0],
    signers: xdr.Signer[] = [],
  ) =>
    xdr.LedgerEntryData.account(
      new xdr.AccountEntry({
        accountId: xdr.PublicKey.publicKeyTypeEd25519(
          StrKey.decodeEd25519PublicKey(source),
        ),
        balance: 100000000n,
        seqNum,
        numSubEntries: signers.length,
        inflationDest: null,
        flags: 0,
        homeDomain: "",
        thresholds: new Uint8Array(thresholds),
        signers,
        ext: xdr.AccountEntryExt.v0(),
      }),
    );
  const reader = {
    getNetwork: vi
      .fn()
      .mockResolvedValue({ passphrase: Networks.TESTNET, protocolVersion: 30 }),
    getLatestLedger: vi.fn().mockResolvedValue({
      id: "c".repeat(64),
      sequence: 100,
      protocolVersion: 30,
      closeTime: String(seconds),
    }),
    getLedgerEntries: vi
      .fn()
      .mockImplementation(async (...keys: xdr.LedgerKey[]) => ({
        latestLedger: 100,
        entries: keys.map((key) => ({ key, val: account() })),
      })),
    getAccount: vi.fn(),
    getHealth: vi.fn(),
    simulateTransaction: vi.fn(),
  };
  const notFound = {
    status: "NOT_FOUND",
    txHash: hash,
    latestLedger: 100,
    latestLedgerCloseTime: seconds,
  };
  const rpc = {
    getTransaction: vi.fn().mockResolvedValue(notFound),
    sendTransaction: vi.fn().mockResolvedValue({
      hash,
      status: "PENDING",
      latestLedger: 100,
      latestLedgerCloseTime: seconds,
    }),
  };
  const config = getStellarConfig(),
    clock = () => now;
  tx.sign(key);
  const request = {
    artifact,
    network: "TESTNET",
    intent,
    signedXdr: tx.toXDR(),
  };
  return {
    tx,
    key,
    secret,
    source,
    now,
    seconds,
    unsignedXdr,
    hash,
    intent,
    payload,
    account,
    reader,
    rpc,
    config,
    clock,
    request,
    options: { config, reader, rpc, secret, clock },
  };
}
