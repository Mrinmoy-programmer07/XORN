"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { apiRequest } from "@/lib/api-client";
import { useWallet } from "./wallet-provider";
import {
  submissionResultSchema,
  transactionStatusSchema,
  type TransactionStatus,
  type SubmissionResult,
} from "@/core/transactions/execution-model";
import {
  saveActivity,
  type ActivityRecord,
} from "@/core/transactions/activity";
type Tracking = {
  record: ActivityRecord;
  status: TransactionStatus | null;
  message: string;
  submission?: SubmissionResult;
  submissionError?: string;
};
type Execution = {
  tracking: Tracking | null;
  busy: boolean;
  broadcast: (body: unknown, record: ActivityRecord) => Promise<void>;
  check: () => Promise<void>;
  stop: () => void;
};
const Context = createContext<Execution | null>(null);
export function ExecutionProvider({ children }: { children: React.ReactNode }) {
  const { refreshBalances } = useWallet();
  const [tracking, setTracking] = useState<Tracking | null>(null),
    [busy, setBusy] = useState(false),
    [polling, setPolling] = useState(false);
  const current = useRef<Tracking | null>(null),
    submitting = useRef(false),
    active = useRef<AbortController | null>(null),
    refreshed = useRef(new Set<string>());
  useEffect(
    () => () => {
      active.current?.abort();
      active.current = null;
    },
    [],
  );
  const update = useCallback((value: Tracking) => {
    current.current = value;
    setTracking(value);
    saveActivity(value.record);
  }, []);
  const check = useCallback(async () => {
    const before = current.current;
    if (!before || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    try {
      const status = await apiRequest(
        `/api/transactions/status?hash=${before.record.hash}`,
        transactionStatusSchema,
        { signal: controller.signal, timeoutMs: 25000 },
      );
      if (
        controller.signal.aborted ||
        current.current?.record.hash !== before.record.hash ||
        status.hash !== before.record.hash
      )
        return;
      if (
        before.status &&
        ["CONFIRMED", "FAILED"].includes(before.status.status) &&
        !["CONFIRMED", "FAILED"].includes(status.status)
      ) {
        update({
          ...before,
          message: `Latest lookup: ${status.status}. Earlier verified ${before.status.status} evidence from ${before.status.observedAt} is retained; this lookup does not establish a reversal. RPC history has bounded retention.`,
        });
        return;
      }
      update({
        record: {
          ...before.record,
          status: status.status === "NOT_FOUND" ? "NOT_FOUND" : status.status,
          ledger: status.ledger,
        },
        status,
        submission: before.submission,
        submissionError: before.submissionError,
        message:
          status.status === "NOT_FOUND"
            ? "Not yet found in retained RPC history. This does not establish failure. Keep this hash."
            : "Status obtained from verified Testnet RPC.",
      });
      if (status.status === "CONFIRMED" || status.status === "FAILED")
        setPolling(false);
      if (
        status.status === "CONFIRMED" &&
        !refreshed.current.has(status.hash)
      ) {
        refreshed.current.add(status.hash);
        await refreshBalances().catch(() => {});
      }
    } catch {
      if (!controller.signal.aborted)
        update({
          ...before,
          message:
            "Status unavailable. Preserve this original hash and check again; do not create a replacement payment.",
        });
    } finally {
      if (active.current === controller) active.current = null;
    }
  }, [refreshBalances, update]);
  useEffect(() => {
    if (!polling) return;
    let disposed = false,
      timer: ReturnType<typeof setTimeout>,
      delay = 2000;
    const deadline = Date.now() + 120000;
    const tick = async () => {
      await check();
      if (disposed) return;
      if (Date.now() >= deadline) {
        setPolling(false);
        const value = current.current;
        if (value && !["CONFIRMED", "FAILED"].includes(value.record.status))
          update({
            ...value,
            message:
              "Polling ended without confirmation. Keep this hash and refresh manually. No replacement was created.",
          });
        return;
      }
      delay = Math.min(delay * 2, 10000);
      timer = setTimeout(tick, delay);
    };
    timer = setTimeout(tick, delay);
    return () => {
      disposed = true;
      clearTimeout(timer);
      active.current?.abort();
      active.current = null;
    };
  }, [polling, check, update]);
  const broadcast = useCallback(
    async (body: unknown, record: ActivityRecord) => {
      if (
        submitting.current ||
        (current.current &&
          !["CONFIRMED", "FAILED"].includes(current.current.record.status))
      )
        throw new Error(
          "An unresolved transaction is already tracked. Check its original hash before another payment.",
        );
      submitting.current = true;
      setBusy(true);
      setPolling(false);
      update({
        record,
        status: null,
        message:
          "Submission requested. Preserve this hash even if the connection is lost.",
      });
      try {
        const result = await apiRequest(
          "/api/transactions/submit",
          submissionResultSchema,
          { body, timeoutMs: 45000 },
        );
        if (result.hash !== record.hash || result.reviewId !== record.reviewId)
          throw new Error("Submission response identity mismatch");
        update({
          record: {
            ...record,
            status: result.state,
            ledger: result.status?.ledger ?? null,
          },
          status: result.status,
          submission: result,
          message: `RPC submission: ${result.submissionStatus}. ${result.limitations.join(" ")}`,
        });
        setPolling(!["CONFIRMED", "FAILED"].includes(result.state));
        if (
          result.state === "CONFIRMED" &&
          !refreshed.current.has(record.hash)
        ) {
          refreshed.current.add(record.hash);
          await refreshBalances().catch(() => {});
        }
      } catch (failure) {
        update({
          record: { ...record, status: "UNKNOWN_OUTCOME" },
          status: null,
          submissionError:
            failure instanceof Error
              ? failure.message
              : "The submission response could not be verified.",
          message:
            "Submission was not confirmed. Broadcast may have occurred. Check this exact hash; XORN will not automatically retry or create a replacement.",
        });
        setPolling(true);
      } finally {
        submitting.current = false;
        setBusy(false);
      }
    },
    [refreshBalances, update],
  );
  return (
    <Context.Provider
      value={{
        tracking,
        busy,
        broadcast,
        check,
        stop: () => setPolling(false),
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useExecution() {
  const value = useContext(Context);
  if (!value) throw new Error("ExecutionProvider required");
  return value;
}
