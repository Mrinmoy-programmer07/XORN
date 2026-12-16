import { z } from "zod";
import { BlockchainError } from "@/core/stellar/errors";

const encoded = z.string().min(1).max(90000);
const fee = z
  .string()
  .max(19)
  .regex(/^(0|[1-9][0-9]*)$/);
const base = z.object({
  latestLedger: z.number().int().positive().max(4294967295),
  events: z.array(encoded).max(128).optional(),
});
const response = z.union([
  base.extend({ error: z.string().min(1).max(4096) }),
  base.extend({
    error: z.undefined().optional(),
    transactionData: encoded,
    minResourceFee: fee,
    results: z
      .array(z.object({ auth: z.array(encoded).max(64), xdr: encoded }))
      .length(1),
    restorePreamble: z
      .object({ transactionData: encoded, minResourceFee: fee })
      .optional(),
    stateChanges: z.array(z.unknown()).max(128).optional(),
  }),
]);

/** Validate direct-invocation wire evidence before the SDK supplies defaults or drops fields. */
export function validateRawSimulation(input: unknown) {
  if (!response.safeParse(input).success)
    throw new BlockchainError(
      "INVALID_RPC_RESPONSE",
      "The simulation response contains missing or ambiguous invocation evidence.",
      true,
    );
}
