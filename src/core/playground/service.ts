import "server-only";
import type { StellarConfig } from "@/config/stellar";
import { ApiError } from "@/core/api/errors";
import { buildTransfer } from "@/core/transactions/builder";
import { captureIntent } from "@/core/transactions/intent";
import { transferInputSchema } from "@/core/transactions/input";
import { immutableIntent } from "@/core/security/intent";
import { analyzeSecurity } from "@/core/security/service";
import { decodeTransaction } from "@/core/stellar/decoder";
import { createAccountService } from "@/core/stellar/account";
import { assertTestnetConfig } from "@/core/stellar/soroban";
import { createReviewContext } from "@/core/security/engine";
import { validateReviewBinding } from "@/core/security/integrity";
import { fromBaseUnits } from "@/utils/amount";
import {
  demoConfigSchema,
  executionDisabled,
  runRequestSchema,
  scenarios,
  type DemoConfig,
} from "./registry";

// No wallet, review issuer or execution adapter is available to this service.
export function createPlaygroundService(
  config: StellarConfig,
  demo: DemoConfig | null,
  deps = {
    build: buildTransfer,
    analyze: analyzeSecurity,
    account: (address: string) =>
      createAccountService(config).getAccount(address),
    clock: () => new Date(),
  },
) {
  return {
    async run(input: unknown) {
      const request = runRequestSchema.parse(input);
      assertTestnetConfig(config);
      if (!demo)
        throw new ApiError(
          "DEMO_UNAVAILABLE",
          "Operator demo configuration is missing or invalid.",
          503,
        );
      const accounts = demoConfigSchema.parse(demo);
      const scenario = scenarios.find((s) => s.id === request.scenarioId)!;
      if (scenario.id === "unexpected-recipient" && !accounts.alternate)
        throw new ApiError(
          "DEMO_UNAVAILABLE",
          "A controlled alternate recipient is required.",
          503,
        );
      // Check actual existence, independently of visitor wallet state.
      const source = await deps.account(accounts.source);
      const sourceObservedAt = deps.clock().toISOString();
      const target =
        scenario.id === "unexpected-recipient"
          ? accounts.alternate!
          : accounts.recipient;
      const recipient = await deps.account(target);
      const intendedRecipient =
        target === accounts.recipient
          ? recipient
          : await deps.account(accounts.recipient);
      if (!source.exists || !recipient.exists || !intendedRecipient.exists)
        throw new ApiError(
          "DEMO_ACCOUNT_UNAVAILABLE",
          "A configured demo account does not exist on Testnet. The operator must fund it manually.",
          503,
        );
      let amount = "10";
      let balanceObservation: {
        total: string;
        attempted: string;
        timestamp: string;
      } | null = null;
      if (scenario.id === "failed-transaction") {
        const total = source.balances.find(
          (b) => b.asset.kind === "NATIVE",
        )?.total;
        if (!total)
          throw new ApiError(
            "DEMO_BALANCE_UNAVAILABLE",
            "A verified native total is required.",
            503,
          );
        const attempted = BigInt(total) + 10000000n;
        if (attempted > (1n << 63n) - 1n)
          throw new ApiError(
            "DEMO_AMOUNT_UNSUPPORTED",
            "Balance is too large for this demonstration.",
            503,
          );
        amount = fromBaseUnits(attempted.toString(), 7);
        balanceObservation = {
          total,
          attempted: attempted.toString(),
          timestamp: sourceObservedAt,
        };
      }
      const declaration = transferInputSchema.parse({
        network: "TESTNET",
        sourceAccount: accounts.source,
        recipient: accounts.recipient,
        assetId: "testnet-xlm-sac",
        amount,
        maximumFee: "1000000",
      });
      // Independently record scenario expectations BEFORE actual transaction construction.
      const intent = immutableIntent({
        ...captureIntent(declaration, deps.clock()),
        ...(scenario.id === "unexpected-authorization"
          ? { permittedAuthorizationActions: [] }
          : {}),
      });
      const actual = {
        ...declaration,
        recipient: target,
        amount: scenario.id === "excessive-transfer" ? "100" : amount,
      };
      // The secure builder retains its matching-input invariant. Its internal construction
      // declaration is not the independently captured educational expectation above.
      const built = await deps.build(actual, config, undefined, deps.clock());
      const xdr = built.draft.unsignedXdr;
      const decoded = decodeTransaction(xdr, "TESTNET");
      const analysis = await deps.analyze(
        { xdr, network: "TESTNET", intent },
        config,
        undefined,
        deps.clock,
      );
      if (
        !["SUCCESS", "FAILED", "RESTORE_REQUIRED"].includes(
          analysis.intelligence.simulation.status,
        ) ||
        analysis.intelligence.simulation.ledger === null
      )
        throw new ApiError(
          "DEMO_SIMULATION_UNAVAILABLE",
          "No valid live Testnet simulation response was obtained. No demonstration evidence or fallback result is available.",
          503,
          true,
        );
      let tampering: {
        originalHash: string;
        modifiedHash: string;
        baselineValid: boolean;
        modifiedValid: boolean;
        modifiedXdr: string;
      } | null = null;
      if (scenario.id === "review-tampering") {
        const modified = await deps.build(
          { ...declaration, amount: "100" },
          config,
          undefined,
          deps.clock(),
        );
        const context = (originalXdr: string) =>
          createReviewContext({
            originalXdr,
            intelligence: analysis.intelligence,
            intent,
            latestLedger: analysis.security.latestLedger,
            ledgerCloseTime: analysis.security.ledgerCloseTime,
            rpcVerified: analysis.security.rpcVerified,
            now: deps.clock(),
          });
        tampering = {
          originalHash: decoded.hash,
          modifiedHash: modified.draft.hash,
          baselineValid: validateReviewBinding(analysis.security, context(xdr)),
          modifiedValid: validateReviewBinding(
            analysis.security,
            context(modified.draft.unsignedXdr),
          ),
          modifiedXdr: modified.draft.unsignedXdr,
        };
      }
      const actualOutcome = tampering
        ? !tampering.baselineValid
          ? "BASELINE_INVALID"
          : !tampering.modifiedValid &&
              tampering.originalHash !== tampering.modifiedHash
            ? "BINDING_REJECTED"
            : "BINDING_NOT_REJECTED"
        : analysis.security.verdict;
      const failedRules = analysis.security.rules
        .filter((r) => r.outcome === "FAIL")
        .map((r) => r.ruleId);
      const match =
        actualOutcome === scenario.expected &&
        scenario.ruleIds.every((id) => failedRules.includes(id));
      return {
        scenarioId: scenario.id,
        scenario: { ...scenario },
        network: "TESTNET" as const,
        execution: executionDisabled,
        provenance: {
          mode: "LIVE_TESTNET" as const,
          source: "Configured official Stellar Testnet RPC and Horizon",
          timestamp: analysis.intelligence.simulation.timestamp,
          ledger: analysis.intelligence.simulation.ledger,
          rpcVerified: analysis.security.rpcVerified,
        },
        intent,
        xdr,
        decoded,
        analysis,
        balanceObservation,
        tampering,
        comparison: {
          expected: scenario.expected,
          actual: actualOutcome,
          match,
          expectedRuleIds: [...scenario.ruleIds],
          failedRuleIds: failedRules,
        },
        stages: [
          "Construct unsigned transaction",
          "Decode structure",
          "Request RPC simulation",
          "Analyze movements",
          "Analyze requested authorization",
          "Compare independent intent",
          "Evaluate security verdict",
        ],
        limitations: [
          "Simulation-only. No signatures, submission, funding, deployment or execution artifacts.",
          "NO_FLAGS is not a safety or execution guarantee. Expected outcomes never determine actual verdicts.",
          "Requested authorization is not a signature or grant. Recording-mode simulation does not enforce authorization.",
          "Report binding is an unkeyed consistency check, not authenticated approval.",
          "Account totals are not spendable balance. Concurrent ledger changes can alter expected results.",
          "Recorded Testnet replay and advanced custom-contract authorization are not available in this release.",
        ],
      };
    },
  };
}
export type PlaygroundResult = Awaited<
  ReturnType<ReturnType<typeof createPlaygroundService>["run"]>
>;
