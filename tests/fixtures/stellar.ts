import {
  Account,
  Asset,
  Contract,
  Keypair,
  Memo,
  MuxedAccount,
  Networks,
  Operation,
  SorobanDataBuilder,
  StrKey,
  TransactionBuilder,
  nativeToScVal,
  xdr,
} from "@stellar/stellar-sdk/base";

// Synthetic public identities and offline SDK-built envelopes. Never broadcast or fund.
export const SOURCE = StrKey.encodeEd25519PublicKey(
  new Uint8Array(32).fill(11),
);
export const RECIPIENT = StrKey.encodeEd25519PublicKey(
  new Uint8Array(32).fill(22),
);
export const CONTRACT = StrKey.encodeContract(new Uint8Array(32).fill(33));
export const MUXED = new MuxedAccount(
  new Account(SOURCE, "0"),
  "42",
).accountId();
export const payment = (source?: string) =>
  Operation.payment({
    destination: RECIPIENT,
    asset: Asset.native(),
    amount: "10.25",
    ...(source ? { source } : {}),
  });
export function transaction(operations: xdr.Operation[] = [payment()]) {
  const builder = new TransactionBuilder(
    new Account(SOURCE, "9007199254740993"),
    { fee: "100", networkPassphrase: Networks.TESTNET },
  )
    .setTimebounds(0, 2000000000)
    .setLedgerbounds(1, 2000000000);
  if (
    !operations.some((op) =>
      ["invokeHostFunction", "extendFootprintTtl", "restoreFootprint"].includes(
        op.body.type,
      ),
    )
  )
    builder.addMemo(Memo.text("offline fixture"));
  operations.forEach((op) => builder.addOperation(op));
  return builder.build();
}
export function invocation() {
  const tx = new TransactionBuilder(new Account(SOURCE, "100"), {
    fee: "100",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(
      new Contract(CONTRACT).call(
        "transfer",
        nativeToScVal(SOURCE, { type: "address" }),
        nativeToScVal(RECIPIENT, { type: "address" }),
        nativeToScVal(900719925474099312345n, { type: "i128" }),
      ),
    )
    .setSorobanData(new SorobanDataBuilder().build())
    .setTimeout(0)
    .build();
  return tx;
}
export function signedFixture() {
  const tx = transaction();
  // Ephemeral test-only key; no real wallet identity or stored secret.
  tx.sign(Keypair.random());
  return tx;
}
