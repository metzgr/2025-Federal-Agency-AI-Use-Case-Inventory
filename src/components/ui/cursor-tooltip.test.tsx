import "@testing-library/jest-dom/vitest";

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CursorTooltip } from "./cursor-tooltip";

function Example({ delayDuration = 300 }: { delayDuration?: number }) {
  return (
    <CursorTooltip content="View use case" delayDuration={delayDuration}>
      {(props) => (
        <button {...props} type="button" aria-label="Preview use case">
          Trigger
        </button>
      )}
    </CursorTooltip>
  );
}

function enablePointerEvents() {
  class TestPointerEvent extends MouseEvent {
    pointerType: string;

    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerType = init.pointerType || "";
    }
  }
  vi.stubGlobal("PointerEvent", TestPointerEvent);
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("CursorTooltip", () => {
  it("reveals at 300ms using the latest pointer position and follows thereafter in a body portal", () => {
    vi.useFakeTimers();
    enablePointerEvents();
    render(<Example />);
    const trigger = screen.getByRole("button", { name: "Preview use case" });

    fireEvent.pointerEnter(trigger, {
      pointerType: "mouse",
      clientX: 20,
      clientY: 30,
    });
    fireEvent.pointerMove(trigger, {
      pointerType: "mouse",
      clientX: 70,
      clientY: 80,
    });

    act(() => vi.advanceTimersByTime(299));
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    expect(trigger).not.toHaveAttribute("aria-describedby");

    act(() => vi.advanceTimersByTime(1));
    const tooltip = screen.getByRole("tooltip");
    expect(tooltip.parentElement).toBe(document.body);
    expect(tooltip).toHaveStyle({ left: "82px", top: "92px" });
    expect(trigger).toHaveAttribute("aria-describedby", tooltip.id);

    fireEvent.pointerMove(trigger, {
      pointerType: "mouse",
      clientX: 110,
      clientY: 120,
    });
    expect(tooltip).toHaveStyle({ left: "122px", top: "132px" });
  });

  it("closes immediately on leave, cancel, and pointer activation and clears pending work on unmount", () => {
    vi.useFakeTimers();
    enablePointerEvents();
    const clearTimeoutSpy = vi.spyOn(window, "clearTimeout");
    const view = render(<Example delayDuration={20} />);
    const trigger = screen.getByRole("button", { name: "Preview use case" });

    fireEvent.pointerEnter(trigger, {
      pointerType: "mouse",
      clientX: 1,
      clientY: 2,
    });
    fireEvent.pointerLeave(trigger, { pointerType: "mouse" });
    act(() => vi.advanceTimersByTime(20));
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();

    fireEvent.pointerEnter(trigger, {
      pointerType: "mouse",
      clientX: 1,
      clientY: 2,
    });
    act(() => vi.advanceTimersByTime(20));
    expect(screen.getByRole("tooltip")).toBeVisible();
    fireEvent.pointerCancel(trigger, { pointerType: "mouse" });
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();

    fireEvent.pointerEnter(trigger, {
      pointerType: "mouse",
      clientX: 1,
      clientY: 2,
    });
    act(() => vi.advanceTimersByTime(20));
    fireEvent.pointerDown(trigger, { pointerType: "mouse" });
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();

    fireEvent.pointerEnter(trigger, {
      pointerType: "mouse",
      clientX: 1,
      clientY: 2,
    });
    view.unmount();
    expect(clearTimeoutSpy).toHaveBeenCalled();
  });

  it("suppresses touch and pen pointers", () => {
    vi.useFakeTimers();
    enablePointerEvents();
    render(<Example />);
    const trigger = screen.getByRole("button", { name: "Preview use case" });

    fireEvent.pointerEnter(trigger, {
      pointerType: "touch",
      clientX: 1,
      clientY: 2,
    });
    fireEvent.pointerEnter(trigger, {
      pointerType: "pen",
      clientX: 1,
      clientY: 2,
    });
    act(() => vi.advanceTimersByTime(500));

    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  it("shows above a keyboard-focused trigger and closes on Escape or blur", () => {
    render(<Example />);
    const trigger = screen.getByRole("button", { name: "Preview use case" });
    vi.spyOn(trigger, "matches").mockImplementation(
      (selector) => selector === ":focus-visible",
    );
    vi.spyOn(trigger, "getBoundingClientRect").mockReturnValue({
      x: 40,
      y: 80,
      left: 40,
      top: 80,
      right: 140,
      bottom: 120,
      width: 100,
      height: 40,
      toJSON: () => ({}),
    });

    fireEvent.focus(trigger);
    let tooltip = screen.getByRole("tooltip");
    expect(tooltip).toHaveStyle({ left: "90px", top: "68px" });
    expect(tooltip.style.transform).toBe("translate(-50%, -100%)");

    fireEvent.keyDown(trigger, { key: "Escape" });
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();

    fireEvent.blur(trigger);
    fireEvent.focus(trigger);
    tooltip = screen.getByRole("tooltip");
    expect(tooltip).toBeVisible();
    fireEvent.blur(trigger);
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  it("does not reopen after pointer activation restores non-keyboard focus", () => {
    vi.useFakeTimers();
    enablePointerEvents();
    render(<Example />);
    const trigger = screen.getByRole("button", { name: "Preview use case" });
    vi.spyOn(trigger, "matches").mockReturnValue(false);

    fireEvent.pointerDown(trigger, { pointerType: "mouse" });
    act(() => vi.runOnlyPendingTimers());
    fireEvent.focus(trigger);

    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    expect(trigger).not.toHaveAttribute("aria-describedby");
  });

  it("removes motion and pins the initial pointer position when reduced motion is preferred", () => {
    vi.useFakeTimers();
    enablePointerEvents();
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockReturnValue({
        matches: true,
        media: "(prefers-reduced-motion: reduce)",
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }),
    );
    render(<Example />);
    const trigger = screen.getByRole("button", { name: "Preview use case" });

    fireEvent.pointerEnter(trigger, {
      pointerType: "mouse",
      clientX: 20,
      clientY: 30,
    });
    fireEvent.pointerMove(trigger, {
      pointerType: "mouse",
      clientX: 80,
      clientY: 90,
    });
    act(() => vi.advanceTimersByTime(300));

    const tooltip = screen.getByRole("tooltip");
    expect(tooltip).toHaveStyle({ left: "32px", top: "42px" });
    expect(tooltip).not.toHaveClass("animate-in", "fade-in-0", "zoom-in-95");

    fireEvent.pointerMove(trigger, {
      pointerType: "mouse",
      clientX: 120,
      clientY: 130,
    });
    expect(tooltip).toHaveStyle({ left: "32px", top: "42px" });
  });
});
