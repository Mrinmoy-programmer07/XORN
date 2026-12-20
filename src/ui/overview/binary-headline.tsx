"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "@/ui/hooks/use-reduced-motion";

const lines = ["Know what", "you sign,", "before you sign."] as const;

/** Stable letter slots let binary decode without changing word widths. */
export function BinaryHeadline() {
  const heading = useRef<HTMLHeadingElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const glyphs = Array.from(
      heading.current?.querySelectorAll<HTMLElement>("[data-binary-letter]") ??
        [],
    );
    const settle = () => {
      glyphs.forEach((glyph) => {
        glyph.textContent = glyph.dataset.binaryLetter!;
        delete glyph.dataset.decoding;
      });
    };
    if (reduced) {
      settle();
      return;
    }

    let frame = 0;
    let started = false;
    let firstFrame: number | undefined;
    let lastStep = -1;
    let fallback: ReturnType<typeof setTimeout> | undefined;

    const paint = (elapsed: number) => {
      const revealed = Math.floor(
        Math.max(0, (elapsed - 180) / 1220) * glyphs.length,
      );
      glyphs.forEach((glyph, index) => {
        const resolved = index < revealed;
        glyph.textContent = resolved
          ? glyph.dataset.binaryLetter!
          : String((Math.floor(elapsed / 65) + index * 7) % 2);
        if (resolved) delete glyph.dataset.decoding;
        else glyph.dataset.decoding = "true";
      });
    };
    const tick = (time: number) => {
      firstFrame ??= time;
      const elapsed = time - firstFrame;
      if (elapsed >= 1450) {
        settle();
        return;
      }
      const step = Math.floor(elapsed / 65);
      if (step !== lastStep) {
        paint(elapsed);
        lastStep = step;
      }
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      if (started) return;
      started = true;
      clearTimeout(fallback);
      paint(0);
      frame = requestAnimationFrame(tick);
    };

    if (document.documentElement.dataset.intro === "1") {
      window.addEventListener("xorn:intro-done", start, { once: true });
      fallback = setTimeout(start, 6000);
    } else start();

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(fallback);
      window.removeEventListener("xorn:intro-done", start);
      settle();
    };
  }, [reduced]);

  return (
    <h1
      ref={heading}
      id="hero-title"
      className="px-display px-headline"
      aria-label="Know what you sign, before you sign."
    >
      {lines.map((line, index) => (
        <span
          key={line}
          className={`px-line${index === 2 ? " px-line-signal" : ""}`}
          aria-hidden="true"
        >
          {line.split(" ").map((word, wordIndex) => (
            <span key={`${wordIndex}-${word}`}>
              {wordIndex > 0 && " "}
              <span className="px-binary-word">
                {Array.from(word).map((letter, letterIndex) => (
                  <span
                    className="px-binary-cell"
                    data-letter={letter}
                    key={letterIndex}
                  >
                    <span
                      className="px-binary-glyph"
                      data-binary-letter={
                        /[a-z]/i.test(letter) ? letter : undefined
                      }
                    >
                      {letter}
                    </span>
                  </span>
                ))}
              </span>
            </span>
          ))}
          {index < lines.length - 1 && " "}
        </span>
      ))}
    </h1>
  );
}
