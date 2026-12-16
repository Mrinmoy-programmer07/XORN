import { z } from "zod";
import { baseUnitAmountSchema } from "@/core/shared";
import { classifyAddress } from "@/core/stellar/address";
const address = z
  .string()
  .max(56)
  .refine((value) => classifyAddress(value) === "ACCOUNT");
const asset = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("NATIVE") }),
  z.object({
    kind: z.literal("CLASSIC"),
    code: z.string().min(1).max(12),
    issuer: address,
  }),
]);
export const walletBalanceSchema = z.object({
  asset,
  total: baseUnitAmountSchema,
  buyingLiabilities: baseUnitAmountSchema,
  sellingLiabilities: baseUnitAmountSchema,
  trustline: z
    .object({
      limit: baseUnitAmountSchema,
      authorized: z.boolean().nullable(),
      authorizedToMaintainLiabilities: z.boolean().nullable(),
    })
    .nullable(),
});
const common = { address, exists: z.boolean() };
export const walletAccountResponseSchema = z.object({
  network: z.literal("TESTNET"),
  retrievedAt: z.iso.datetime(),
  account: z.discriminatedUnion("exists", [
    z.object({
      ...common,
      exists: z.literal(false),
      balances: z.null(),
      error: z.object({
        code: z.literal("ACCOUNT_NOT_FOUND"),
        message: z.string(),
        retryable: z.boolean(),
      }),
    }),
    z.object({
      ...common,
      exists: z.literal(true),
      sequence: z
        .string()
        .max(19)
        .regex(/^[0-9]+$/),
      lastModifiedLedger: z.number().int().nullable(),
      balances: z.array(walletBalanceSchema).max(1000),
      unsupportedBalances: z.array(z.string()).max(1000),
      spendableBalance: z.null(),
      limitations: z.array(z.string().max(1000)).max(20),
      reserveContext: z.object({
        subentries: z.number().int(),
        sponsoring: z.number().int().nullable(),
        sponsored: z.number().int().nullable(),
      }),
    }),
  ]),
});
export type WalletAccountResponse = z.infer<typeof walletAccountResponseSchema>;
export type WalletBalance = z.infer<typeof walletBalanceSchema>;
