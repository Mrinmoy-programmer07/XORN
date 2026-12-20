"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";

const PortalScene = dynamic(() => import("@/ui/three/portal-scene"), {
  ssr: false,
});

type Phase = "idle" | "playing" | "leaving";

/**
 * "Welcome to XORN": plays once per browser session, before the site.
 * The gate script in the root layout decides before first paint; reduced
 * motion and missing WebGL never see it. Skip, Escape, Enter or a click
 * end it at once. It is decorative: the page underneath stays in the
 * accessibility tree and reachable by keyboard.
 */
export function PortalIntro() {
  const [phase, setPhase] = useState<Phase>("idle");

  useEffect(() => {
    if (document.documentElement.dataset.intro !== "1") return;
    try {
      sessionStorage.setItem("xorn:intro", "seen");
    } catch {
      /* storage unavailable: still play once for this page load */
    }
    const frame = requestAnimationFrame(() => setPhase("playing"));
    return () => cancelAnimationFrame(frame);
  }, []);

  const finish = useCallback(() => {
    setPhase((current) => (current === "playing" ? "leaving" : current));
  }, []);

  useEffect(() => {
    if (phase === "leaving") {
      delete document.documentElement.dataset.intro;
      window.dispatchEvent(new Event("xorn:intro-done"));
      const timer = window.setTimeout(() => setPhase("idle"), 520);
      return () => window.clearTimeout(timer);
    }
    if (phase !== "playing") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.key === "Enter") finish();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, finish]);

  return (
    <div
      className="px-intro"
      data-phase={phase}
      aria-hidden={phase === "idle" ? true : undefined}
      onClick={finish}
    >
      {phase !== "idle" && (
        <>
          <PortalScene onDone={finish} />
          <p className="px-intro-welcome" aria-hidden="true">
            Welcome to
          </p>
          <button
            type="button"
            className="px-intro-skip"
            onClick={(event) => {
              event.stopPropagation();
              finish();
            }}
          >
            Skip intro
          </button>
        </>
      )}
    </div>
  );
}
