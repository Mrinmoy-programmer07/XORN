import "server-only";
import {
  Address,
  Contract,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk/base";
import { z } from "zod";
import type { StellarConfig } from "@/config/stellar";
import { nativeContractId, NATIVE_ASSET_ID } from "@/core/transactions/input";
import { boundedRequest, createStellarClient } from "./client";
import {
  createSorobanReader,
  assertTestnetConfig,
  type SorobanReader,
} from "./soroban";
import { BlockchainError } from "./errors";
import { checkXdrResources } from "./resource-limits";
export interface SupportedAsset {
  id: string;
  network: "TESTNET";
  name: string;
  symbol: string;
  assetType: "STELLAR_ASSET_CONTRACT";
  contractId: string;
  issuer: null;
  decimals: 7;
  verification: "VERIFIED" | "UNAVAILABLE";
  support: "SUPPORTED" | "UNAVAILABLE";
  metadataSource: string;
  ledger: number | null;
  verifiedAt: string | null;
  rawMetadata: { name: string; symbol: string; decimal: number } | null;
  reason: string | null;
}
export function nativeAsset(): SupportedAsset {
  return {
    id: NATIVE_ASSET_ID,
    network: "TESTNET",
    name: "Native XLM via Stellar Asset Contract",
    symbol: "XLM",
    assetType: "STELLAR_ASSET_CONTRACT",
    contractId: nativeContractId(),
    issuer: null,
    decimals: 7,
    verification: "UNAVAILABLE",
    support: "UNAVAILABLE",
    metadataSource:
      "SDK Asset.native().contractId(Networks.TESTNET) plus RPC contract instance/executable/METADATA",
    ledger: null,
    verifiedAt: null,
    rawMetadata: null,
    reason: "Contract availability has not been verified.",
  };
}
export async function verifyNativeAsset(
  config: StellarConfig,
  reader: SorobanReader = createSorobanReader(config),
): Promise<SupportedAsset> {
  assertTestnetConfig(config);
  await createStellarClient(config, reader).getNetwork();
  const asset = nativeAsset(),
    key = new Contract(asset.contractId).getFootprint();
  const schema = z.object({
    latestLedger: z.number().int().positive().max(4294967295),
    entries: z
      .array(
        z.object({
          key: z.custom<xdr.LedgerKey>(xdr.LedgerKey.is),
          val: z.custom<xdr.LedgerEntryData>(xdr.LedgerEntryData.is),
        }),
      )
      .max(1),
  });
  const parsed = schema.safeParse(
    await boundedRequest(() => reader.getLedgerEntries(key), config.timeoutMs),
  );
  if (!parsed.success)
    throw new BlockchainError(
      "INVALID_RPC_RESPONSE",
      "The asset lookup returned invalid ledger evidence.",
    );
  const { entries, latestLedger } = parsed.data,
    entry = entries[0];
  if (!entry)
    throw new BlockchainError(
      "ASSET_CONTRACT_UNAVAILABLE",
      "The native XLM contract is absent or archived on Testnet.",
      true,
      undefined,
      "Retry later; XORN never deploys or restores contracts automatically.",
    );
  checkXdrResources(entry, { depth: 32, nodes: 4096, bytes: 65536 });
  if (
    entry.key.toXdr("base64") !== key.toXdr("base64") ||
    entry.val.type !== "contractData"
  )
    throw new BlockchainError(
      "INVALID_RPC_RESPONSE",
      "The contract identity did not match the requested asset.",
    );
  const data = entry.val.contractData;
  if (
    Address.fromScAddress(data.contract).toString() !== asset.contractId ||
    data.key.type !== "scvLedgerKeyContractInstance" ||
    data.val.type !== "scvContractInstance" ||
    data.val.instance.executable.type !== "contractExecutableStellarAsset"
  )
    throw new BlockchainError(
      "ASSET_CONTRACT_UNAVAILABLE",
      "The derived contract is not a verified Stellar Asset Contract.",
    );
  const metadata = (data.val.instance.storage ?? []).filter(
    (row) =>
      row.key.type === "scvSymbol" && row.key.sym.toString() === "METADATA",
  );
  const value = metadata[0]?.val;
  if (
    metadata.length !== 1 ||
    !value ||
    value.type !== "scvMap" ||
    value.map?.length !== 3 ||
    new Set(
      value.map.map((row) =>
        row.key.type === "scvSymbol" ? row.key.sym.toString() : "",
      ),
    ).size !== 3
  )
    throw new BlockchainError(
      "ASSET_CONTRACT_UNAVAILABLE",
      "Native asset metadata is missing or ambiguous.",
    );
  const native = z
    .strictObject({
      decimal: z.literal(7),
      name: z.literal("native"),
      symbol: z.literal("native"),
    })
    .safeParse(scValToNative(value));
  if (!native.success)
    throw new BlockchainError(
      "ASSET_CONTRACT_UNAVAILABLE",
      "Native XLM metadata could not be verified.",
    );
  return {
    ...asset,
    verification: "VERIFIED",
    support: "SUPPORTED",
    ledger: latestLedger,
    verifiedAt: new Date().toISOString(),
    rawMetadata: native.data,
    reason: null,
  };
}
