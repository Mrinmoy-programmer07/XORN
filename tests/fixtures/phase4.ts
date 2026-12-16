import { vi } from "vitest";
import {
  Account,
  Address,
  Contract,
  Networks,
  SorobanDataBuilder,
  StrKey,
  nativeToScVal,
  xdr,
} from "@stellar/stellar-sdk/base";
import { parseRawSimulation } from "@stellar/stellar-sdk/rpc";
import { nativeContractId, NATIVE_ASSET_ID } from "@/core/transactions/input";
import { SOURCE, RECIPIENT } from "./stellar";
// All data here is synthetic, SDK-built offline evidence. Never broadcast or fund these identities.
export const transferForm = {
  network: "TESTNET" as const,
  sourceAccount: SOURCE,
  recipient: RECIPIENT,
  assetId: NATIVE_ASSET_ID as typeof NATIVE_ASSET_ID,
  amount: "10.2500001",
};
export function assetLedger(decimals = 7) {
  const contract = nativeContractId();
  const metadata = xdr.ScVal.scvMap([
    new xdr.ScMapEntry({
      key: xdr.ScVal.scvSymbol("decimal"),
      val: xdr.ScVal.scvU32(decimals),
    }),
    new xdr.ScMapEntry({
      key: xdr.ScVal.scvSymbol("name"),
      val: xdr.ScVal.scvString("native"),
    }),
    new xdr.ScMapEntry({
      key: xdr.ScVal.scvSymbol("symbol"),
      val: xdr.ScVal.scvString("native"),
    }),
  ]);
  const val = xdr.LedgerEntryData.contractData(
    new xdr.ContractDataEntry({
      ext: xdr.ExtensionPoint.v0(),
      contract: new Address(contract).toScAddress(),
      key: xdr.ScVal.scvLedgerKeyContractInstance(),
      durability: xdr.ContractDataDurability.persistent,
      val: xdr.ScVal.scvContractInstance(
        new xdr.ScContractInstance({
          executable: xdr.ContractExecutable.contractExecutableStellarAsset(),
          storage: [
            new xdr.ScMapEntry({
              key: xdr.ScVal.scvSymbol("METADATA"),
              val: metadata,
            }),
          ],
        }),
      ),
    }),
  );
  return {
    latestLedger: 100,
    entries: [{ key: new Contract(contract).getFootprint(), val }],
  };
}
export function simulationFixture() {
  const invoke = new Contract(nativeContractId()).call(
    "transfer",
    new Address(SOURCE).toScVal(),
    new Address(RECIPIENT).toScVal(),
    nativeToScVal(102500001n, { type: "i128" }),
  );
  if (
    invoke.body.type !== "invokeHostFunction" ||
    invoke.body.invokeHostFunctionOp.hostFunction.type !==
      "hostFunctionTypeInvokeContract"
  )
    throw new Error("fixture shape");
  const auth = new xdr.SorobanAuthorizationEntry({
    credentials: xdr.SorobanCredentials.sorobanCredentialsSourceAccount(),
    rootInvocation: new xdr.SorobanAuthorizedInvocation({
      function:
        xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
          invoke.body.invokeHostFunctionOp.hostFunction.invokeContract,
        ),
      subInvocations: [],
    }),
  });
  const event = new xdr.DiagnosticEvent({
    inSuccessfulContractCall: true,
    event: new xdr.ContractEvent({
      ext: xdr.ExtensionPoint.v0(),
      contractId: new xdr.ContractId(StrKey.decodeContract(nativeContractId())),
      type: xdr.ContractEventType.contract,
      body: xdr.ContractEventBody.v0(
        new xdr.ContractEventV0({
          topics: [xdr.ScVal.scvSymbol("synthetic")],
          data: nativeToScVal(900719925474099312345n, { type: "i128" }),
        }),
      ),
    }),
  });
  return parseRawSimulation({
    id: "offline-synthetic",
    latestLedger: 100,
    events: [event.toXdr("base64")],
    transactionData: new SorobanDataBuilder()
      .setResources(1000, 100, 100)
      .setResourceFee(0n)
      .build()
      .toXdr("base64"),
    minResourceFee: "1000",
    results: [
      {
        auth: [auth.toXdr("base64")],
        xdr: xdr.ScVal.scvVoid().toXdr("base64"),
      },
    ],
  });
}
export function phase4Reader() {
  return {
    getNetwork: vi
      .fn()
      .mockResolvedValue({ passphrase: Networks.TESTNET, protocolVersion: 30 }),
    getAccount: vi
      .fn()
      .mockResolvedValue(new Account(SOURCE, "9007199254740993")),
    getLedgerEntries: vi.fn().mockResolvedValue(assetLedger()),
    simulateTransaction: vi.fn().mockResolvedValue(simulationFixture()),
    getHealth: vi.fn(),
    getLatestLedger: vi.fn(),
  };
}
