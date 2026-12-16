import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AnimatedArtwork } from "@/components/overview/animated-artwork";

vi.mock("next/dynamic", () => ({
  default: () =>
    function Scene({ playing }: { playing: boolean }) {
      return <div data-testid="scene" data-playing={String(playing)} />;
    },
}));

function motionPreference(initial: boolean) {
  let reduced = initial;
  const listeners = new Set<() => void>();
  vi.stubGlobal("matchMedia", () => ({
    get matches() {
      return reduced;
    },
    addEventListener: (_: string, listener: () => void) =>
      listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) =>
      listeners.delete(listener),
  }));
  return (next: boolean) =>
    act(() => {
      reduced = next;
      listeners.forEach((listener) => listener());
    });
}

afterEach(() => vi.unstubAllGlobals());

describe("animated React sculpture", () => {
  it("lets the user pause and resume automatic motion", async () => {
    motionPreference(false);
    const user = userEvent.setup();
    render(<AnimatedArtwork />);
    expect(screen.getByTestId("scene")).toHaveAttribute("data-playing", "true");
    await user.click(
      screen.getByRole("button", { name: "Pause sculpture animation" }),
    );
    expect(screen.getByTestId("scene")).toHaveAttribute(
      "data-playing",
      "false",
    );
    await user.click(
      screen.getByRole("button", { name: "Resume sculpture animation" }),
    );
    expect(screen.getByTestId("scene")).toHaveAttribute("data-playing", "true");
  });

  it("honors reduced motion and responds when the preference changes", () => {
    const changeMotion = motionPreference(true);
    render(<AnimatedArtwork />);
    expect(screen.getByTestId("scene")).toHaveAttribute(
      "data-playing",
      "false",
    );
    expect(screen.getByRole("button")).toBeDisabled();
    changeMotion(false);
    expect(screen.getByTestId("scene")).toHaveAttribute("data-playing", "true");
    expect(screen.getByRole("button")).toBeEnabled();
    changeMotion(true);
    expect(screen.getByTestId("scene")).toHaveAttribute(
      "data-playing",
      "false",
    );
  });

  it("stops animation while the document is hidden", () => {
    motionPreference(false);
    render(<AnimatedArtwork />);
    vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    expect(screen.getByTestId("scene")).toHaveAttribute(
      "data-playing",
      "false",
    );
    vi.restoreAllMocks();
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    expect(screen.getByTestId("scene")).toHaveAttribute("data-playing", "true");
  });
});
