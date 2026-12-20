"use client";

import { useEffect, useState } from "react";
import {
  Equal,
  GitCompareArrows,
  Minus,
  Pause,
  Play,
  ShieldX,
  X,
} from "lucide-react";
import { useReducedMotion } from "@/ui/hooks/use-reduced-motion";
import { useVisible } from "@/ui/three/use-visible";

const examples = [
  {
    id: "match",
    label: "Matching intent",
    amount: "10 XLM",
    recipient: "Recipient A",
    detail: "These fields match. That never guarantees safety.",
  },
  {
    id: "amount",
    label: "Excess amount",
    amount: "100 XLM",
    recipient: "Recipient A",
    detail: "The predicted outflow exceeds your declared maximum.",
  },
  {
    id: "recipient",
    label: "Changed recipient",
    amount: "10 XLM",
    recipient: "Recipient B",
    detail: "The predicted recipient differs from the one you declared.",
  },
] as const;

type ExampleId = (typeof examples)[number]["id"];

const intent = {
  amount: "10 XLM",
  recipient: "Recipient A",
  network: "Testnet",
};

/**
 * Compact teaching illustration: a three-row diff of what you independently
 * declared against what an illustrative simulation predicts. It steps through
 * the examples on its own (paused on hover, focus, off-screen, hidden tab or
 * reduced motion). No wallet, RPC or analysis-engine calls.
 */
export function VerificationScene() {
  const [selected, setSelected] = useState<ExampleId>("amount");
  const [paused, setPaused] = useState(false);
  const [hidden, setHidden] = useState(false);
  const reduced = useReducedMotion();
  const { ref, visible } = useVisible<HTMLElement>();
  const example = examples.find((item) => item.id === selected)!;
  const mismatch = selected !== "match";
  const running = !paused && visible && !hidden && !reduced;
  const VerdictIcon = mismatch ? ShieldX : Minus;

  useEffect(() => {
    const sync = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  function advance() {
    setSelected(
      (current) =>
        examples[
          (examples.findIndex((item) => item.id === current) + 1) %
            examples.length
        ]!.id,
    );
  }

  const rows = [
    {
      field: "Outflow",
      declared: intent.amount,
      predicted: example.amount,
      different: selected === "amount",
    },
    {
      field: "Recipient",
      declared: intent.recipient,
      predicted: example.recipient,
      different: selected === "recipient",
    },
    {
      field: "Network",
      declared: intent.network,
      predicted: "Testnet",
      different: false,
    },
  ];

  return (
    <figure
      ref={ref}
      className="px-verification px-lens px-diff"
      data-running={running || undefined}
      data-mismatch={mismatch || undefined}
      aria-labelledby="review-caption"
    >
      <div className="px-lens-head">
        <GitCompareArrows size={18} aria-hidden="true" />
        <span>Illustrative example</span>
        <button
          type="button"
          className="px-lens-motion"
          aria-label={
            reduced
              ? "Illustration motion disabled by your preference"
              : paused
                ? "Resume illustration motion"
                : "Pause illustration motion"
          }
          onClick={() => setPaused((value) => !value)}
          disabled={reduced}
          title={reduced ? "Motion reduced by your preference" : undefined}
        >
          {paused || reduced ? (
            <Play size={14} aria-hidden="true" />
          ) : (
            <Pause size={14} aria-hidden="true" />
          )}
        </button>
      </div>

      <table className="px-diff-table">
        <caption className="sr-only">
          Your independent intent compared with an illustrative simulation
        </caption>
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">Field</span>
            </th>
            <th scope="col">Your independent intent</th>
            <th scope="col">Illustrative simulation</th>
            <th scope="col">
              <span className="sr-only">Comparison</span>
            </th>
          </tr>
        </thead>
        <tbody key={selected}>
          {rows.map((row) => (
            <tr key={row.field} data-different={row.different || undefined}>
              <th scope="row">{row.field}</th>
              <td>{row.declared}</td>
              <td className="px-diff-predicted">{row.predicted}</td>
              <td className="px-diff-mark">
                {row.different ? (
                  <X size={15} aria-label="Differs" />
                ) : (
                  <Equal size={15} aria-label="Same" />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div
        className="px-lens-result"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        <VerdictIcon size={20} aria-hidden="true" />
        <div>
          <strong>
            {mismatch ? "Intent mismatch" : "No illustrated mismatch"}
          </strong>
          <p>{example.detail}</p>
        </div>
      </div>

      <fieldset className="px-diff-examples">
        <legend className="sr-only">Change the example</legend>
        {examples.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={selected === item.id}
            onClick={() => setSelected(item.id)}
          >
            {item.label}
            {selected === item.id && !reduced && (
              <span
                key={item.id}
                className="px-diff-timer"
                aria-hidden="true"
                onAnimationEnd={advance}
              />
            )}
          </button>
        ))}
      </fieldset>

      <figcaption id="review-caption" className="px-review-caption">
        Stellar Testnet illustration. No live simulation has run here. A review
        never signs or submits. Each requires your separate approval.
      </figcaption>
    </figure>
  );
}
