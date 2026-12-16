import { describe, it, expect, vi } from "vitest";
import { getStellarConfig } from "@/config/stellar";
import { verifyNativeAsset } from "@/core/stellar/assets";
import { buildTransfer } from "@/core/transactions/builder";
import { simulateUnsigned } from "@/core/simulation/simulator";
import { createSorobanReader } from "@/core/stellar/soroban";
import { NATIVE_ASSET_ID } from "@/core/transactions/input";
vi.mock("server-only", () => ({}));
describe("opt-in Phase 4 real Testnet integration; never sign or submit", () => {
  it("verifies the real derived native SAC and metadata", async () => {
    const asset = await verifyNativeAsset(getStellarConfig());
    console.log("Live native SAC verification", JSON.stringify(asset));
    expect(asset.verification).toBe("VERIFIED");
    expect(asset.rawMetadata?.decimal).toBe(7);
  });
  const source = process.env.STELLAR_TEST_ACCOUNT,
    recipient = process.env.STELLAR_TEST_RECIPIENT;
  if (!source || !recipient)
    console.log(
      "Phase 4 success/failure live simulation skipped: configure public funded STELLAR_TEST_ACCOUNT and controlled STELLAR_TEST_RECIPIENT. No automatic funding or account creation.",
    );
  it.skipIf(!source || !recipient)(
    "builds and simulates one base unit and a controlled insufficient-funds scenario",
    async () => {
      const config = getStellarConfig(),
        input = {
          network: "TESTNET",
          sourceAccount: source!,
          recipient: recipient!,
          assetId: NATIVE_ASSET_ID,
          amount: "0.0000001",
        };
      const reader = createSorobanReader(config),
        simulate = reader.simulateTransaction;
      reader.simulateTransaction = async (transaction) => {
        const value = await simulate(transaction);
        process.stdout.write(
          `Observed SDK simulation fields: ${JSON.stringify(value && typeof value === "object" ? Object.keys(value) : null)}\n`,
        );
        if (value && typeof value === "object") {
          const reply = value as Record<string, unknown>;
          const result = reply.result as
            { auth?: unknown[]; retval?: { type?: string } } | undefined;
          process.stdout.write(
            `Observed response types: ${JSON.stringify({ fee: reply.minResourceFee, feeType: typeof reply.minResourceFee, transactionData: reply.transactionData?.constructor.name, resultKeys: result ? Object.keys(result) : null, retval: result?.retval?.type, auth: result?.auth?.map((row) => (row as object).constructor.name), changes: Array.isArray(reply.stateChanges) ? reply.stateChanges.map((row) => ({ type: row.type, key: row.key?.constructor.name, before: row.before?.constructor.name, after: row.after?.constructor.name })) : null })}\n`,
          );
        }
        return value;
      };
      const built = await buildTransfer(input, config, reader),
        success = await simulateUnsigned(
          built.draft.unsignedXdr,
          "TESTNET",
          config,
          reader,
        );
      process.stdout.write(
        "Real success simulation " +
          JSON.stringify({
            status: success.status,
            ledger: success.ledger,
            fees: success.fees,
            preparationError: success.preparationError,
            error: success.error,
            diagnosticCount: success.evidence.diagnostics?.length,
            authorizationCount: success.evidence.authorizations?.length,
            stateChangeCount: success.evidence.stateChanges?.length,
            evidenceFields: Object.keys(success.evidence),
          }) +
          "\n",
      );
      expect(success.status).toBe("SUCCESS");
      expect(success.prepared).not.toBeNull();
      const failureDraft = await buildTransfer(
          { ...input, amount: "922337203685.4775807" },
          config,
        ),
        failure = await simulateUnsigned(
          failureDraft.draft.unsignedXdr,
          "TESTNET",
          config,
        );
      process.stdout.write(
        "Real expected failure simulation " +
          JSON.stringify({
            status: failure.status,
            ledger: failure.ledger,
            error: failure.error,
          }) +
          "\n",
      );
      expect(failure.status).toBe("FAILED");
      expect(failure.prepared).toBeNull();
    },
    120000,
  );
});
