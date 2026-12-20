import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BinaryHeadline } from "@/ui/overview/binary-headline";

function preference(reduced: boolean) {
  vi.stubGlobal("matchMedia", () => ({
    matches: reduced,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  delete document.documentElement.dataset.intro;
});

describe("binary headline", () => {
  it("decodes binary into the exact letters while keeping its accessible name stable", () => {
    vi.useFakeTimers();
    preference(false);
    const { container } = render(<BinaryHeadline />);
    const heading = screen.getByRole("heading", {
      level: 1,
      name: "Know what you sign, before you sign.",
    });
    const glyphs = Array.from(
      container.querySelectorAll<HTMLElement>("[data-binary-letter]"),
    );
    expect(glyphs.length).toBeGreaterThan(0);
    expect(glyphs.every((glyph) => /^[01]$/.test(glyph.textContent!))).toBe(
      true,
    );
    act(() => vi.advanceTimersByTime(1700));
    expect(
      glyphs.every((glyph) => glyph.textContent === glyph.dataset.binaryLetter),
    ).toBe(true);
    expect(heading).toHaveAccessibleName(
      "Know what you sign, before you sign.",
    );
    expect(container.querySelector("[data-decoding]")).toBeNull();
  });

  it("shows finished text immediately for reduced motion", () => {
    preference(true);
    const { container } = render(<BinaryHeadline />);
    expect(container.querySelector("[data-decoding]")).toBeNull();
    expect(screen.getByRole("heading", { level: 1 })).toHaveAccessibleName(
      "Know what you sign, before you sign.",
    );
  });

  it("waits for the intro before decoding and restores letters when unmounted", () => {
    vi.useFakeTimers();
    preference(false);
    document.documentElement.dataset.intro = "1";
    const { container, unmount } = render(<BinaryHeadline />);
    expect(container.querySelector("[data-decoding]")).toBeNull();
    act(() => window.dispatchEvent(new Event("xorn:intro-done")));
    expect(container.querySelector("[data-decoding]")).not.toBeNull();
    const glyph = container.querySelector<HTMLElement>("[data-binary-letter]")!;
    unmount();
    expect(glyph.textContent).toBe(glyph.dataset.binaryLetter);
    expect(vi.getTimerCount()).toBe(0);
  });
});
