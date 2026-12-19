// Generated from src/core/transactions/intent.ts. Run npm run sdk:sync; do not hand-edit.
// Schemas only: no security rules, RPC adapter, wallet or execution issuer.
import { transactionIntentSchema } from "./transaction.js";
import { z } from "zod";
export const intentSnapshotSchema = transactionIntentSchema.extend({
  schemaVersion: z.literal("1.1").optional(),
  expiresAt: z.iso.datetime().optional(),
  id: z.uuid(),
  createdAt: z.iso.datetime(),
  intendedAction: z.literal("TOKEN_TRANSFER"),
  expectedAmount: z
    .string()
    .max(19)
    .regex(/^[1-9][0-9]*$/),
  tokenDecimals: z.literal(7),
});
