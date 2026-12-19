import "server-only";
import { Server } from "@stellar/stellar-sdk/rpc";
import type { Transaction } from "@stellar/stellar-sdk/base";
import type { StellarConfig } from "@/config/stellar";
import { assertTestnetConfig } from "@/core/stellar/soroban";
import { retryRead } from "@/core/stellar/read-retry";
export interface ExecutionRpc {
  getTransaction(hash: string): Promise<unknown>;
  sendTransaction(transaction: Transaction): Promise<unknown>;
}
const clients = new Map<string, ExecutionRpc>();
/** Deliberately separate from the read-only/simulation wrappers. Writes have no retries. */
export function createExecutionRpc(config: StellarConfig): ExecutionRpc {
  assertTestnetConfig(config);
  const key = `${config.rpcUrl}:${config.timeoutMs}`;
  const cached = clients.get(key);
  if (cached) return cached;
  const server = new Server(config.rpcUrl, {
    allowHttp: false,
    timeout: config.timeoutMs,
  });
  server.httpClient.defaults.maxRedirects = 0;
  server.httpClient.defaults.maxContentLength = 2 * 1024 * 1024;
  const client = {
    getTransaction: (hash: string) =>
      retryRead(() => server.getTransaction(hash), config.timeoutMs),
    sendTransaction: (tx: Transaction) => server.sendTransaction(tx),
  };
  if (clients.size >= 8) clients.clear();
  clients.set(key, client);
  return client;
}
