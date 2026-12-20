// @vitest-environment node
import { it, expect, vi } from "vitest";
import { createRegistryClient } from "@/core/registry/client";
import { nativeContractId } from "@/core/transactions/input";
import manifest from "../../contracts/xorn-registry/deployments/testnet.json";
import { getStellarConfig } from "@/config/stellar";
import { createSorobanReader } from "@/core/stellar/soroban";
import { verifyNativeAsset } from "@/core/stellar/assets";
import { Server } from "@stellar/stellar-sdk/rpc";
import {
  Account,
  Address,
  Contract,
  Networks,
  TransactionBuilder,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk/base";
import { createHash } from "node:crypto";
vi.mock("server-only", () => ({}));
import {
  registryInfoSchema,
  registryVerifyResult,
} from "@/core/registry/contracts";
const base = process.env.XORN_TEST_BASE_URL ?? "http://localhost:3000";
const enabled =
  process.env.XORN_REGISTRY_LIVE === "1" &&
  !!process.env.XORN_REGISTRY_CONTRACT_ID;
it.skipIf(process.env.XORN_REGISTRY_PROBE !== "1")(
  "simulates registry registration and public reads without committing a record",
  async () => {
    const config = getStellarConfig();
    const rpc = new Server(config.rpcUrl, {
      allowHttp: false,
      timeout: config.timeoutMs,
    });
    rpc.httpClient.defaults.maxRedirects = 0;
    rpc.httpClient.defaults.maxContentLength = 2097152;
    expect((await rpc.getNetwork()).passphrase).toBe(Networks.TESTNET);
    const source = manifest.deployerPublicAddress!;
    const account = await rpc.getAccount(source);
    const fingerprint = createHash("sha256")
      .update(`XORN simulation-only registry probe ${new Date().toISOString()}`)
      .digest();
    const args = [
      new Address(source).toScVal(),
      xdr.ScVal.scvBytes(fingerprint),
    ];
    async function simulate(fn: string) {
      const transaction = new TransactionBuilder(
        new Account(source, account.sequenceNumber()),
        { fee: "100", networkPassphrase: Networks.TESTNET },
      )
        .addOperation(new Contract(manifest.contractId!).call(fn, ...args))
        .setTimeout(60)
        .build();
      expect(transaction.signatures).toHaveLength(0);
      const response = await rpc.simulateTransaction(
        transaction,
        undefined,
        "record",
      );
      if (
        "error" in response ||
        !("result" in response) ||
        !response.result ||
        "restorePreamble" in response
      )
        throw new Error(
          "Registry simulation did not return unconditional success",
        );
      return {
        value: scValToNative(response.result.retval),
        auth: response.result.auth,
        ledger: response.latestLedger,
      };
    }
    expect((await simulate("get_review")).value).toBeNull();
    expect((await simulate("verify_review")).value).toBe(false);
    const registered = await simulate("register_review");
    expect(registered.value.author).toBe(source);
    expect(Buffer.from(registered.value.fingerprint).equals(fingerprint)).toBe(
      true,
    );
    expect(registered.value.schema_version).toBe(1);
    expect(registered.value.ledger).toBe(registered.ledger);
    expect(registered.auth).toHaveLength(1);
    expect(registered.auth[0]!.credentials.type).toBe(
      "sorobanCredentialsSourceAccount",
    );
    expect((await simulate("verify_review")).value).toBe(false);
    process.stdout.write(
      JSON.stringify({
        event: "registry_simulation_probe",
        network: "TESTNET",
        contractId: manifest.contractId,
        ledger: registered.ledger,
        mode: "SIMULATION_ONLY",
        signed: false,
        submitted: false,
        registrationCommitted: false,
      }) + "\n",
    );
  },
);
it.skipIf(process.env.XORN_REGISTRY_LIVE !== "1")(
  "rejects the real native SAC as a registry on verified Testnet",
  async () => {
    const config = getStellarConfig(),
      reader = createSorobanReader(config);
    const asset = await verifyNativeAsset(config, reader);
    expect(asset.verification).toBe("VERIFIED");
    const result = await createRegistryClient({
      config,
      reader,
      registry: {
        contractId: nativeContractId(),
        wasmHash: manifest.wasmSha256!,
      },
    }).info();
    expect(result.availability).toBe("UNAVAILABLE");
    expect(result.version).toBeNull();
  },
);
it.skipIf(!enabled)(
  "verifies configured registry identity/version against real Testnet state",
  async () => {
    const response = await fetch(`${base}/api/registry/info`);
    expect(response.status).toBe(200);
    const info = registryInfoSchema.parse((await response.json()).data);
    expect(info.availability).toBe("AVAILABLE");
    expect(info.network).toBe("TESTNET");
    expect(info.contractId).toBe(process.env.XORN_REGISTRY_CONTRACT_ID);
    expect(info.version).toBe(1);
  },
);
it.skipIf(
  !enabled ||
    !process.env.XORN_REGISTRY_TEST_AUTHOR ||
    !process.env.XORN_REGISTRY_TEST_FINGERPRINT,
)("retrieves a genuinely registered public demonstration pair", async () => {
  const response = await fetch(`${base}/api/registry/verify`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      author: process.env.XORN_REGISTRY_TEST_AUTHOR,
      fingerprint: process.env.XORN_REGISTRY_TEST_FINGERPRINT,
    }),
  });
  expect(response.status).toBe(200);
  const value = registryVerifyResult.parse((await response.json()).data);
  expect(value.status).toBe("REGISTERED");
  expect(value.record?.author).toBe(process.env.XORN_REGISTRY_TEST_AUTHOR);
  expect(value.record?.fingerprint).toBe(
    process.env.XORN_REGISTRY_TEST_FINGERPRINT,
  );
});
