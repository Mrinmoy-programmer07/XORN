"use client";

import { useRef } from "react";
import {
  EASE,
  MOTION_OK,
  ScrollTrigger,
  SplitText,
  canAnimate,
  gsap,
  useGSAP,
} from "./gsap";

/**
 * Scroll choreography for the Overview, in one place:
 * word-by-word section titles,
 * cards that rise and stack, a marquee that speeds up with scroll velocity
 * and a closing title that grows into view. Content is in the DOM and
 * visible without JavaScript or with reduced motion.
 */
export function OverviewMotion({ children }: { children: React.ReactNode }) {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (!canAnimate()) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const root = scope.current!;
        const q = gsap.utils.selector(root);

        /* Marquee: steady loop that surges with scroll velocity. */
        const loop = gsap.to(q(".px-marquee-track"), {
          xPercent: -100,
          ease: "none",
          duration: 38,
          repeat: -1,
        });
        ScrollTrigger.create({
          trigger: q(".px-marquee")[0],
          start: "top bottom",
          end: "bottom top",
          onUpdate: (self) => {
            const boost = 1 + Math.min(6, Math.abs(self.getVelocity()) / 400);
            gsap.to(loop, { timeScale: boost, duration: 0.2, overwrite: true });
            gsap.to(loop, {
              timeScale: 1,
              duration: 1.2,
              delay: 0.2,
              overwrite: false,
            });
          },
        });

        /* Section titles rise word by word. */
        const splits: SplitText[] = [];
        q(".px-h2, .px-close-title").forEach((title) => {
          const split = SplitText.create(title, {
            type: "words",
            mask: "words",
            aria: "auto",
          });
          splits.push(split);
          gsap.from(split.words, {
            yPercent: 110,
            duration: 0.9,
            ease: EASE,
            stagger: 0.06,
            scrollTrigger: { trigger: title, start: "top 85%" },
          });
        });

        /* Section intros and status rows fade up. */
        q(
          ".px-section-head .px-lede, .px-checks-head .px-lede, .px-status-grid > div, .px-close p, .px-close .px-button",
        ).forEach((node) =>
          gsap.from(node, {
            y: 28,
            autoAlpha: 0,
            duration: 0.8,
            ease: EASE,
            scrollTrigger: { trigger: node, start: "top 90%" },
          }),
        );

        /* Floating cards arrive with a tilt, in batches. */
        ScrollTrigger.batch(q(".px-scenario, .px-mode"), {
          start: "top 88%",
          once: true,
          onEnter: (batch) =>
            gsap.from(batch, {
              y: 80,
              rotationX: -18,
              autoAlpha: 0,
              transformPerspective: 900,
              duration: 1,
              ease: EASE,
              stagger: 0.08,
            }),
        });

        /* Stacked checks: each card settles back as the next one lands. */
        const items = q(".px-stack-item");
        items.forEach((item, index) => {
          const next = items[index + 1];
          const card = item.querySelector(".px-stack-card");
          if (!next || !card) return;
          gsap.to(card, {
            scale: 0.93,
            y: -16,
            transformOrigin: "50% 0%",
            ease: "none",
            scrollTrigger: {
              trigger: next,
              start: "top 85%",
              end: "top 25%",
              scrub: true,
            },
          });
        });

        /* The closing title grows into the ink band. */
        gsap.from(q(".px-close-title"), {
          scale: 0.86,
          transformOrigin: "left bottom",
          ease: "none",
          scrollTrigger: {
            trigger: q(".px-close")[0],
            start: "top bottom",
            end: "top 30%",
            scrub: true,
          },
        });

        return () => {
          splits.forEach((split) => split.revert());
        };
      });
    },
    { scope },
  );

  return (
    <div ref={scope} className="px-overview">
      {children}
    </div>
  );
}
