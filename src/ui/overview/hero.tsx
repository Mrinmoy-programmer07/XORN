"use client";

import Link from "next/link";
import { ArrowRight, LoaderCircle, Wallet } from "lucide-react";
import { appConfig } from "@/config/app";
import { useWallet } from "@/providers/wallet-provider";
import { LoadingValue } from "@/ui/components/loading-value";
import { VerificationScene } from "./verification-scene";
import { BinaryHeadline } from "./binary-headline";
import { usePulse } from "./pulse-context";

const ledgerFormat = new Intl.NumberFormat("en-US");

function ConnectAction() {
  const { state, connect } = useWallet();
  if (state.status === "CONNECTED" && state.address)
    return (
      <Link href="/transactions" className="px-button px-button-ink">
        Create a secure transaction
        <ArrowRight size={18} aria-hidden="true" />
      </Link>
    );
  const busy =
    state.permissionPending ||
    state.status === "CONNECTING" ||
    state.status === "INITIALIZING";
  return (
    <button
      type="button"
      className="px-button px-button-ink px-wallet-connect"
      disabled={busy || state.disconnectPending}
      aria-busy={busy || undefined}
      onClick={() => void connect()}
    >
      {busy ? (
        <LoaderCircle size={18} className="px-spin" aria-hidden="true" />
      ) : (
        <Wallet size={18} aria-hidden="true" />
      )}
      {state.status === "INITIALIZING"
        ? "Checking Varial…"
        : busy
          ? "Connecting to Varial…"
          : "Connect Varial wallet"}
    </button>
  );
}

function LedgerReadout() {
  const pulse = usePulse();
  return (
    <p className="px-ledger" role="status" aria-live="polite">
      <span className="px-ledger-key">Testnet ledger</span>
      {pulse.status === "LIVE" ? (
        <>
          <span className="px-num px-ledger-value" key={pulse.ledger}>
            {ledgerFormat.format(pulse.ledger)}
          </span>
          <span className="px-quiet">
            {pulse.networkVerified ? "RPC verified" : "RPC unverified"}
          </span>
        </>
      ) : pulse.status === "CHECKING" ? (
        <LoadingValue label="Reading the Testnet ledger" width="9ch" />
      ) : (
        <span>
          Unavailable. Nothing is assumed.
          {pulse.lastLedger !== null && (
            <span className="px-quiet">
              {" "}
              Last seen{" "}
              <span className="px-num">
                {ledgerFormat.format(pulse.lastLedger)}
              </span>
            </span>
          )}
        </span>
      )}
    </p>
  );
}

export function Hero() {
  const { state } = useWallet();

  return (
    <section className="px-hero" aria-labelledby="hero-title">
      <div className="px-hero-copy">
        <BinaryHeadline />
        <p className="px-lede">
          XORN decodes a Stellar transaction, simulates it on Testnet and
          compares what it would really do with what you independently said you
          meant, before anything is signed.
        </p>
        <div className="px-actions">
          <ConnectAction />
          <Link href="/inspector" className="px-button px-button-line">
            Open inspector
          </Link>
          <Link href="/docs" className="px-link">
            Read documentation
          </Link>
          <a
            href={appConfig.demoVideoUrl}
            className="px-link"
            target="_blank"
            rel="noopener noreferrer"
          >
            Watch the demo video
          </a>
        </div>
        {state.error && state.status !== "CONNECTED" && (
          <p className="px-alarm-text">{state.error.message}</p>
        )}
        <LedgerReadout />
      </div>
      <VerificationScene />
    </section>
  );
}
