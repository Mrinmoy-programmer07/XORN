"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { Networks } from "@stellar/stellar-sdk/base";
import { apiRequest } from "@/lib/api-client";
import { useWallet } from "@/providers/wallet-provider";
import { useTransactionReview } from "@/hooks/use-transaction-review";
import { SecurityReportPanel } from "@/components/security/security-report";
import { useSimulation } from "@/hooks/use-simulation";
import { captureIntent, type IntentSnapshot } from "@/core/transactions/intent";
import {
  NATIVE_ASSET_ID,
  transferAmount,
  transferInputSchema,
} from "@/core/transactions/input";
import {
  buildResultSchema,
  registrySchema,
} from "@/core/transactions/contracts";
import type { TransactionDraft } from "@/core/transactions/draft";
import { IntentSummary } from "./intent-summary";
import { SimulationResult } from "./simulation-result";
import { CopyEvidence } from "./copy-evidence";
import { ExecutionPanel } from "./execution-panel";
import { usePolicyPreferences } from "@/hooks/use-policy-preferences";
type Asset = z.infer<typeof registrySchema>["assets"][number];
export function TransactionForm() {
  const { state } = useWallet();
  const policy = usePolicyPreferences();
  return (
    <TransferForm
      key={`${state.status}:${state.address}:${state.networkStatus}:${state.network?.passphrase}:${JSON.stringify(policy)}`}
    />
  );
}
function TransferForm() {
  const policy = usePolicyPreferences();
  const { state, refresh, getSnapshot } = useWallet();
  const simulation = useSimulation({ intelligence: true });
  const security = useTransactionReview();
  const [recipient, setRecipient] = useState(""),
    [amount, setAmount] = useState(""),
    [fee, setFee] = useState(""),
    [declared, setDeclared] = useState(false);
  const [asset, setAsset] = useState<Asset | null>(null),
    [assetError, setAssetError] = useState(""),
    [assetsLoading, setAssetsLoading] = useState(true),
    [registryRevision, setRegistryRevision] = useState(0);
  const [intent, setIntent] = useState<IntentSnapshot | null>(null),
    [draft, setDraft] = useState<TransactionDraft | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false);
  const active = useRef<AbortController | null>(null);
  const readinessReasons = [
    ...(loading || simulation.loading || security.loading
      ? ["A build, simulation or review request is in progress."]
      : []),
    ...(!asset
      ? [
          assetsLoading
            ? "Native XLM contract verification is still loading."
            : assetError || "Native XLM contract verification is unavailable.",
        ]
      : []),
    ...(state.networkStatus !== "TESTNET"
      ? ["Varial must report the Stellar Testnet passphrase."]
      : []),
    ...(state.fundingStatus !== "FUNDED"
      ? [
          state.balanceStatus === "LOADING"
            ? "The source account funding check is still loading."
            : "Source funding has not been verified. Refresh account information; an unavailable balance does not mean zero.",
        ]
      : []),
  ];
  useEffect(() => {
    const controller = new AbortController();
    void apiRequest("/api/stellar/assets", registrySchema, {
      signal: controller.signal,
    })
      .then((value) => {
        if (controller.signal.aborted) return;
        const supported = value.assets[0];
        if (
          !supported ||
          supported.verification !== "VERIFIED" ||
          supported.support !== "SUPPORTED" ||
          !supported.rawMetadata ||
          !supported.ledger
        )
          throw new Error(
            supported?.reason ??
              "The native XLM contract could not be verified.",
          );
        setAsset(supported);
      })
      .catch((failure) => {
        if (!controller.signal.aborted)
          setAssetError(
            failure instanceof Error ? failure.message : "Asset lookup failed.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setAssetsLoading(false);
      });
    return () => controller.abort();
  }, [registryRevision]);
  useEffect(
    () => () => {
      active.current?.abort();
      active.current = null;
    },
    [],
  );
  const invalidateSimulation = simulation.invalidate;
  const invalidateSecurity = security.invalidate;
  useEffect(() => {
    if (!draft) return;
    const timer = setTimeout(
      () => {
        active.current?.abort();
        active.current = null;
        setLoading(false);
        setDraft(null);
        setIntent(null);
        setError(
          "TRANSACTION_EXPIRED: Build a new draft with fresh account sequence and bounds.",
        );
        invalidateSimulation();
        invalidateSecurity();
      },
      Math.max(0, Date.parse(draft.expiresAt) - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [draft, invalidateSimulation, invalidateSecurity]);
  function edit() {
    active.current?.abort();
    active.current = null;
    setLoading(false);
    setDraft(null);
    setIntent(null);
    setError("");
    setDeclared(false);
    invalidateSimulation();
    invalidateSecurity();
  }
  async function build(event: FormEvent<HTMLFormElement>) {
    const verify =
      (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ===
      "review";
    event.preventDefault();
    if (active.current || simulation.loading || security.loading) return;
    setError("");
    const form = transferInputSchema.safeParse({
      network: "TESTNET",
      sourceAccount: state.address,
      recipient,
      assetId: NATIVE_ASSET_ID,
      amount,
      ...(fee ? { maximumFee: fee } : {}),
    });
    if (!form.success) {
      setError(
        form.error.issues
          .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
          .join(" "),
      );
      return;
    }
    try {
      transferAmount(amount);
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Invalid transfer amount.",
      );
      return;
    }
    if (!declared) {
      setError("Confirm the independent declaration before construction.");
      return;
    }
    if (
      !asset ||
      state.status !== "CONNECTED" ||
      state.networkStatus !== "TESTNET" ||
      !state.authorized
    ) {
      setError("A verified asset and compatible Testnet wallet are required.");
      return;
    }
    if (state.fundingStatus !== "FUNDED") {
      setError(
        "Verify and fund the Testnet source account before building. Unknown balances are not zero.",
      );
      return;
    }
    if (verify && !fee) {
      setError("Declare a maximum fee in stroops before verification.");
      return;
    }
    const snapshot = captureIntent(form.data);
    setIntent(snapshot);
    setDraft(null);
    invalidateSimulation();
    invalidateSecurity();
    const controller = new AbortController();
    active.current = controller;
    setLoading(true);
    try {
      await refresh();
      if (controller.signal.aborted) return;
      const current = getSnapshot();
      if (
        current.address !== form.data.sourceAccount ||
        current.status !== "CONNECTED" ||
        current.networkStatus !== "TESTNET" ||
        !current.authorized
      )
        throw new Error(
          "The wallet account or network changed. Capture a new intent.",
        );
      if (verify) {
        const value = await security.run({
          mode: "BUILD_AND_REVIEW",
          input: form.data,
          intent: snapshot,
          policy,
          wallet: {
            account: current.address,
            passphrase: current.network?.passphrase,
          },
        });
        if (controller.signal.aborted || active.current !== controller) return;
        if (value?.draft) setDraft(value.draft);
        return;
      }
      const builtResponse = await apiRequest(
        "/api/transactions/build",
        buildResultSchema,
        {
          signal: controller.signal,
          body: { input: form.data, intent: snapshot },
        },
      );
      if (controller.signal.aborted) return;
      const value = { success: true, data: builtResponse };
      if (
        !value.success ||
        value.data.intent.id !== snapshot.id ||
        value.data.draft.intentId !== snapshot.id ||
        value.data.draft.sourceAccount !== form.data.sourceAccount ||
        value.data.draft.recipient !== recipient ||
        value.data.draft.amount !== snapshot.expectedAmount
      )
        throw new Error("The build response does not match your declaration.");
      const built = value.data.draft;
      setDraft({ ...built, status: "SIMULATING" });
      const evidence = await simulation.run(built.unsignedXdr, built.hash);
      if (controller.signal.aborted) return;
      setDraft({
        ...built,
        status:
          evidence?.status === "SUCCESS"
            ? "SIMULATED"
            : evidence?.status === "RESTORE_REQUIRED"
              ? "RESTORE_REQUIRED"
              : evidence?.status === "UNSUPPORTED"
                ? "UNSUPPORTED"
                : "SIMULATION_FAILED",
      });
    } catch (failure) {
      if (!controller.signal.aborted)
        setError(
          failure instanceof Error ? failure.message : "Build request failed.",
        );
    } finally {
      if (active.current === controller) {
        active.current = null;
        setLoading(false);
      }
    }
  }
  return (
    <section className="transfer-workspace" aria-labelledby="transfer-title">
      <h2 id="transfer-title">Build an unsigned XLM transfer</h2>
      <p>
        One direct native XLM Stellar Asset Contract transfer on Testnet. No
        account creation or trustline changes. Eligible reviews support
        separately approved signing and submission.
      </p>
      <form
        className="transaction-form"
        onSubmit={build}
        aria-busy={loading || simulation.loading || security.loading}
      >
        <label htmlFor="transfer-asset">Verified test asset</label>
        <select
          id="transfer-asset"
          value={asset ? NATIVE_ASSET_ID : ""}
          onChange={edit}
          disabled={!asset}
        >
          <option value="">
            {assetsLoading ? "Verifying contract…" : "Asset unavailable"}
          </option>
          {asset && (
            <option value={NATIVE_ASSET_ID}>
              XLM · native Stellar Asset Contract · 7 decimals
            </option>
          )}
        </select>
        {asset && (
          <p className="wallet-address">
            Contract: {asset.contractId}
            <br />
            Verified at ledger {asset.ledger}. Classic XLM and this SAC
            represent the same native asset; there is no wrapped balance.
          </p>
        )}
        {assetError && (
          <p className="inspector-error" role="alert">
            {assetError}
          </p>
        )}
        <button
          type="button"
          className="wallet-text-action"
          disabled={assetsLoading || loading}
          onClick={() => {
            edit();
            setAssetsLoading(true);
            setAsset(null);
            setAssetError("");
            setRegistryRevision((value) => value + 1);
          }}
        >
          Refresh asset verification
        </button>
        <label htmlFor="transfer-recipient">Recipient public account</label>
        <input
          id="transfer-recipient"
          value={recipient}
          onChange={(event) => {
            edit();
            setRecipient(event.target.value);
          }}
          maxLength={56}
          autoComplete="off"
          spellCheck={false}
          aria-describedby="transfer-help"
          required
        />
        <label htmlFor="transfer-amount">Amount in XLM</label>
        <input
          id="transfer-amount"
          value={amount}
          onChange={(event) => {
            edit();
            setAmount(event.target.value);
          }}
          maxLength={128}
          inputMode="decimal"
          autoComplete="off"
          required
        />
        <p id="transfer-help">
          Standard G-account recipients only. Amounts are positive, exact and
          limited to seven decimals. Recipient account restrictions are reported
          by the real simulation; XORN never creates accounts automatically.
        </p>
        <label htmlFor="transfer-fee-limit">
          Declared maximum fee in stroops (optional)
        </label>
        <input
          id="transfer-fee-limit"
          value={fee}
          onChange={(event) => {
            edit();
            setFee(event.target.value);
          }}
          maxLength={19}
          inputMode="numeric"
          autoComplete="off"
        />
        <p>
          This independent cap is required for Simulate and Verify. Construction
          and raw simulation do not evaluate it.
        </p>
        <label className="intent-confirmation">
          <input
            type="checkbox"
            checked={declared}
            onChange={(event) => {
              setDeclared(event.target.checked);
              setIntent(null);
              setDraft(null);
              active.current?.abort();
              active.current = null;
              setLoading(false);
              invalidateSimulation();
              invalidateSecurity();
            }}
          />
          I declare a transfer of {amount || "the entered amount"} XLM to{" "}
          {recipient || "the entered recipient"}, with maximum asset outflow
          equal to that amount, through the verified native contract.
        </label>
        {state.networkStatus !== "TESTNET" && (
          <p className="wallet-warning">
            Switch Varial to Stellar Testnet and refresh before construction.
          </p>
        )}
        {state.fundingStatus !== "FUNDED" && (
          <p className="wallet-warning">
            The source is unfunded or its funding status is unavailable. Refresh
            account information first.
          </p>
        )}
        {error && (
          <p className="inspector-error" role="alert">
            {error}
          </p>
        )}
        {readinessReasons.length > 0 && (
          <div id="transfer-readiness" className="wallet-warning" role="status">
            <p>Simulation is waiting for:</p>
            <ul>
              {readinessReasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
            <button
              type="button"
              className="wallet-text-action"
              disabled={
                loading ||
                simulation.loading ||
                security.loading ||
                assetsLoading
              }
              onClick={async () => {
                if (active.current) return;
                edit();
                const controller = new AbortController();
                active.current = controller;
                setLoading(true);
                try {
                  await refresh();
                  if (controller.signal.aborted) return;
                  setAsset(null);
                  setAssetError("");
                  setAssetsLoading(true);
                  setRegistryRevision((value) => value + 1);
                } finally {
                  if (active.current === controller) {
                    active.current = null;
                    setLoading(false);
                  }
                }
              }}
            >
              Retry wallet and asset checks
            </button>
          </div>
        )}
        <button
          type="submit"
          name="workflow"
          value="review"
          className="wallet-action"
          aria-describedby={
            readinessReasons.length ? "transfer-readiness" : undefined
          }
          disabled={
            loading ||
            simulation.loading ||
            security.loading ||
            !asset ||
            state.networkStatus !== "TESTNET" ||
            state.fundingStatus !== "FUNDED"
          }
        >
          {security.loading
            ? "Reviewing transaction..."
            : "Simulate and Verify"}
        </button>
        <button
          type="submit"
          className="wallet-action"
          disabled={
            loading ||
            simulation.loading ||
            security.loading ||
            !asset ||
            state.networkStatus !== "TESTNET" ||
            state.fundingStatus !== "FUNDED"
          }
        >
          {loading || simulation.loading
            ? "Building and simulating…"
            : "Build and Simulate"}
        </button>
      </form>
      {intent && <IntentSummary intent={intent} />}
      {draft && (
        <section className="unsigned-draft">
          <h3>
            Original unsigned draft ·{" "}
            {simulation.error ? "INVALIDATED" : draft.status}
          </h3>
          <p>
            Expires {draft.expiresAt}. Sequence {draft.transactionSequence}.
            Testnet hash <span className="wallet-address">{draft.hash}</span>
          </p>
          <CopyEvidence
            label="Copy original draft XDR"
            value={draft.unsignedXdr}
          />
          <details>
            <summary>Unsigned draft XDR</summary>
            <pre tabIndex={0}>{draft.unsignedXdr}</pre>
          </details>
        </section>
      )}
      {security.review && (
        <section
          aria-label="Authenticated review status"
          className="unsigned-draft"
        >
          <h3>Server review: {security.status}</h3>
          <p>
            {security.review.eligibility.eligibleForSigningReview
              ? "Security review complete. Ready for signing review."
              : "Signing review blocked."}
          </p>
          <ExecutionPanel
            key={security.review.reviewId}
            review={security.review}
          />
          <p>
            Review expires {security.review.expiresAt}. This prediction does not
            guarantee safety or future execution.
          </p>
          {security.review.eligibility.blockingReasons.map((reason) => (
            <p key={reason}>{reason}</p>
          ))}
          {security.review.artifact && (
            <button
              type="button"
              disabled={loading || security.loading}
              onClick={async () => {
                if (active.current) return;
                const controller = new AbortController();
                active.current = controller;
                setLoading(true);
                try {
                  await refresh();
                  if (
                    controller.signal.aborted ||
                    active.current !== controller
                  )
                    return;
                  const current = getSnapshot();
                  if (
                    current.status !== "CONNECTED" ||
                    current.networkStatus !== "TESTNET" ||
                    current.network?.passphrase !== Networks.TESTNET ||
                    current.address !== intent?.sourceAccount ||
                    !current.authorized
                  ) {
                    invalidateSecurity(
                      "Wallet changed. Review again on Stellar Testnet.",
                    );
                    return;
                  }
                  await security.revalidate();
                } catch {
                  if (!controller.signal.aborted)
                    invalidateSecurity(
                      "Wallet refresh failed. Review again on Stellar Testnet.",
                    );
                } finally {
                  if (active.current === controller) {
                    active.current = null;
                    setLoading(false);
                  }
                }
              }}
            >
              {security.status === "VALIDATING_ARTIFACT"
                ? "Validating review..."
                : "Revalidate review integrity"}
            </button>
          )}
          {security.validation && <p role="status">{security.validation}</p>}
        </section>
      )}
      {security.error && (
        <p className="inspector-error" role="alert">
          {security.error}
        </p>
      )}
      {security.response && draft && (
        <>
          <SecurityReportPanel
            report={security.response.security}
            eligible={
              security.review?.eligibility.eligibleForSigningReview ?? false
            }
          />
          <SimulationResult
            result={security.response.intelligence.simulation}
            intelligence={security.response.intelligence.report}
            originalXdr={draft.unsignedXdr}
            securityReviewed
          />
        </>
      )}
      {simulation.error && (
        <p className="inspector-error" role="alert">
          {simulation.error}
        </p>
      )}
      {simulation.result && draft && (
        <SimulationResult
          result={simulation.result}
          intelligence={simulation.report}
          originalXdr={draft.unsignedXdr}
        />
      )}
    </section>
  );
}
