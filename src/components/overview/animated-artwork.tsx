"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Pause, Play } from "lucide-react";
import { SculptureFallback } from "./sculpture-fallback";

const LiquidGlassScene = dynamic(() => import("./liquid-glass-scene"), {
  ssr: false,
  loading: () => <SculptureFallback />,
});

function subscribeMotion(callback: () => void) {
  const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  media?.addEventListener("change", callback);
  return () => media?.removeEventListener("change", callback);
}
function readMotion() {
  return (
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? true
  );
}
function subscribeVisibility(callback: () => void) {
  document.addEventListener("visibilitychange", callback);
  return () => document.removeEventListener("visibilitychange", callback);
}

export function AnimatedArtwork() {
  const container = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(true);
  const reducedMotion = useSyncExternalStore(
    subscribeMotion,
    readMotion,
    () => true,
  );
  const visible = useSyncExternalStore(
    subscribeVisibility,
    () => !document.hidden,
    () => true,
  );

  useEffect(() => {
    if (!container.current || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry?.isIntersecting ?? false),
      { threshold: 0.05 },
    );
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);

  const playing = !paused && !reducedMotion && visible && inView;
  return (
    <>
      <div ref={container} className="animated-artwork" aria-hidden="true">
        <LiquidGlassScene playing={playing} />
      </div>
      <div className="artwork-controls">
        <span>{reducedMotion ? "Reduced motion" : "Sculpture"}</span>
        <button
          type="button"
          onClick={() => setPaused((value) => !value)}
          aria-label={
            paused ? "Resume sculpture animation" : "Pause sculpture animation"
          }
          disabled={reducedMotion}
        >
          {paused || reducedMotion ? (
            <Play size={15} aria-hidden="true" />
          ) : (
            <Pause size={15} aria-hidden="true" />
          )}
        </button>
      </div>
    </>
  );
}
