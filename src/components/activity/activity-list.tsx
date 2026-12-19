"use client";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  readActivity,
  clearActivity,
  saveActivity,
} from "@/core/transactions/activity";
import { transactionStatusSchema } from "@/core/transactions/execution-model";
import { useWallet } from "@/providers/wallet-provider";
import { apiRequest } from "@/lib/api-client";
let revision = 0;
function subscribe(callback: () => void) {
  const update = () => {
    revision++;
    callback();
  };
  window.addEventListener("xorn:activity", update);
  window.addEventListener("storage", update);
  return () => {
    window.removeEventListener("xorn:activity", update);
    window.removeEventListener("storage", update);
  };
}
export function ActivityList() {
  const { state } = useWallet();
  return (
    <AccountActivity
      key={state.address ?? "disconnected"}
      source={state.address}
    />
  );
}
function AccountActivity({ source }: { source: string | null }) {
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  const version = useSyncExternalStore(
    subscribe,
    () => revision,
    () => -1,
  );
  const records = useMemo(
    () => (version < 0 || !source ? [] : readActivity(source)),
    [version, source],
  );
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <section className="activity-list">
      <p>
        Local XORN activity for the connected public account on Testnet. This is
        not complete blockchain history. Browser-stored labels are untrusted
        cached metadata; refresh for current network evidence.
      </p>
      {!source ? (
        <p>Connect Varial to view this account&apos;s local records.</p>
      ) : records.length === 0 ? (
        <p>No local transaction activity for this account.</p>
      ) : (
        <>
          <button
            className="wallet-text-action"
            onClick={() => clearActivity(source)}
          >
            Clear this account&apos;s local activity
          </button>
          <ul>
            {records.map((record) => (
              <li key={record.hash}>
                <strong>{record.status.replaceAll("_", " ")}</strong>
                <span className="wallet-address">{record.hash}</span>
                <span>Recorded {record.submittedAt}</span>
                <button
                  disabled={busy}
                  onClick={async () => {
                    const controller = new AbortController();
                    active.current = controller;
                    setBusy(true);
                    try {
                      const value = await apiRequest(
                        `/api/transactions/status?hash=${record.hash}`,
                        transactionStatusSchema,
                        { signal: controller.signal },
                      );
                      if (controller.signal.aborted) return;
                      if (value.hash !== record.hash) throw new Error();
                      if (
                        ["CONFIRMED", "FAILED"].includes(value.status) &&
                        (value.sourceAccount ??
                          value.receipt?.declared?.source) !== source
                      ) {
                        setMessage(
                          "This hash has a network outcome, but its source cannot be matched to this account. Local metadata was not updated.",
                        );
                        return;
                      }
                      if (["CONFIRMED", "FAILED"].includes(value.status))
                        saveActivity({
                          ...record,
                          status: value.status,
                          ledger: value.ledger,
                        });
                      setMessage(
                        `${value.hash}: network status ${value.status}${value.ledger ? ` at ledger ${value.ledger}` : ""}. ${value.limitations.join(" ")}`,
                      );
                    } catch {
                      if (!controller.signal.aborted)
                        setMessage(
                          "Network status unavailable. Keep the original hash and check again.",
                        );
                    } finally {
                      if (!controller.signal.aborted) setBusy(false);
                      if (active.current === controller) active.current = null;
                    }
                  }}
                >
                  Check this hash on Testnet
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {message && (
        <p role="status" className="wallet-address">
          {message}
        </p>
      )}
    </section>
  );
}
