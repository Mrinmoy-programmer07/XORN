import "server-only";
import { Networks } from "@stellar/stellar-sdk/base";
import { getEnvironment } from "./env";

export function getStellarConfig() {
  const env = getEnvironment();
  return Object.freeze({
    network: env.XORN_NETWORK,
    displayName: "Stellar Testnet",
    passphrase: Networks.TESTNET,
    rpcUrl: env.STELLAR_RPC_URL,
    horizonUrl: env.STELLAR_HORIZON_URL,
    timeoutMs: env.STELLAR_REQUEST_TIMEOUT_MS,
    maxXdrBytes: env.STELLAR_MAX_XDR_BYTES,
  });
}
export type StellarConfig = ReturnType<typeof getStellarConfig>;
