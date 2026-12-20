"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import { MOTION_OK, ScrollTrigger, canAnimate, gsap } from "./gsap";

/**
 * Lenis smooth scrolling, driven by GSAP's ticker so ScrollTrigger and the
 * page move on the same frame. Off under reduced motion; native scrolling
 * (keyboard, find-in-page, anchors) keeps working either way.
 */
export function SmoothScroll() {
  useEffect(() => {
    if (!canAnimate() || !window.matchMedia(MOTION_OK).matches) return;
    const lenis = new Lenis({
      lerp: 0.11,
      anchors: { offset: -72 },
      prevent: (node) =>
        !!node.closest?.(
          ".px-pop, .px-rail-track, .px-legacy textarea, [data-lenis-prevent]",
        ),
    });
    const off = lenis.on("scroll", ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      off();
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, []);
  return null;
}
