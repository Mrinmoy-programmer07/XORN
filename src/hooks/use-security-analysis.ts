"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { securityResponseSchema, type SecurityResponse } from "@/core/security";
import { securityIntentSchema } from "@/core/security/intent";
import { resolvePolicy, type PolicyInput } from "@/core/security/policy";
export interface SecurityRequest {
  xdr: string;
  expectedHash: string;
  intent?: unknown;
  policy?: PolicyInput;
  wallet?: { account: string; passphrase: string };
}
export function useSecurityAnalysis() {
  const [response, setResponse] = useState<SecurityResponse | null>(null),
    [loading, setLoading] = useState(false),
    [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  const invalidate = useCallback((message = "") => {
    active.current?.abort();
    active.current = null;
    setResponse(null);
    setLoading(false);
    setError(message);
  }, []);
  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => {
    if (!response?.security.expiresAt) return;
    const timer = setTimeout(
      () => invalidate("Review expired. Simulate and verify again."),
      Math.max(0, Date.parse(response.security.expiresAt) - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [response, invalidate]);
  const run = useCallback(async (input: SecurityRequest) => {
    if (active.current) return null;
    const controller = new AbortController();
    active.current = controller;
    setResponse(null);
    setLoading(true);
    setError("");
    try {
      const intent = input.intent
          ? securityIntentSchema.parse(input.intent)
          : undefined,
        policy = resolvePolicy(input.policy);
      const reply = await fetch("/api/security/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          xdr: input.xdr,
          network: "TESTNET",
          ...(intent ? { intent } : {}),
          ...(input.policy ? { policy: input.policy } : {}),
          ...(input.wallet ? { wallet: input.wallet } : {}),
        }),
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(45000),
        ]),
      });
      const body: unknown = await reply.json();
      if (controller.signal.aborted) return null;
      const parsed = securityResponseSchema.safeParse(body);
      if (!reply.ok || !parsed.success)
        throw new Error(
          "Security analysis unavailable or invalid. Check intent, policy and Testnet connectivity.",
        );
      const value = parsed.data,
        s = value.security;
      if (
        s.originalTransactionHash !== input.expectedHash ||
        JSON.stringify(s.walletContext) !==
          JSON.stringify(input.wallet ?? null) ||
        JSON.stringify(s.intent) !== JSON.stringify(intent ?? null) ||
        JSON.stringify(s.policy) !== JSON.stringify(policy) ||
        !s.expiresAt ||
        Date.parse(s.expiresAt) <= Date.now()
      )
        throw new Error(
          "Security report is stale or does not match the transaction, intent or policy.",
        );
      if (controller.signal.aborted) return null;
      setResponse(value);
      return value;
    } catch (e) {
      if (!controller.signal.aborted)
        setError(e instanceof Error ? e.message : "Security analysis failed.");
      return null;
    } finally {
      if (active.current === controller) {
        active.current = null;
        setLoading(false);
      }
    }
  }, []);
  return { response, loading, error, run, invalidate };
}
