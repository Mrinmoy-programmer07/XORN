import "server-only";
import { retryRead } from "./read-retry";
import { Server } from "@stellar/stellar-sdk/rpc";
import type { Transaction, xdr } from "@stellar/stellar-sdk/base";
import type { StellarConfig } from "@/config/stellar";
import type { RpcReader } from "./client";
import { verifyTestnet } from "./network";
import { BlockchainError } from "./errors";
import { z } from "zod";
import { validateRawSimulation } from "@/core/simulation/response";
export interface SorobanReader extends RpcReader {
  authorizationMode?: "RECORD" | "UNKNOWN";
  getLedgerEntries(...keys: xdr.LedgerKey[]): Promise<unknown>;
  simulateTransaction(transaction: Transaction): Promise<unknown>;
}
export function assertTestnetConfig(config: StellarConfig) {
  verifyTestnet(config.passphrase);
  if (
    config.network !== "TESTNET" ||
    config.rpcUrl !== "https://soroban-testnet.stellar.org" ||
    config.horizonUrl !== "https://horizon-testnet.stellar.org"
  )
    throw new BlockchainError(
      "NETWORK_MISMATCH",
      "Only the configured official Testnet services are supported.",
    );
}
const readers = new Map<string, SorobanReader>();
export function createSorobanReader(config: StellarConfig): SorobanReader {
  assertTestnetConfig(config);
  const key = `${config.rpcUrl}:${config.timeoutMs}`;
  const cached = readers.get(key);
  if (cached) return cached;
  const server = new Server(config.rpcUrl, {
    allowHttp: false,
    timeout: config.timeoutMs,
  });
  server.httpClient.defaults.maxRedirects = 0;
  server.httpClient.defaults.maxContentLength = 2 * 1024 * 1024;
  // The public SDK parser coalesces absent xdr/auth and multiple results, and
  // discards empty restore preambles. Check the wire result before that happens.
  server.httpClient.interceptors.response.use((response) => {
    const config = response.config as { data: unknown };
    const request: unknown =
      typeof config.data === "string" ? JSON.parse(config.data) : config.data;
    if (
      z.object({ method: z.literal("simulateTransaction") }).safeParse(request)
        .success
    ) {
      const envelope = z
        .object({
          result: z.unknown().optional(),
          error: z.unknown().optional(),
        })
        .parse(response.data);
      if (envelope.error === undefined) validateRawSimulation(envelope.result);
    }
    return response;
  });
  const reader: SorobanReader = {
    authorizationMode: "RECORD",
    getNetwork: () => retryRead(() => server.getNetwork(), config.timeoutMs),
    getAccount: (address) =>
      retryRead(() => server.getAccount(address), config.timeoutMs),
    getHealth: () => retryRead(() => server.getHealth(), config.timeoutMs),
    getLatestLedger: () =>
      retryRead(() => server.getLatestLedger(), config.timeoutMs),
    getLedgerEntries: (...keys) =>
      retryRead(() => server.getLedgerEntries(...keys), config.timeoutMs),
    simulateTransaction: (transaction) =>
      server.simulateTransaction(transaction, undefined, "record"),
  };
  // Bound retained SDK clients even under repeated runtime configuration changes.
  if (readers.size >= 8) readers.clear();
  readers.set(key, reader);
  return reader;
}
