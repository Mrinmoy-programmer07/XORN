import { z } from "zod";

// Server-owned endpoint allowlist: request inputs cannot select destinations.
const rpcEndpoint = z.literal("https://soroban-testnet.stellar.org");
const horizonEndpoint = z.literal("https://horizon-testnet.stellar.org");
export const environmentSchema = z.object({
  XORN_NETWORK: z.literal("TESTNET").default("TESTNET"),
  STELLAR_RPC_URL: rpcEndpoint.default("https://soroban-testnet.stellar.org"),
  STELLAR_HORIZON_URL: horizonEndpoint.default(
    "https://horizon-testnet.stellar.org",
  ),
  STELLAR_REQUEST_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(100)
    .max(30000)
    .default(8000),
  STELLAR_MAX_XDR_BYTES: z.coerce
    .number()
    .int()
    .min(1024)
    .max(65536)
    .default(65536),
});

export function parseEnvironment(input: Record<string, unknown>) {
  const parsed = environmentSchema.safeParse(input);
  if (!parsed.success) {
    // Do not include provided values: future configuration may contain secrets.
    throw new Error(
      "Invalid XORN environment: XORN_NETWORK must be TESTNET; Stellar endpoints and resource limits must match the supported configuration.",
    );
  }
  return parsed.data;
}

export function getEnvironment() {
  return parseEnvironment({
    XORN_NETWORK: process.env.XORN_NETWORK,
    STELLAR_RPC_URL: process.env.STELLAR_RPC_URL,
    STELLAR_HORIZON_URL: process.env.STELLAR_HORIZON_URL,
    STELLAR_REQUEST_TIMEOUT_MS: process.env.STELLAR_REQUEST_TIMEOUT_MS,
    STELLAR_MAX_XDR_BYTES: process.env.STELLAR_MAX_XDR_BYTES,
  });
}
