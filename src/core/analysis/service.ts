import "server-only";
import type { StellarConfig } from "@/config/stellar";
import { simulateUnsigned } from "@/core/simulation/simulator";
import { decodeTransaction } from "@/core/stellar/decoder";
import {
  createSorobanReader,
  assertTestnetConfig,
  type SorobanReader,
} from "@/core/stellar/soroban";
import { buildIntelligenceReport } from "./intelligence";
import {
  publicAccountSchema,
  simulateInputSchema,
} from "@/core/transactions/input";
export const intelligenceInputSchema = simulateInputSchema
  .extend({ reviewedAccount: publicAccountSchema.optional() })
  .strict();
export async function analyzeTransaction(
  input: unknown,
  config: StellarConfig,
  reader: SorobanReader = createSorobanReader(config),
  clock: () => Date = () => new Date(),
) {
  const request = intelligenceInputSchema.parse(input);
  assertTestnetConfig(config);
  decodeTransaction(request.xdr, request.network, config.maxXdrBytes);
  const simulation = await simulateUnsigned(
    request.xdr,
    request.network,
    config,
    reader,
    clock,
  );
  return {
    simulation,
    report: buildIntelligenceReport(
      request.xdr,
      simulation,
      request.reviewedAccount,
      clock(),
    ),
  };
}
