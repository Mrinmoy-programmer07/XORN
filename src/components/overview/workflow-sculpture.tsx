"use client";

import { useState } from "react";
import { Fingerprint, ScanLine, GitCompareArrows } from "lucide-react";
import { GlassPanel } from "@/components/ui/glass-panel";
import { AnimatedArtwork } from "./animated-artwork";

const stages = [
  {
    name: "Intent",
    icon: Fingerprint,
    title: "Your intent comes first.",
    description:
      "Independently declare the action, asset, recipient, and limits you expect. This planned workflow never takes intent from an untrusted transaction.",
  },
  {
    name: "Evidence",
    icon: ScanLine,
    title: "Evidence, with its limits.",
    description:
      "Decoding and supported Testnet simulation expose proposed behavior. Missing or unsupported evidence must stay inconclusive.",
  },
  {
    name: "Review",
    icon: GitCompareArrows,
    title: "Make the differences visible.",
    description:
      "The planned verification engine will compare evidence with your declaration. No result will guarantee safety or future execution.",
  },
];

export function WorkflowSculpture() {
  const [selected, setSelected] = useState(0);
  const stage = stages[selected]!;
  const Icon = stage.icon;
  return (
    <div className="sculpture-stage">
      <div className="sculpture-orbit orbit-one" aria-hidden="true" />
      <div className="sculpture-orbit orbit-two" aria-hidden="true" />
      <AnimatedArtwork />
      <GlassPanel className="floating-label intent-label">
        <Fingerprint size={21} aria-hidden="true" />
        <span>
          Independent
          <br />
          <strong>by intention.</strong>
        </span>
      </GlassPanel>
      <GlassPanel className="floating-label evidence-label">
        <ScanLine size={21} aria-hidden="true" />
        <span>
          Understand
          <br />
          <strong>before signing.</strong>
        </span>
      </GlassPanel>
      <GlassPanel className="workflow-console">
        <div className="workflow-console-top">
          <span>Planned workflow</span>
          <span>Stellar / Soroban</span>
        </div>
        <div
          className="workflow-switch"
          role="group"
          aria-label="Explore the planned workflow"
        >
          {stages.map(({ name }, index) => (
            <button
              key={name}
              type="button"
              aria-pressed={selected === index}
              onClick={() => setSelected(index)}
            >
              <span className="step-index">0{index + 1}</span>
              {name}
            </button>
          ))}
        </div>
        <div
          className="workflow-explanation"
          aria-live="polite"
          aria-atomic="true"
        >
          <Icon size={25} aria-hidden="true" />
          <div>
            <h2>{stage.title}</h2>
            <p>{stage.description}</p>
          </div>
        </div>
      </GlassPanel>
    </div>
  );
}
