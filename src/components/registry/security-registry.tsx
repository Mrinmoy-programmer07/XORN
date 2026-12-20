"use client";
import { useEffect, useRef, useState } from "react";
import { RegistryAddress } from "./registry-address";
import { apiRequest } from "@/lib/api-client";
import {
  registryInfoSchema,
  registryVerifyInput,
  registryVerifyResult,
} from "@/core/registry/contracts";
import type { z } from "zod";

export function SecurityRegistry() {
  const [info, setInfo] = useState<z.infer<typeof registryInfoSchema> | null>(
    null,
  );
  const [author, setAuthor] = useState(""),
    [fingerprint, setFingerprint] = useState("");
  const [result, setResult] = useState<z.infer<
    typeof registryVerifyResult
  > | null>(null);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void apiRequest("/api/registry/info", registryInfoSchema, {
      signal: controller.signal,
    })
      .then((value) => {
        if (!controller.signal.aborted) setInfo(value);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError("Registry status unavailable. Reload to retry.");
      });
    return () => {
      controller.abort();
      active.current?.abort();
    };
  }, []);
  function edit(field: "author" | "fingerprint", value: string) {
    active.current?.abort();
    active.current = null;
    setBusy(false);
    setResult(null);
    setError("");
    if (field === "author") setAuthor(value);
    else setFingerprint(value);
  }
  async function verify(event: React.FormEvent) {
    event.preventDefault();
    if (active.current) return;
    const parsed = registryVerifyInput.safeParse({ author, fingerprint });
    if (!parsed.success) {
      setError(
        "Enter a checksum-valid public G/C address and exactly 64 lowercase hexadecimal fingerprint characters.",
      );
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const value = await apiRequest(
        "/api/registry/verify",
        registryVerifyResult,
        { body: parsed.data, signal: controller.signal },
      );
      if (!controller.signal.aborted) {
        setInfo(value.registry);
        setResult(value);
      }
    } catch {
      if (!controller.signal.aborted)
        setError(
          "Registration lookup unavailable. No existence claim can be made; try again.",
        );
    } finally {
      if (active.current === controller) {
        active.current = null;
        setBusy(false);
      }
    }
  }
  return (
    <section
      id="security-registry"
      className="execution-panel transaction-form"
      aria-labelledby="registry-heading"
    >
      <h2 id="registry-heading">Security Registry</h2>
      <p>XORN Security Attestation Registry · Stellar Testnet</p>
      <p>
        User-authored report fingerprint registration. A registration is not an
        XORN endorsement, proof of safety or permission to execute.
      </p>
      <p role="status">
        {info
          ? `Contract availability: ${info.availability.replaceAll("_", " ")}`
          : "Checking registry availability…"}
      </p>
      {info?.availability === "AVAILABLE" ? (
        <>
          <p>
            Verified schema version {info.version} · observed ledger{" "}
            {info.ledger}
          </p>
          <RegistryAddress
            address={info.contractId!}
            explorerUrl={info.explorerUrl!}
          />
        </>
      ) : (
        <p>
          {info?.availability === "NOT_CONFIGURED"
            ? "No registry deployment is configured. Verification becomes available after an approved deployment is independently checked."
            : info
              ? "Verified registry identity is unavailable. No lookup result is assumed."
              : "Availability checks are read-only and do not request wallet access."}
        </p>
      )}
      <form onSubmit={(event) => void verify(event)}>
        <label htmlFor="registry-author">Author public address</label>
        <input
          id="registry-author"
          value={author}
          maxLength={56}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => edit("author", e.target.value)}
        />
        <label htmlFor="registry-fingerprint">
          Report fingerprint (32 bytes, lowercase hex)
        </label>
        <input
          id="registry-fingerprint"
          value={fingerprint}
          maxLength={64}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => edit("fingerprint", e.target.value)}
        />
        <button
          type="submit"
          className="wallet-action"
          disabled={busy || info?.availability !== "AVAILABLE"}
        >
          {busy ? "Checking registration…" : "Verify Registration"}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {result && (
        <div aria-live="polite">
          <h3>{result.status.replaceAll("_", " ")}</h3>
          {result.record ? (
            <dl>
              <dt>Author</dt>
              <dd className="wallet-address">{result.record.author}</dd>
              <dt>Fingerprint</dt>
              <dd className="wallet-address">{result.record.fingerprint}</dd>
              <dt>Registration ledger</dt>
              <dd>{result.record.ledger}</dd>
              <dt>Registration timestamp (Unix seconds)</dt>
              <dd>{result.record.timestamp}</dd>
            </dl>
          ) : (
            <p>
              {result.status === "ABSENT_OR_ARCHIVED"
                ? "No accessible entry was returned. Absence and archival cannot be distinguished by this ledger read; this is not a verified false result."
                : "No registration evidence is available."}
            </p>
          )}
        </div>
      )}
      <p>
        Read-only website integration. Registration uses a separately approved
        developer CLI workflow; Varial registration is not supported. Records
        may archive and Testnet can reset.
      </p>
    </section>
  );
}
