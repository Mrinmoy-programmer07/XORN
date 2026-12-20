import "server-only";
import {
  Address,
  Contract,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk/base";
import { z } from "zod";
import { getStellarConfig, type StellarConfig } from "@/config/stellar";
import { getRegistryConfig } from "@/config/registry";
import { createStellarClient, boundedRequest } from "@/core/stellar/client";
import {
  createSorobanReader,
  assertTestnetConfig,
  type SorobanReader,
} from "@/core/stellar/soroban";
import { checkXdrResources } from "@/core/stellar/resource-limits";
import {
  registryInfoSchema,
  registryLimitations,
  registryRecordSchema,
  registryVerifyInput,
  registryVerifyResult,
} from "./contracts";

type RegistryConfig = { contractId: string; wasmHash: string } | null;
type Options = {
  config?: StellarConfig;
  reader?: SorobanReader;
  registry?: RegistryConfig;
  clock?: () => Date;
};
export function registryRecordKey(
  contract: string,
  author: string,
  fingerprint: string,
) {
  return xdr.LedgerKey.contractData(
    new xdr.LedgerKeyContractData({
      contract: new Address(contract).toScAddress(),
      key: xdr.ScVal.scvVec([
        xdr.ScVal.scvSymbol("Review"),
        new Address(author).toScVal(),
        xdr.ScVal.scvBytes(Buffer.from(fingerprint, "hex")),
      ]),
      durability: xdr.ContractDataDurability.persistent,
    }),
  );
}
/** Fixed-schema ledger reads only: no invocation, simulation, wallet, preparation or write. */
export function createRegistryClient(options: Options = {}) {
  const config = options.config ?? getStellarConfig();
  assertTestnetConfig(config);
  const reader = options.reader ?? createSorobanReader(config);
  const now = options.clock ?? (() => new Date());
  async function lookup(key: xdr.LedgerKey) {
    if (key.type !== "contractData")
      throw new Error("Unsupported registry key");
    const response = z
      .object({
        latestLedger: z.number().int().positive().max(4294967295),
        entries: z
          .array(
            z.object({
              key: z.custom<xdr.LedgerKey>(xdr.LedgerKey.is),
              val: z.custom<xdr.LedgerEntryData>(xdr.LedgerEntryData.is),
            }),
          )
          .max(1),
      })
      .parse(
        await boundedRequest(
          () => reader.getLedgerEntries(key),
          config.timeoutMs,
        ),
      );
    const entry = response.entries[0];
    if (entry) {
      checkXdrResources(entry, { depth: 32, nodes: 4096, bytes: 65536 });
      if (
        entry.key.toXdr("base64") !== key.toXdr("base64") ||
        entry.val.type !== "contractData" ||
        entry.val.contractData.contract.toXdr("base64") !==
          key.contractData.contract.toXdr("base64") ||
        entry.val.contractData.key.toXdr("base64") !==
          key.contractData.key.toXdr("base64") ||
        entry.val.contractData.durability.name !==
          key.contractData.durability.name
      )
        throw new Error("Registry identity mismatch");
    }
    return { entry, ledger: response.latestLedger };
  }
  async function info() {
    const base = {
      name: "XORN Security Attestation Registry" as const,
      network: "TESTNET" as const,
      contractId: null as string | null,
      availability: "NOT_CONFIGURED" as
        "NOT_CONFIGURED" | "AVAILABLE" | "UNAVAILABLE",
      version: null as 1 | null,
      wasmHash: null as string | null,
      ledger: null as number | null,
      verifiedAt: now().toISOString(),
      explorerUrl: null as string | null,
      limitations: registryLimitations,
    };
    // Misconfiguration must surface as an error, never as a transient outage.
    const registry =
      options.registry === undefined ? getRegistryConfig() : options.registry;
    if (!registry) return registryInfoSchema.parse(base);
    base.contractId = registry.contractId;
    base.availability = "UNAVAILABLE";
    try {
      await createStellarClient(config, reader).getNetwork();
      const { entry, ledger } = await lookup(
        new Contract(registry.contractId).getFootprint(),
      );
      if (
        !entry ||
        entry.val.type !== "contractData" ||
        entry.val.contractData.val.type !== "scvContractInstance"
      )
        throw new Error("Registry unavailable");
      const instance = entry.val.contractData.val.instance;
      if (
        instance.executable.type !== "contractExecutableWasm" ||
        Buffer.from(instance.executable.wasmHash.toBytes()).toString("hex") !==
          registry.wasmHash
      )
        throw new Error("Registry code mismatch");
      const schemaKey = xdr.ScVal.scvVec([xdr.ScVal.scvSymbol("Schema")]).toXdr(
        "base64",
      );
      const schemas = (instance.storage ?? []).filter(
        (row) => row.key.toXdr("base64") === schemaKey,
      );
      if (
        schemas.length !== 1 ||
        schemas[0]!.val.type !== "scvU32" ||
        schemas[0]!.val.u32 !== 1
      )
        throw new Error("Registry schema mismatch");
      return registryInfoSchema.parse({
        ...base,
        availability: "AVAILABLE",
        version: 1,
        wasmHash: registry.wasmHash,
        ledger,
        explorerUrl: `https://stellar.expert/explorer/testnet/contract/${registry.contractId}`,
      });
    } catch {
      return registryInfoSchema.parse({ ...base, availability: "UNAVAILABLE" });
    }
  }
  async function getReview(input: unknown) {
    const request = registryVerifyInput.parse(input);
    const registry = await info();
    if (registry.availability !== "AVAILABLE")
      return registryVerifyResult.parse({
        registry,
        status: registry.availability,
        exists: null,
        record: null,
      });
    try {
      const { entry, ledger } = await lookup(
        registryRecordKey(
          registry.contractId!,
          request.author,
          request.fingerprint,
        ),
      );
      if (ledger < registry.ledger!) throw new Error("Stale registry evidence");
      if (!entry)
        return registryVerifyResult.parse({
          registry,
          status: "ABSENT_OR_ARCHIVED",
          exists: null,
          record: null,
        });
      if (entry.val.type !== "contractData")
        throw new Error("Invalid registry entry");
      const value = entry.val.contractData.val;
      if (value.type !== "scvMap" || !value.map || value.map.length !== 5)
        throw new Error("Invalid record");
      const values = new Map(
        value.map.map((row) => {
          if (row.key.type !== "scvSymbol")
            throw new Error("Invalid record key");
          return [row.key.sym.toString(), row.val] as const;
        }),
      );
      if (
        values.size !== 5 ||
        values.get("author")?.type !== "scvAddress" ||
        values.get("fingerprint")?.type !== "scvBytes" ||
        values.get("ledger")?.type !== "scvU32" ||
        values.get("timestamp")?.type !== "scvU64" ||
        values.get("schema_version")?.type !== "scvU32"
      )
        throw new Error("Invalid record fields");
      const record = registryRecordSchema.parse({
        author: scValToNative(values.get("author")!),
        fingerprint: Buffer.from(
          scValToNative(values.get("fingerprint")!),
        ).toString("hex"),
        ledger: scValToNative(values.get("ledger")!),
        timestamp: String(scValToNative(values.get("timestamp")!)),
        schemaVersion: scValToNative(values.get("schema_version")!),
      });
      if (
        record.author !== request.author ||
        record.fingerprint !== request.fingerprint ||
        record.ledger > ledger
      )
        throw new Error("Mismatched registry record");
      return registryVerifyResult.parse({
        registry,
        status: "REGISTERED",
        exists: true,
        record,
      });
    } catch {
      return registryVerifyResult.parse({
        registry,
        status: "UNAVAILABLE",
        exists: null,
        record: null,
      });
    }
  }
  return {
    info,
    getReview,
    verifyReview: getReview,
    getVersion: async () => (await info()).version,
  };
}
