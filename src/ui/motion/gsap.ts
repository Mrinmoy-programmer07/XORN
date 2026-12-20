"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import { useGSAP } from "@gsap/react";

// ScrollTrigger reads matchMedia on registration; skip where it is absent.
if (typeof window !== "undefined" && typeof window.matchMedia === "function")
  gsap.registerPlugin(ScrollTrigger, SplitText, ScrambleTextPlugin, useGSAP);

/** Motion runs only where matchMedia exists and motion is welcome. */
export const MOTION_OK = "(prefers-reduced-motion: no-preference)";
export const canAnimate = () =>
  typeof window !== "undefined" && typeof window.matchMedia === "function";

export const EASE = "power3.out";

export { gsap, ScrollTrigger, SplitText, useGSAP };
