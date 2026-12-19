"use client";
import { useMemo, useSyncExternalStore } from "react";
import { policyInputSchema } from "@/core/security/policy";
const key = "xorn.policy.TESTNET";
function subscribe(callback: () => void) {
  window.addEventListener("xorn:policy", callback);
  return () => window.removeEventListener("xorn:policy", callback);
}
function snapshot() {
  try {
    return sessionStorage.getItem(key) ?? "{}";
  } catch {
    return "{}";
  }
}
export function usePolicyPreferences() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => "{}");
  return useMemo(() => {
    try {
      return policyInputSchema.parse(JSON.parse(raw));
    } catch {
      return {};
    }
  }, [raw]);
}
export function savePolicyPreferences(input: unknown) {
  const value = policyInputSchema.parse(input);
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new Event("xorn:policy"));
  } catch {
    /* No persisted preference if storage is unavailable. */
  }
}
