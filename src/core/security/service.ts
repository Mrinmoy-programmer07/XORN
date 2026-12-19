import "server-only";
import { z } from "zod";
import type { StellarConfig } from "@/config/stellar";
import { Networks } from "@stellar/stellar-sdk/base";
import { analyzeTransaction } from "@/core/analysis/service";
import {
  createSorobanReader,
  assertTestnetConfig,
  type SorobanReader,
} from "@/core/stellar/soroban";
import { createStellarClient } from "@/core/stellar/client";
import {
  simulateInputSchema,
  publicAccountSchema,
} from "@/core/transactions/input";
import { securityResponseSchema } from "@/core/security";
import { securityIntentSchema } from "./intent";
import { policyInputSchema } from "./policy";
import { evaluateSecurity } from "./engine";
export const securityInputSchema = simulateInputSchema
  .extend({
    intent: securityIntentSchema.optional(),
    policy: policyInputSchema.optional(),
    reviewedAccount: publicAccountSchema.optional(),
    wallet: z
      .strictObject({
        account: publicAccountSchema,
        passphrase: z.literal(Networks.TESTNET),
      })
      .optional(),
  })
  .strict();
export async function analyzeSecurity(
  input: unknown,
  config: StellarConfig,
  reader: SorobanReader = createSorobanReader(config),
  clock: () => Date = () => new Date(),
) {
  const request = securityInputSchema.parse(input);
  assertTestnetConfig(config);
  const intelligence = await analyzeTransaction(
    {
      xdr: request.xdr,
      network: request.network,
      reviewedAccount: request.reviewedAccount,
    },
    config,
    reader,
    clock,
  );
  let latestLedger: number | null = null,
    ledgerCloseTime: string | null = null,
    rpcVerified = false;
  try {
    const latest = await createStellarClient(config, reader).getLatestLedger();
    latestLedger = latest.sequence;
    ledgerCloseTime = latest.closeTime;
    rpcVerified = true;
  } catch {
    /* Missing fresh identity/ledger evidence remains blocking. */
  }
  const security = evaluateSecurity({
    originalXdr: request.xdr,
    intelligence,
    intent: request.intent,
    policy: request.policy,
    wallet: request.wallet,
    now: clock(),
    latestLedger,
    ledgerCloseTime,
    rpcVerified,
  });
  return securityResponseSchema.parse({ intelligence, security });
}
