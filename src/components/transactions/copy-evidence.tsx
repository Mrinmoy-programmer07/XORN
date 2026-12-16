"use client";
import { useState } from "react";
export function CopyEvidence({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  const [status, setStatus] = useState("");
  return (
    <div className="evidence-copy">
      <button
        type="button"
        className="wallet-text-action"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setStatus(`${label} copied.`);
          } catch {
            setStatus(
              "Copy unavailable. Select the technical details and copy manually.",
            );
          }
        }}
      >
        {label}
      </button>
      <span role="status">{status}</span>
    </div>
  );
}
