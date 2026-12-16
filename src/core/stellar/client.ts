import "server-only";
import { Server } from "@stellar/stellar-sdk/rpc";
import { Account } from "@stellar/stellar-sdk/base";
import { z } from "zod";
import type { StellarConfig } from "../../config/stellar";
import { BlockchainError, safeBlockchainError } from "./errors";
import { requireStandardAccount } from "./address";
import {
  networkInfoSchema,
  ledgerInfoSchema,
  validateResponse,
  verifyTestnet,
} from "./network";

export interface RpcReader {
  getHealth(): Promise<unknown>;
  getNetwork(): Promise<unknown>;
  getLatestLedger(): Promise<unknown>;
  getAccount(address: string): Promise<unknown>;
}
export async function boundedRequest<T>(
  request: () => Promise<T>,
  timeoutMs: number,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      request(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () =>
            reject(
              new BlockchainError(
                "RPC_TIMEOUT",
                "The blockchain request timed out.",
                true,
              ),
            ),
          timeoutMs,
        );
      }),
    ]);
  } catch (error) {
    if (error instanceof BlockchainError) throw error;
    // SDK Fetch adapter timeout errors have a plain Error message, unlike Axios.
    if (
      error instanceof Error &&
      (error.name === "TimeoutError" ||
        /^timeout of [0-9]+ms exceeded$/.test(error.message))
    )
      throw new BlockchainError(
        "RPC_TIMEOUT",
        "The blockchain request timed out.",
        true,
      );
    if (
      error instanceof SyntaxError ||
      (error instanceof TypeError && error.message !== "fetch failed") ||
      (error instanceof Error &&
        /^(XDR|invalid XDR|maxContentLength|Invalid UTF-8)/i.test(
          error.message,
        ))
    )
      throw new BlockchainError(
        "INVALID_RPC_RESPONSE",
        "The blockchain service returned an invalid or oversized response.",
      );
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      ["ETIMEDOUT", "ECONNABORTED"].includes(String(error.code))
    )
      throw new BlockchainError(
        "RPC_TIMEOUT",
        "The blockchain request timed out.",
        true,
      );
    throw safeBlockchainError(error);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
export function createRpcReader(config: StellarConfig): RpcReader {
  const server = new Server(config.rpcUrl, {
    allowHttp: false,
    timeout: config.timeoutMs,
  });
  server.httpClient.defaults.maxRedirects = 0;
  server.httpClient.defaults.maxContentLength = 2 * 1024 * 1024;
  // Expose read-only methods, never the SDK simulation/submission surface.
  return {
    getHealth: () => server.getHealth(),
    getNetwork: () => server.getNetwork(),
    getLatestLedger: () => server.getLatestLedger(),
    getAccount: (address) => server.getAccount(address),
  };
}
export function createStellarClient(
  config: StellarConfig,
  reader = createRpcReader(config),
) {
  const call = <T>(request: () => Promise<T>) =>
    boundedRequest(request, config.timeoutMs);
  async function getNetwork() {
    const info = validateResponse(
      networkInfoSchema,
      await call(() => reader.getNetwork()),
    );
    verifyTestnet(info.passphrase);
    return info;
  }
  async function getLatestLedger() {
    await getNetwork();
    return validateResponse(
      ledgerInfoSchema,
      await call(() => reader.getLatestLedger()),
    );
  }
  async function getAccount(address: string) {
    requireStandardAccount(address);
    await getNetwork();
    const value = await call(async () => {
      try {
        return await reader.getAccount(address);
      } catch (error) {
        if (
          error instanceof Error &&
          error.message === `Account not found: ${address}`
        )
          throw new BlockchainError(
            "ACCOUNT_NOT_FOUND",
            "The public account was not found on Testnet.",
          );
        throw error;
      }
    });
    if (
      !(value instanceof Account) ||
      value.accountId() !== address ||
      !/^[0-9]+$/.test(value.sequenceNumber()) ||
      BigInt(value.sequenceNumber()) > (1n << 63n) - 1n
    )
      throw new BlockchainError(
        "INVALID_RPC_RESPONSE",
        "The service returned invalid account information.",
      );
    return { address, sequence: value.sequenceNumber() };
  }
  async function health() {
    let networkVerified = false;
    let rpcStatus: "HEALTHY" | "UNHEALTHY" | "UNAVAILABLE" = "UNAVAILABLE";
    let latestLedger: z.infer<typeof ledgerInfoSchema> | null = null;
    try {
      await getNetwork();
      networkVerified = true;
      const info = validateResponse(
        z.object({
          status: z.string(),
          latestLedger: z.number().int().nonnegative(),
          oldestLedger: z.number().int().nonnegative(),
          ledgerRetentionWindow: z.number().int().positive(),
        }),
        await call(() => reader.getHealth()),
      );
      if (info.status !== "healthy") {
        rpcStatus = "UNHEALTHY";
        throw new BlockchainError(
          "RPC_UNHEALTHY",
          "The Stellar RPC node reports unhealthy status.",
          true,
        );
      }
      rpcStatus = "HEALTHY";
      latestLedger = validateResponse(
        ledgerInfoSchema,
        await call(() => reader.getLatestLedger()),
      );
      return {
        network: config.network,
        rpcStatus,
        networkVerified,
        latestLedger,
        timestamp: new Date().toISOString(),
        error: null,
      };
    } catch (error) {
      return {
        network: config.network,
        rpcStatus,
        networkVerified,
        latestLedger,
        timestamp: new Date().toISOString(),
        error: safeBlockchainError(error).toJSON(),
      };
    }
  }
  return { getNetwork, getLatestLedger, getAccount, health };
}
