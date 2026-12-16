import { describe, expect, it, vi } from "vitest";
import { getStellarConfig } from "@/config/stellar";
import { createStellarClient } from "@/core/stellar/client";
import { createAccountService } from "@/core/stellar/account";
vi.mock("server-only", () => ({})); // Next enforces the real marker in application builds.
describe("opt-in real Testnet verification (read-only)", () => {
  it("retrieves real RPC health, Testnet identity and latest ledger", async () => {
    const result = await createStellarClient(getStellarConfig()).health();
    process.stdout.write(
      `Live Testnet connectivity: ${JSON.stringify(result)}\n`,
    );
    expect(result.error).toBeNull();
    expect(result.rpcStatus).toBe("HEALTHY");
    expect(result.networkVerified).toBe(true);
    expect(result.latestLedger?.sequence).toBeGreaterThan(0);
  });
  const address = process.env.STELLAR_TEST_ACCOUNT;
  if (!address)
    process.stdout.write(
      "Account verification skipped: STELLAR_TEST_ACCOUNT was not supplied. No account created or funded.\n",
    );
  it.skipIf(!address)(
    "retrieves an explicitly configured public funded Testnet account",
    async () => {
      const config = getStellarConfig();
      const rpc = await createStellarClient(config).getAccount(address!);
      const account = await createAccountService(config).getAccount(address!);
      console.log("Live Testnet account:", JSON.stringify({ rpc, account }));
      expect(account.exists).toBe(true);
      expect(account.balances).not.toBeNull();
    },
  );
});
