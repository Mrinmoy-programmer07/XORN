"use client";

import { Children, useCallback, useEffect, useRef, useState } from "react";

/**
 * Horizontal rail of floating cards: scroll, swipe, drag or use the
 * buttons. Cards tilt as they pass the centre (CSS scroll timeline).
 */
export function CardRail({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  const track = useRef<HTMLUListElement>(null);
  const drag = useRef<{ x: number; left: number } | null>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  const items = Children.toArray(children);

  const sync = useCallback(() => {
    const node = track.current;
    if (!node) return;
    setEdges({
      start: node.scrollLeft <= 4,
      end: node.scrollLeft + node.clientWidth >= node.scrollWidth - 4,
    });
  }, []);

  useEffect(() => {
    const node = track.current;
    if (!node) return;
    const frame = requestAnimationFrame(sync);
    node.addEventListener("scroll", sync, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      node.removeEventListener("scroll", sync);
    };
  }, [sync]);

  function page(direction: 1 | -1) {
    const node = track.current;
    if (!node) return;
    node.scrollBy({
      left: direction * node.clientWidth * 0.8,
      behavior: "smooth",
    });
  }

  return (
    <div
      className="px-rail"
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
    >
      <div className="px-rail-controls">
        <button
          type="button"
          className="px-round"
          aria-label="Previous cards"
          disabled={edges.start}
          onClick={() => page(-1)}
        >
          ←
        </button>
        <button
          type="button"
          className="px-round"
          aria-label="Next cards"
          disabled={edges.end}
          onClick={() => page(1)}
        >
          →
        </button>
      </div>
      <ul
        ref={track}
        className="px-rail-track"
        onPointerDown={(event) => {
          if (event.pointerType !== "mouse" || !track.current) return;
          drag.current = { x: event.clientX, left: track.current.scrollLeft };
        }}
        onPointerMove={(event) => {
          if (!drag.current || !track.current) return;
          track.current.scrollLeft =
            drag.current.left - (event.clientX - drag.current.x);
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerLeave={() => {
          drag.current = null;
        }}
      >
        {items.map((item, index) => (
          <li
            key={index}
            className="px-rail-item"
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${items.length}`}
          >
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
