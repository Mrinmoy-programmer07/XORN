"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { useWallet } from "@/providers/wallet-provider";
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
type Asset = z.infer<typeof registrySchema>["assets"][number];
export function TransactionForm() {
  const { state } = useWallet();
  return (
    <TransferForm
      key={`${state.status}:${state.address}:${state.networkStatus}:${state.network?.passphrase}`}
    />
  );
}
function TransferForm() {
  const { state, refresh, getSnapshot } = useWallet();
  const simulation = useSimulation({ intelligence: true });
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
  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/stellar/assets", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const value = registrySchema.safeParse(await response.json());
        if (controller.signal.aborted) return;
        if (!response.ok || !value.success)
          throw new Error("The Testnet asset registry is unavailable.");
        const supported = value.data.assets[0];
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
      },
      Math.max(0, Date.parse(draft.expiresAt) - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [draft, invalidateSimulation]);
  function edit() {
    active.current?.abort();
    active.current = null;
    setLoading(false);
    setDraft(null);
    setIntent(null);
    setError("");
    setDeclared(false);
    invalidateSimulation();
  }
  async function build(event: FormEvent) {
    event.preventDefault();
    if (active.current || simulation.loading) return;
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
    const snapshot = captureIntent(form.data);
    setIntent(snapshot);
    setDraft(null);
    invalidateSimulation();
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
      const response = await fetch("/api/transactions/build", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(45000),
        ]),
        body: JSON.stringify({ input: form.data, intent: snapshot }),
      });
      const body = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok)
        throw new Error(
          typeof body?.error?.message === "string"
            ? `${body.error.code}: ${body.error.message} ${body.error.action ?? ""}`
            : "Transaction construction is unavailable.",
        );
      const value = buildResultSchema.safeParse(body);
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
        account creation, trustline changes, signing or submission.
      </p>
      <form
        className="transaction-form"
        onSubmit={build}
        aria-busy={loading || simulation.loading}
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
          This is an independent limit for future verification; Phase 4 does not
          evaluate fee or intent policy rules.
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
        <button
          type="submit"
          className="wallet-action"
          disabled={
            loading ||
            simulation.loading ||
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
