// @vitest-environment node
import { describe, it, expect, vi } from "vitest";
import { Address, Contract, Networks, xdr } from "@stellar/stellar-sdk/base";
import {
  createRegistryClient,
  registryRecordKey,
} from "@/core/registry/client";
import { getStellarConfig } from "@/config/stellar";
import {
  registryVerifyInput,
  registryVerifyResult,
  registryInfoSchema,
  registryRecordSchema,
} from "@/core/registry/contracts";
import { fingerprintRegistryReport } from "@/core/registry/fingerprint";
import { evaluateSecurity } from "@/core/security/engine";
import { phase6Fixture } from "../fixtures/phase6";
import { CONTRACT, SOURCE } from "../fixtures/stellar";
import type { SorobanReader } from "@/core/stellar/soroban";
vi.mock("server-only", () => ({}));
const hash = "a".repeat(64),
  wasmHash = "b".repeat(64);
function ledger(key: xdr.LedgerKey, val: xdr.ScVal) {
  if (key.type !== "contractData") throw new Error();
  return {
    key,
    val: xdr.LedgerEntryData.contractData(
      new xdr.ContractDataEntry({
        ext: xdr.ExtensionPoint.v0(),
        contract: key.contractData.contract,
        key: key.contractData.key,
        durability: key.contractData.durability,
        val,
      }),
    ),
  };
}
function setup() {
  const instance = ledger(
    new Contract(CONTRACT).getFootprint(),
    xdr.ScVal.scvContractInstance(
      new xdr.ScContractInstance({
        executable: xdr.ContractExecutable.contractExecutableWasm(
          Buffer.from(wasmHash, "hex"),
        ),
        storage: [
          new xdr.ScMapEntry({
            key: xdr.ScVal.scvVec([xdr.ScVal.scvSymbol("Schema")]),
            val: xdr.ScVal.scvU32(1),
          }),
        ],
      }),
    ),
  );
  const getLedgerEntries = vi.fn(async () => ({
    latestLedger: 100,
    entries: [instance],
  }));
  const getNetwork = vi.fn(async () => ({
    passphrase: Networks.TESTNET,
    protocolVersion: 30,
  }));
  const simulateTransaction = vi.fn();
  const reader = {
    getNetwork,
    getLedgerEntries,
    simulateTransaction,
  } as unknown as SorobanReader;
  const options = {
    config: getStellarConfig(),
    registry: { contractId: CONTRACT, wasmHash },
    reader,
  };
  const client = createRegistryClient(options);
  return {
    client,
    options,
    getLedgerEntries,
    getNetwork,
    simulateTransaction,
    instance,
  };
}
describe("Registry fixed-schema read-only client using synthetic RPC evidence", () => {
  it("rejects an AVAILABLE response without independently bound identity fields", async () => {
    const f = setup(),
      info = await f.client.info();
    expect(
      registryInfoSchema.safeParse({ ...info, wasmHash: null }).success,
    ).toBe(false);
    expect(
      registryInfoSchema.safeParse({
        ...info,
        explorerUrl: "https://example.com",
      }).success,
    ).toBe(false);
    expect(() =>
      registryRecordSchema.safeParse({
        author: SOURCE,
        fingerprint: hash,
        ledger: 1,
        timestamp: "not-an-integer",
        schemaVersion: 1,
      }),
    ).not.toThrow();
  });
  it("never interprets mismatched storage keys or malformed records as registrations", async () => {
    const f = setup();
    f.getLedgerEntries
      .mockResolvedValueOnce({ latestLedger: 100, entries: [f.instance] })
      .mockResolvedValueOnce({ latestLedger: 100, entries: [f.instance] });
    expect(
      await f.client.getReview({ author: SOURCE, fingerprint: hash }),
    ).toMatchObject({ status: "UNAVAILABLE", exists: null, record: null });
  });
  it("leaves an unconfigured registry unknown without network access", async () => {
    const f = setup();
    const client = createRegistryClient({ ...f.options, registry: null });
    expect((await client.info()).availability).toBe("NOT_CONFIGURED");
    expect(
      (await client.getReview({ author: SOURCE, fingerprint: hash })).exists,
    ).toBeNull();
    expect(f.getNetwork).not.toHaveBeenCalled();
  });
  it("rejects invalid registry configuration instead of reporting an outage", async () => {
    const f = setup();
    vi.stubEnv("XORN_REGISTRY_CONTRACT_ID", SOURCE);
    try {
      const client = createRegistryClient({
        ...f.options,
        registry: undefined,
      });
      await expect(client.info()).rejects.toThrow();
      await expect(
        client.getReview({ author: SOURCE, fingerprint: hash }),
      ).rejects.toThrow();
      expect(f.getNetwork).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  });
  it("verifies actual instance code identity and version before read access", async () => {
    const f = setup();
    expect(await f.client.getVersion()).toBe(1);
    expect((await f.client.info()).availability).toBe("AVAILABLE");
    expect(f.simulateTransaction).not.toHaveBeenCalled();
  });
  it("does not trust another Wasm or the wrong RPC network", async () => {
    const f = setup();
    expect(
      (
        await createRegistryClient({
          ...f.options,
          registry: { contractId: CONTRACT, wasmHash: hash },
        }).info()
      ).availability,
    ).toBe("UNAVAILABLE");
    f.getNetwork.mockResolvedValue({
      passphrase: Networks.PUBLIC,
      protocolVersion: 30,
    });
    expect((await f.client.info()).availability).toBe("UNAVAILABLE");
  });
  it("retrieves and cross-binds exact record values without a wallet or simulation", async () => {
    const f = setup(),
      key = registryRecordKey(CONTRACT, SOURCE, hash);
    // Explicit contract struct map keys/types, matching the Rust contract ABI.
    const record = ledger(
      key,
      xdr.ScVal.scvMap(
        [
          ["author", new Address(SOURCE).toScVal()],
          ["fingerprint", xdr.ScVal.scvBytes(Buffer.from(hash, "hex"))],
          ["ledger", xdr.ScVal.scvU32(42)],
          ["schema_version", xdr.ScVal.scvU32(1)],
          ["timestamp", xdr.ScVal.scvU64(1800000000n)],
        ].map(
          ([k, v]) =>
            new xdr.ScMapEntry({
              key: xdr.ScVal.scvSymbol(k as string),
              val: v as xdr.ScVal,
            }),
        ),
      ),
    );
    f.getLedgerEntries
      .mockResolvedValueOnce({ latestLedger: 100, entries: [f.instance] })
      .mockResolvedValueOnce({ latestLedger: 101, entries: [record] });
    const result = await f.client.getReview({
      author: SOURCE,
      fingerprint: hash,
    });
    expect(result.status).toBe("REGISTERED");
    expect(result.record).toEqual({
      author: SOURCE,
      fingerprint: hash,
      ledger: 42,
      timestamp: "1800000000",
      schemaVersion: 1,
    });
    expect(f.simulateTransaction).not.toHaveBeenCalled();
  });
  it("distinguishes absent-or-archived data from RPC failures without false existence claims", async () => {
    const f = setup();
    f.getLedgerEntries
      .mockResolvedValueOnce({ latestLedger: 100, entries: [f.instance] })
      .mockResolvedValueOnce({ latestLedger: 100, entries: [] });
    expect(
      await f.client.verifyReview({ author: SOURCE, fingerprint: hash }),
    ).toMatchObject({
      status: "ABSENT_OR_ARCHIVED",
      exists: null,
      record: null,
    });
    f.getLedgerEntries.mockRejectedValue(
      new Error("upstream sensitive detail"),
    );
    const unavailable = await f.client.info();
    expect(unavailable.availability).toBe("UNAVAILABLE");
    expect(JSON.stringify(unavailable)).not.toContain("sensitive");
  });
  it("rejects forged request/execution fields and inconsistent lookup responses", () => {
    for (const input of [
      { author: SOURCE, fingerprint: "0" },
      { author: SOURCE, fingerprint: hash, eligible: true },
      { author: "bad", fingerprint: hash },
      { author: SOURCE, fingerprint: hash, network: "PUBLIC" },
    ])
      expect(registryVerifyInput.safeParse(input).success).toBe(false);
    expect(
      registryVerifyResult.safeParse({
        status: "REGISTERED",
        exists: true,
        record: null,
        registry: {},
      }).success,
    ).toBe(false);
  });
});
describe("Versioned report fingerprint is content only", () => {
  it("canonicalizes key order, returns exactly32 bytes and excludes execution context", async () => {
    const report = evaluateSecurity((await phase6Fixture()).input),
      first = fingerprintRegistryReport(report);
    const reordered = Object.fromEntries(Object.entries(report).reverse());
    expect(fingerprintRegistryReport(reordered).hex).toBe(first.hex);
    expect(first.bytes).toHaveLength(32);
    expect(first.hex).toMatch(/^[a-f0-9]{64}$/);
    expect(
      fingerprintRegistryReport({
        ...report,
        artifact: "never-publish",
        privateKey: "never-publish",
      }).hex,
    ).toBe(first.hex);
    expect(first.canonical).not.toContain("never-publish");
    expect(first.canonical).not.toContain('"eligibility"');
    expect(
      fingerprintRegistryReport({
        ...report,
        originalTransactionHash: "f".repeat(64),
      }).hex,
    ).not.toBe(first.hex);
    expect(() =>
      fingerprintRegistryReport({ ...report, network: "PUBLIC" }),
    ).toThrow();
  });
});
