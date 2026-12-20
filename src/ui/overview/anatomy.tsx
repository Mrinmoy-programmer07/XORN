"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/ui/hooks/use-reduced-motion";
import type { ExplodedLayerSpec } from "@/ui/three/exploded-scene";
import { ScrollTrigger } from "@/ui/motion/gsap";

const ExplodedScene = dynamic(() => import("@/ui/three/exploded-scene"), {
  ssr: false,
  loading: () => <div className="px-canvas-fallback" aria-hidden="true" />,
});

type Layer = ExplodedLayerSpec & { name: string; detail: string };

const layers: readonly Layer[] = [
  {
    id: "envelope",
    name: "Unsigned envelope",
    detail:
      "The transaction XDR exactly as it arrived. XORN never edits a reviewed transaction; any change voids the review.",
    card: {
      kicker: "Layer 1",
      title: "Envelope",
      rows: [
        { key: "xdr", value: "AAAAAgAAAAB…" },
        { key: "state", value: "unsigned" },
      ],
    },
  },
  {
    id: "decode",
    name: "Structural decode",
    detail:
      "Operations, accounts, exact amounts and Soroban calls are read structurally, with integer arithmetic only.",
    card: {
      kicker: "Layer 2",
      title: "Decode",
      rows: [
        { key: "op", value: "invokeHostFunction" },
        { key: "call", value: "transfer()" },
      ],
    },
  },
  {
    id: "simulate",
    name: "Testnet simulation",
    detail:
      "A real Testnet simulation shows asset movement, requested authorization and diagnostics. Contract events stay untrusted evidence.",
    card: {
      kicker: "Layer 3",
      title: "Simulate",
      rows: [
        { key: "auth", value: "requested" },
        { key: "events", value: "untrusted" },
      ],
    },
  },
  {
    id: "intent",
    name: "Declared intent",
    detail:
      "What you said you meant, captured before you look at the transaction, so the transaction cannot write it for you.",
    card: {
      kicker: "Layer 4",
      title: "Intent",
      rows: [
        { key: "send", value: "10 XLM" },
        { key: "to", value: "Recipient A" },
      ],
      tone: "signal",
    },
  },
  {
    id: "rules",
    name: "Deterministic rules",
    detail:
      "Fixed rules compare the evidence with your intent and policy. The same input always gives the same findings.",
    card: {
      kicker: "Layer 5",
      title: "Rules",
      rows: [
        { key: "amount", value: "= intent?" },
        { key: "recipient", value: "= intent?" },
      ],
    },
  },
  {
    id: "verdict",
    name: "Verdict",
    detail:
      "Pass, caution, blocked or inconclusive. Inconclusive is never safe, and no flags is not a guarantee.",
    card: {
      kicker: "Layer 6 · example",
      title: "Verdict",
      rows: [{ key: "mode", value: "fail-closed" }],
      stamp: { text: "Blocked", alarm: true },
      tone: "ink",
    },
  },
];

/**
 * The centrepiece: one transaction, exploded into the six layers of a
 * review. Pinned while scrolling on wide screens: scrolling first pulls the
 * layers apart, then walks through them. Tabs work everywhere.
 */
export function Anatomy() {
  const section = useRef<HTMLElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const reduced = useReducedMotion();
  const [pinned, setPinned] = useState(false);
  const [spread, setSpread] = useState(0);
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia(
      "(min-width: 901px) and (prefers-reduced-motion: no-preference)",
    );
    const sync = () => setPinned(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!pinned || !section.current) return;
    const trigger = ScrollTrigger.create({
      trigger: section.current,
      start: "top top",
      end: "bottom bottom",
      onUpdate: ({ progress }) => {
        setSpread(Math.min(1, progress / 0.3));
        if (progress > 0.3)
          setActive(
            Math.min(
              layers.length - 1,
              Math.floor(((progress - 0.3) / 0.7) * layers.length),
            ),
          );
      },
    });
    return () => trigger.kill();
  }, [pinned]);

  function choose(next: number, focus = false) {
    const index = (next + layers.length) % layers.length;
    setActive(index);
    if (focus) tabs.current[index]?.focus();
  }

  const current = layers[active]!;

  return (
    <section
      ref={section}
      className="px-anatomy"
      data-pinned={pinned || undefined}
      aria-labelledby="anatomy-title"
    >
      <div className="px-anatomy-sticky">
        <div className="px-anatomy-head">
          <p className="px-kicker" aria-hidden="true">
            <span className="px-num">02</span>
          </p>
          <h2 id="anatomy-title" className="px-h2">
            Anatomy of a review
          </h2>
        </div>
        <div className="px-anatomy-stage">
          <ExplodedScene
            layers={layers}
            spread={pinned ? spread : 1}
            active={active}
            onSelect={(index) => choose(index)}
            reduced={reduced}
          />
        </div>
        <div className="px-anatomy-legend">
          <div
            role="tablist"
            aria-label="Review layers"
            aria-orientation="vertical"
          >
            {layers.map((layer, index) => (
              <button
                key={layer.id}
                ref={(node) => {
                  tabs.current[index] = node;
                }}
                type="button"
                role="tab"
                id={`layer-tab-${layer.id}`}
                aria-selected={index === active}
                aria-controls="layer-panel"
                tabIndex={index === active ? 0 : -1}
                className="px-layer-tab"
                onClick={() => choose(index)}
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown" || event.key === "ArrowRight")
                    choose(active + 1, true);
                  else if (event.key === "ArrowUp" || event.key === "ArrowLeft")
                    choose(active - 1, true);
                  else if (event.key === "Home") choose(0, true);
                  else if (event.key === "End") choose(layers.length - 1, true);
                  else return;
                  event.preventDefault();
                }}
              >
                <span className="px-num" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                {layer.name}
              </button>
            ))}
          </div>
          <div
            id="layer-panel"
            role="tabpanel"
            aria-labelledby={`layer-tab-${current.id}`}
            className="px-layer-panel"
            key={current.id}
          >
            <h3 className="px-h3">{current.name}</h3>
            <p>{current.detail}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
