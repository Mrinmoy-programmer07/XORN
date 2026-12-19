"use client";
import { useEffect, useRef, useState, useReducer } from "react";
import { transitionExecutionStage } from "@/core/transactions/execution-state";
import { Networks } from "@stellar/stellar-sdk/base";
import type { ReviewResult } from "@/core/transactions/review-types";
import { signingValidationSchema } from "@/core/transactions/execution-model";
import { useWallet } from "@/providers/wallet-provider";
import { useExecution } from "@/providers/execution-provider";
import { apiRequest } from "@/lib/api-client";
import { CopyEvidence } from "./copy-evidence";
function ConfirmationDialog({
  title,
  children,
  confirm,
  close,
  action,
}: {
  title: string;
  children: React.ReactNode;
  confirm: () => void;
  close: () => void;
  action: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="execution-dialog"
      onCancel={close}
      aria-labelledby="execution-dialog-title"
    >
      <h2 id="execution-dialog-title">{title}</h2>
      {children}
      <div className="actions">
        <button className="wallet-action" onClick={confirm}>
          {action}
        </button>
        <button className="wallet-text-action" autoFocus onClick={close}>
          Cancel
        </button>
      </div>
    </dialog>
  );
}
export function ExecutionPanel({ review }: { review: ReviewResult }) {
  const wallet = useWallet(),
    execution = useExecution();
  const [stage, setStage] = useReducer(
    transitionExecutionStage,
    "REVIEW_ELIGIBLE",
  );
  const [dialog, setDialog] = useState<"sign" | "submit" | null>(null),
    [error, setError] = useState("");
  const signed = useRef<string | null>(null),
    active = useRef(false),
    generation = useRef(0);
  useEffect(
    () => () => {
      generation.current++;
      signed.current = null;
    },
    [],
  );
  const intent = review.analysis.security.intent;
  const policy = Object.fromEntries(
    Object.entries(review.analysis.security.policy).filter(
      ([key]) => !["id", "version", "network"].includes(key),
    ),
  );
  const hash = review.analysis.security.preparedTransactionHash;
  const common = {
    artifact: review.artifact,
    network: "TESTNET",
    intent,
    policy,
  };
  function currentWallet() {
    const s = wallet.getSnapshot();
    if (
      s.status !== "CONNECTED" ||
      !s.authorized ||
      s.address !== intent?.sourceAccount ||
      s.networkStatus !== "TESTNET" ||
      s.network?.passphrase !== Networks.TESTNET ||
      !review.expiresAt ||
      Date.parse(review.expiresAt) <= Date.now()
    )
      throw new Error(
        "Wallet or review changed. Discard this draft and review again on Stellar Testnet.",
      );
    return s.address;
  }
  function binding(value: ReturnType<typeof signingValidationSchema.parse>) {
    if (
      value.hash !== hash ||
      value.reviewId !== review.reviewId ||
      value.expiresAt !== review.expiresAt ||
      value.signer !== intent?.sourceAccount
    )
      throw new Error("Execution validation does not match this exact review.");
  }
  async function sign() {
    if (active.current) return;
    active.current = true;
    setDialog(null);
    setError("");
    const version = generation.current;
    try {
      setStage("VALIDATING_REVIEW");
      await wallet.refresh();
      const address = currentWallet();
      if (generation.current !== version) return;
      currentWallet();
      if (!wallet.signTransaction || !review.preparedXdr)
        throw new Error(
          "Varial signing is unavailable. Open the supported extension and try again.",
        );
      const assertCurrent = () => {
        if (generation.current !== version)
          throw new Error(
            "Review invalidated. No signature request can continue.",
          );
        currentWallet();
      };
      const xdr = await wallet.signTransaction(review.preparedXdr, address, {
        assertCurrent,
        beforeRequest: async () => {
          assertCurrent();
          binding(
            await apiRequest(
              "/api/transactions/prepare-signing",
              signingValidationSchema,
              { body: { ...common, xdr: review.preparedXdr } },
            ),
          );
          assertCurrent();
          setStage("AWAITING_WALLET_SIGNATURE");
        },
      });
      if (generation.current !== version) return;
      currentWallet();
      setStage("VALIDATING_SIGNATURE");
      binding(
        await apiRequest(
          "/api/transactions/validate-signed",
          signingValidationSchema,
          { body: { ...common, signedXdr: xdr } },
        ),
      );
      if (generation.current !== version) return;
      currentWallet();
      signed.current = xdr;
      setStage("AWAITING_SUBMISSION_APPROVAL");
    } catch (failure) {
      if (generation.current === version) {
        signed.current = null;
        setStage("INVALIDATED");
        setError(
          failure instanceof Error
            ? failure.message
            : "Signing failed. Review again.",
        );
      }
    } finally {
      active.current = false;
    }
  }
  async function submit() {
    if (active.current || !signed.current || !hash || !intent) return;
    active.current = true;
    setDialog(null);
    setError("");
    const version = generation.current;
    try {
      setStage("VALIDATING_REVIEW");
      await wallet.refresh();
      currentWallet();
      if (generation.current !== version) return;
      const xdr = signed.current;
      signed.current = null;
      setStage("SUBMITTING");
      await execution.broadcast(
        { ...common, signedXdr: xdr },
        {
          hash,
          source: intent.sourceAccount,
          network: "TESTNET",
          submittedAt: new Date().toISOString(),
          status: "SUBMITTING",
          reviewId: review.reviewId,
          ledger: null,
        },
      );
      if (generation.current === version) setStage("TRACKING");
    } catch (failure) {
      if (generation.current === version) {
        signed.current = null;
        setStage("INVALIDATED");
        setError(
          failure instanceof Error
            ? failure.message
            : "Submission could not start.",
        );
      }
    } finally {
      active.current = false;
    }
  }
  if (
    !review.artifact ||
    !review.preparedXdr ||
    !intent ||
    !hash ||
    !review.eligibility.eligibleForSigningReview ||
    review.mode !== "BUILD_AND_REVIEW"
  )
    return null;
  const details = (
    <>
      <p>
        Stellar Testnet · native XLM SAC ·{" "}
        {review.analysis.security.verdictLabel}
      </p>
      <dl className="execution-details">
        <dt>Source</dt>
        <dd>{intent.sourceAccount}</dd>
        <dt>Recipient</dt>
        <dd>{intent.expectedRecipients.join(", ")}</dd>
        <dt>Amount (base units, 7 decimals)</dt>
        <dd>{intent.expectedAmount}</dd>
        <dt>Prepared fee cap (stroops)</dt>
        <dd>
          {review.analysis.intelligence.simulation.prepared?.fee ??
            "Unavailable"}
        </dd>
        <dt>Exact reviewed hash</dt>
        <dd>{hash}</dd>
        <dt>Review expires</dt>
        <dd>{review.expiresAt}</dd>
      </dl>
      <p>
        No risk flags within the supported scope is not a safety or execution
        guarantee. One master-key signature only; address and delegate
        authorization signing are unsupported.
      </p>
    </>
  );
  return (
    <section className="execution-panel" aria-label="Secure execution">
      <h3>Review, sign, then submit</h3>
      <p role="status">
        {(stage === "TRACKING" && execution.tracking
          ? execution.tracking.record.status
          : stage
        ).replaceAll("_", " ")}
      </p>
      {stage === "TRACKING" && (
        <p>
          The submission request has finished.{" "}
          <a href="#transaction-confirmation">
            View the transaction outcome and receipt
          </a>
          . Review expiry does not cancel a submitted transaction.
        </p>
      )}
      <p>
        Signing authorizes this exact payload. Submission broadcasts it
        separately. Signed XDR stays in memory.
      </p>
      {stage === "REVIEW_ELIGIBLE" && (
        <button className="wallet-action" onClick={() => setDialog("sign")}>
          Review signing request
        </button>
      )}
      {stage === "AWAITING_SUBMISSION_APPROVAL" && (
        <>
          <button className="wallet-action" onClick={() => setDialog("submit")}>
            Review Testnet submission
          </button>
          <button
            className="wallet-text-action"
            onClick={() => {
              signed.current = null;
              setStage("INVALIDATED");
            }}
          >
            Discard signed payload
          </button>
          <p>
            Discarding removes XORN&apos;s copy; it cannot revoke a signature
            already produced.
          </p>
        </>
      )}
      {error && (
        <p role="alert" className="inspector-error">
          {error}
        </p>
      )}
      {dialog && (
        <ConfirmationDialog
          title={
            dialog === "sign"
              ? "Approve a Varial signature request"
              : "Approve Stellar Testnet submission"
          }
          action={
            dialog === "sign"
              ? "Request Varial signature"
              : "Submit exact signed transaction"
          }
          close={() => setDialog(null)}
          confirm={() => void (dialog === "sign" ? sign() : submit())}
        >
          {details}
          {dialog === "sign" ? (
            <p>
              Varial will ask for your approval. This step does not submit a
              transaction.
            </p>
          ) : (
            <p>
              This broadcasts a real Testnet transaction and may consume Testnet
              XLM and fees. Network confirmation is required.
            </p>
          )}
        </ConfirmationDialog>
      )}
    </section>
  );
}
export function ConfirmationPanel() {
  const { tracking, check, stop, busy } = useExecution();
  const confirmation = useRef<HTMLElement>(null);
  const trackedHash = tracking?.record.hash;
  useEffect(() => {
    if (trackedHash) confirmation.current?.focus();
  }, [trackedHash]);
  if (!tracking) return null;
  const receipt = tracking.status?.receipt;
  const receiptWithReview = receipt
    ? { ...receipt, reviewId: tracking.record.reviewId }
    : null;
  return (
    <section
      ref={confirmation}
      id="transaction-confirmation"
      className="execution-panel"
      aria-label="Transaction confirmation"
      tabIndex={-1}
    >
      <h2>{tracking.record.status.replaceAll("_", " ")}</h2>
      <p>{tracking.message}</p>
      {tracking.submissionError && (
        <p role="alert" className="inspector-error">
          Submission request detail: {tracking.submissionError}
        </p>
      )}
      <p className="wallet-address">Testnet hash: {tracking.record.hash}</p>
      <CopyEvidence
        label="Copy transaction hash"
        value={tracking.record.hash}
      />
      <p>Disconnecting the wallet does not cancel a submitted transaction.</p>
      <div className="actions">
        <button disabled={busy} onClick={() => void check()}>
          Refresh network status
        </button>
        <button onClick={stop}>Stop polling</button>
      </div>
      {receiptWithReview && (
        <>
          <h3>Confirmed Testnet receipt</h3>
          <dl className="execution-details">
            <dt>Ledger</dt>
            <dd>{receiptWithReview.ledger}</dd>
            <dt>Ledger close time</dt>
            <dd>{receiptWithReview.ledgerCloseTime}</dd>
            <dt>Network-reported result fee (stroops)</dt>
            <dd>{receiptWithReview.feeCharged ?? "Unavailable"}</dd>
            <dt>Declared transfer (base units)</dt>
            <dd>{receiptWithReview.declared?.amount ?? "Unsupported"}</dd>
            <dt>Matching committed native transfer event</dt>
            <dd>
              {receiptWithReview.observedTransfer?.amount ?? "Unavailable"}
            </dd>
          </dl>
          <CopyEvidence
            label="Copy receipt JSON"
            value={JSON.stringify(receiptWithReview, null, 2)}
          />
          <button
            onClick={() => {
              const url = URL.createObjectURL(
                new Blob([JSON.stringify(receiptWithReview, null, 2)], {
                  type: "application/json",
                }),
              );
              const a = document.createElement("a");
              a.href = url;
              a.download = `xorn-testnet-${receiptWithReview.hash}.json`;
              a.click();
              URL.revokeObjectURL(url);
            }}
          >
            Download receipt JSON
          </button>
          <a
            href={receiptWithReview.explorerUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open Stellar Expert Testnet
          </a>
          {receiptWithReview.limitations.map((text) => (
            <p key={text}>{text}</p>
          ))}
        </>
      )}
      {(tracking.status?.errorResultXdr ||
        tracking.submission?.errorResultXdr) && (
        <details>
          <summary>Network failure result XDR</summary>
          <pre>
            {tracking.status?.errorResultXdr ??
              tracking.submission?.errorResultXdr}
          </pre>
        </details>
      )}
      {!!tracking.submission?.diagnosticEventsXdr?.length && (
        <details>
          <summary>Untrusted RPC diagnostic evidence</summary>
          {tracking.submission.diagnosticEventsXdr.map((value, index) => (
            <pre key={index}>{value}</pre>
          ))}
        </details>
      )}
    </section>
  );
}
