"use client";
import { useState } from "react";

export function RegistryAddress({
  address,
  explorerUrl,
}: {
  address: string;
  explorerUrl: string;
}) {
  const [notice, setNotice] = useState("");
  return (
    <>
      <p className="wallet-address">{address}</p>
      <button
        type="button"
        className="wallet-action"
        onClick={() =>
          void (async () => {
            try {
              await navigator.clipboard.writeText(address);
              setNotice("Contract address copied.");
            } catch {
              setNotice("Copy unavailable; select the displayed address.");
            }
          })()
        }
      >
        Copy contract address
      </button>{" "}
      <a href={explorerUrl} target="_blank" rel="noopener noreferrer">
        View verified Testnet contract
      </a>
      {notice && <p role="status">{notice}</p>}
    </>
  );
}
