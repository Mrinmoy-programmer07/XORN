"use client";

import { useEffect, useRef, useState } from "react";

/** Pauses a canvas while it is off-screen. */
export function useVisible<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(!!entry?.isIntersecting),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return { ref, visible };
}

/** Bumps once the display font has loaded, so canvas text redraws in it. */
export function useFontEpoch(load: () => Promise<void>) {
  const [epoch, setEpoch] = useState(0);
  useEffect(() => {
    let alive = true;
    void load().then(() => {
      if (alive) setEpoch(1);
    });
    return () => {
      alive = false;
    };
  }, [load]);
  return epoch;
}
