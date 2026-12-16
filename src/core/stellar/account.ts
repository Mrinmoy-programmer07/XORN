import "server-only";
import { Horizon, Asset } from "@stellar/stellar-sdk";
import { z } from "zod";
import type { StellarConfig } from "../../config/stellar";
import type { AssetIdentity } from "../transaction";
import { toBaseUnits, MAX_CLASSIC_AMOUNT } from "../../utils/amount";
import { requireStandardAccount, classifyAddress } from "./address";
import { boundedRequest } from "./client";
import { BlockchainError } from "./errors";
import { validateResponse, verifyTestnet } from "./network";

export interface AccountReader {
  root(): Promise<unknown>;
  loadAccount(address: string): Promise<unknown>;
}
const decimal = z
  .string()
  .max(40)
  .regex(/^(0|[1-9][0-9]*)(\.[0-9]{1,7})?$/)
  .refine((value) => {
    try {
      toBaseUnits(value, 7, MAX_CLASSIC_AMOUNT);
      return true;
    } catch {
      return false;
    }
  });
const balanceSchema = z.object({
  asset_type: z.string(),
  balance: decimal,
  asset_code: z.string().optional(),
  asset_issuer: z.string().optional(),
  limit: decimal.optional(),
  buying_liabilities: decimal.optional(),
  selling_liabilities: decimal.optional(),
  is_authorized: z.boolean().optional(),
  is_authorized_to_maintain_liabilities: z.boolean().optional(),
  liquidity_pool_id: z.string().optional(),
});
const accountSchema = z.object({
  account_id: z.string(),
  sequence: z
    .string()
    .max(19)
    .regex(/^(0|[1-9][0-9]*)$/),
  last_modified_ledger: z.number().int().nonnegative().optional(),
  subentry_count: z.number().int().nonnegative(),
  num_sponsoring: z.number().int().nonnegative().optional(),
  num_sponsored: z.number().int().nonnegative().optional(),
  balances: z.array(balanceSchema).max(1000),
});
export function createAccountService(
  config: StellarConfig,
  reader?: AccountReader,
) {
  if (!reader) {
    const server = new Horizon.Server(config.horizonUrl, { allowHttp: false });
    server.httpClient.defaults.timeout = config.timeoutMs;
    server.httpClient.defaults.maxRedirects = 0;
    server.httpClient.defaults.maxContentLength = 2 * 1024 * 1024;
    reader = {
      root: () => server.root(),
      loadAccount: (address) => server.loadAccount(address),
    };
  }
  const source = reader;
  return {
    async getAccount(input: string) {
      const address = requireStandardAccount(input);
      const root = validateResponse(
        z.object({ network_passphrase: z.string() }),
        await boundedRequest(() => source.root(), config.timeoutMs),
      );
      verifyTestnet(root.network_passphrase);
      let response: unknown;
      try {
        response = await boundedRequest(async () => {
          try {
            return await source.loadAccount(address);
          } catch (error) {
            // Only verified HTTP 404 means absent; transport failure never means zero.
            if (
              typeof error === "object" &&
              error !== null &&
              "response" in error &&
              typeof error.response === "object" &&
              error.response !== null &&
              "status" in error.response &&
              error.response.status === 404
            )
              throw new BlockchainError(
                "ACCOUNT_NOT_FOUND",
                "The public account was not found on Testnet.",
              );
            throw error;
          }
        }, config.timeoutMs);
      } catch (error) {
        if (
          error instanceof BlockchainError &&
          error.code === "ACCOUNT_NOT_FOUND"
        )
          return {
            address,
            exists: false as const,
            error: error.toJSON(),
            balances: null,
          };
        throw error;
      }
      const account = validateResponse(accountSchema, response);
      if (
        account.account_id !== address ||
        BigInt(account.sequence) > (1n << 63n) - 1n
      )
        throw new BlockchainError(
          "INVALID_RPC_RESPONSE",
          "The service returned a mismatched or invalid account.",
        );
      const unsupportedBalances: string[] = [];
      const identities = new Set<string>();
      const balances = account.balances.flatMap((balance) => {
        let asset: AssetIdentity;
        if (balance.asset_type === "native") asset = { kind: "NATIVE" };
        else if (
          ["credit_alphanum4", "credit_alphanum12"].includes(balance.asset_type)
        ) {
          if (!balance.asset_code || !balance.asset_issuer || !balance.limit)
            throw new BlockchainError(
              "INVALID_RPC_RESPONSE",
              "Invalid classic trustline information.",
            );
          if (classifyAddress(balance.asset_issuer) !== "ACCOUNT")
            throw new BlockchainError(
              "INVALID_RPC_RESPONSE",
              "Invalid classic asset issuer.",
            );
          try {
            if (
              new Asset(
                balance.asset_code,
                balance.asset_issuer,
              ).getAssetType() !== balance.asset_type
            )
              throw new Error("Asset type mismatch");
          } catch {
            throw new BlockchainError(
              "INVALID_RPC_RESPONSE",
              "Invalid classic asset identity.",
            );
          }
          asset = {
            kind: "CLASSIC",
            code: balance.asset_code,
            issuer: balance.asset_issuer,
          };
        } else {
          unsupportedBalances.push(balance.asset_type);
          return [];
        }
        const identity = JSON.stringify(asset);
        if (identities.has(identity))
          throw new BlockchainError(
            "INVALID_RPC_RESPONSE",
            "The service returned duplicate classic asset balances.",
          );
        identities.add(identity);
        if (
          balance.buying_liabilities === undefined ||
          balance.selling_liabilities === undefined
        )
          throw new BlockchainError(
            "INVALID_RPC_RESPONSE",
            "Liabilities are missing from a supported classic balance.",
          );
        return [
          {
            asset,
            total: toBaseUnits(balance.balance, 7, MAX_CLASSIC_AMOUNT),
            buyingLiabilities: toBaseUnits(
              balance.buying_liabilities,
              7,
              MAX_CLASSIC_AMOUNT,
            ),
            sellingLiabilities: toBaseUnits(
              balance.selling_liabilities,
              7,
              MAX_CLASSIC_AMOUNT,
            ),
            trustline:
              asset.kind === "CLASSIC"
                ? {
                    limit: toBaseUnits(balance.limit!, 7, MAX_CLASSIC_AMOUNT),
                    authorized: balance.is_authorized ?? null,
                    authorizedToMaintainLiabilities:
                      balance.is_authorized_to_maintain_liabilities ?? null,
                  }
                : null,
          },
        ];
      });
      if (
        balances.filter((balance) => balance.asset.kind === "NATIVE").length !==
        1
      )
        throw new BlockchainError(
          "INVALID_RPC_RESPONSE",
          "Account response must include one native balance.",
        );
      return {
        address,
        exists: true as const,
        sequence: account.sequence,
        lastModifiedLedger: account.last_modified_ledger ?? null,
        balances,
        unsupportedBalances,
        reserveContext: {
          subentries: account.subentry_count,
          sponsoring: account.num_sponsoring ?? null,
          sponsored: account.num_sponsored ?? null,
        },
        spendableBalance: null,
        limitations: [
          "Balances are classic Stellar totals, not spendable amounts; reserves, liabilities, sponsorship and other constraints must be evaluated separately.",
          "Horizon does not enumerate arbitrary Soroban contract-token balances.",
          "lastModifiedLedger is the account modification ledger, not a claim of current ledger freshness.",
        ],
      };
    },
  };
}
