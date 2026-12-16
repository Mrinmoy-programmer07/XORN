import { Address, StrKey, xdr } from "@stellar/stellar-sdk/base";
import { buildTransfer } from "@/core/transactions/builder";
import { getStellarConfig } from "@/config/stellar";
import { analyzeTransaction } from "@/core/analysis/service";
import { nativeContractId } from "@/core/transactions/input";
import type { AnalysisAsset } from "@/core/analysis";
import { SOURCE, RECIPIENT, CONTRACT } from "./stellar";
import { phase4Reader, simulationFixture, transferForm } from "./phase4";
// Entirely synthetic SDK-built evidence. No real accounts, balances or RPC calls.
export const nativeAnalysisAsset: AnalysisAsset = {
  contractId: nativeContractId(),
  identity: { kind: "NATIVE" },
  symbol: "XLM",
  issuer: null,
  decimals: 7,
  eventFormat: "SAC",
  assetString: "native",
  evidenceId: "synthetic-asset",
};
export const otherAnalysisAsset: AnalysisAsset = {
  ...nativeAnalysisAsset,
  contractId: CONTRACT,
  identity: { kind: "CONTRACT", contractId: CONTRACT },
  eventFormat: "SEP41",
  assetString: null,
  evidenceId: "synthetic-other-asset",
};
export function transferEvent(
  amount = 102500001n,
  from = SOURCE,
  to = RECIPIENT,
  contract = nativeContractId(),
  successful = true,
  topicsOverride?: xdr.ScVal[],
) {
  return new xdr.DiagnosticEvent({
    inSuccessfulContractCall: successful,
    event: new xdr.ContractEvent({
      ext: xdr.ExtensionPoint.v0(),
      contractId: new xdr.ContractId(StrKey.decodeContract(contract)),
      type: xdr.ContractEventType.contract,
      body: xdr.ContractEventBody.v0(
        new xdr.ContractEventV0({
          topics: topicsOverride ?? [
            xdr.ScVal.scvSymbol("transfer"),
            new Address(from).toScVal(),
            new Address(to).toScVal(),
            xdr.ScVal.scvString("native"),
          ],
          data: xdr.ScVal.scvI128(
            new xdr.Int128Parts({
              hi: amount >> 64n,
              lo: amount & ((1n << 64n) - 1n),
            }),
          ),
        }),
      ),
    }),
  });
}
export function accountChange(
  account: string,
  before = 100000000000n,
  after = 99999999999n,
) {
  const accountId = xdr.PublicKey.publicKeyTypeEd25519(
    StrKey.decodeEd25519PublicKey(account),
  );
  const entry = (balance: bigint) =>
    new xdr.LedgerEntry({
      lastModifiedLedgerSeq: 100,
      data: xdr.LedgerEntryData.account(
        new xdr.AccountEntry({
          accountId,
          balance,
          seqNum: 1n,
          numSubEntries: 0,
          inflationDest: null,
          flags: 0,
          homeDomain: "",
          thresholds: new xdr.Thresholds(new Uint8Array([1, 0, 0, 0])),
          signers: [],
          ext: xdr.AccountEntryExt.v0(),
        }),
      ),
      ext: xdr.LedgerEntryExt.v0(),
    });
  return {
    type: "updated",
    key: xdr.LedgerKey.account(new xdr.LedgerKeyAccount({ accountId })),
    before: entry(before),
    after: entry(after),
  };
}
export async function phase5Fixture() {
  const config = getStellarConfig(),
    reader = { ...phase4Reader(), authorizationMode: "RECORD" as const };
  reader.simulateTransaction.mockResolvedValue({
    ...simulationFixture(),
    events: [transferEvent()],
    stateChanges: [
      accountChange(SOURCE, 100000000000n, 99897499999n),
      accountChange(RECIPIENT, 100000000000n, 100102500001n),
    ],
  });
  const built = await buildTransfer(transferForm, config, reader);
  const response = await analyzeTransaction(
    { xdr: built.draft.unsignedXdr, network: "TESTNET" },
    config,
    reader,
  );
  return { config, reader, built, ...response };
}
