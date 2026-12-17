"use client";
import { useState } from "react";
import { nativeContractId } from "@/core/transactions/input";
export interface ManualIntentFields {
  source: string;
  recipient: string;
  contract: string;
  amount: string;
  maximumOutflow: string;
  maximumFee: string;
  enabled: boolean;
}
export function useManualIntent(invalidate: () => void) {
  const [fields, setFields] = useState<ManualIntentFields>({
    source: "",
    recipient: "",
    contract: nativeContractId(),
    amount: "",
    maximumOutflow: "",
    maximumFee: "",
    enabled: false,
  });
  function update(key: keyof ManualIntentFields, value: string | boolean) {
    invalidate();
    setFields((f) => ({ ...f, [key]: value }));
  }
  function snapshot() {
    const now = new Date();
    return fields.enabled
      ? {
          schemaVersion: "1.1",
          id: crypto.randomUUID(),
          network: "TESTNET",
          sourceAccount: fields.source,
          action: "CONTRACT_INVOCATION",
          intendedAction: "TOKEN_TRANSFER",
          expectedAsset: { kind: "CONTRACT", contractId: fields.contract },
          expectedRecipients: [fields.recipient],
          expectedAmount: fields.amount,
          maximumOutflow: fields.maximumOutflow,
          maximumFee: fields.maximumFee,
          permittedContracts: [fields.contract],
          permittedAuthorizationActions: ["transfer"],
          tokenDecimals: 7,
          createdAt: now.toISOString(),
          expiresAt: new Date(now.getTime() + 300000).toISOString(),
        }
      : undefined;
  }
  return { fields, update, snapshot };
}
export function IndependentIntentFields({
  value: v,
  update,
}: {
  value: ManualIntentFields;
  update: (key: keyof ManualIntentFields, value: string | boolean) => void;
}) {
  return (
    <fieldset className="independent-intent">
      <legend>Independent expectations</legend>
      <label>
        <input
          type="checkbox"
          checked={v.enabled}
          onChange={(e) => update("enabled", e.target.checked)}
        />{" "}
        Verify separately declared intent
      </label>
      <p>
        Leave unchecked for observational analysis. These expectations are
        entered independently; XDR does not populate them. The native asset
        contract is a fixed supported registry identity, not a decoded
        expectation.
      </p>
      {v.enabled && (
        <div className="transaction-form">
          {(
            [
              ["source", "Expected source public account"],
              ["recipient", "Expected recipient public account"],
              ["contract", "Expected asset and allowed contract"],
              ["amount", "Expected exact amount in base units"],
              ["maximumOutflow", "Maximum gross outflow in base units"],
              ["maximumFee", "Maximum fee in stroops"],
            ] as const
          ).map(([key, label]) => (
            <div key={key}>
              <label htmlFor={`intent-${key}`}>{label}</label>
              <input
                id={`intent-${key}`}
                value={v[key]}
                maxLength={
                  key === "source" || key === "recipient" || key === "contract"
                    ? 56
                    : 19
                }
                onChange={(e) => update(key, e.target.value)}
                autoComplete="off"
                spellCheck={false}
              />
            </div>
          ))}
          <p>
            Native XLM has 7 decimals: 1 XLM = 10000000 base units. Only the
            transfer authorization action is permitted. Captured expectations
            expire in five minutes.
          </p>
        </div>
      )}
    </fieldset>
  );
}
