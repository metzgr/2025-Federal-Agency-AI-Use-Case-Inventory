import {
  type CSSProperties,
  type FocusEventHandler,
  type KeyboardEventHandler,
  type PointerEventHandler,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils";

export interface CursorTooltipTriggerProps {
  "aria-describedby"?: string;
  onPointerEnter: PointerEventHandler<HTMLElement>;
  onPointerMove: PointerEventHandler<HTMLElement>;
  onPointerLeave: PointerEventHandler<HTMLElement>;
  onPointerCancel: PointerEventHandler<HTMLElement>;
  onPointerDown: PointerEventHandler<HTMLElement>;
  onFocus: FocusEventHandler<HTMLElement>;
  onBlur: FocusEventHandler<HTMLElement>;
  onKeyDown: KeyboardEventHandler<HTMLElement>;
}

interface TooltipPosition {
  x: number;
  y: number;
  placement: "pointer" | "keyboard";
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function hasKeyboardFocus(element: HTMLElement): boolean {
  try {
    return element.matches(":focus-visible");
  } catch {
    return true;
  }
}

export function CursorTooltip({
  content,
  children,
  delayDuration = 300,
  className,
}: {
  content: ReactNode;
  children: (props: CursorTooltipTriggerProps) => ReactNode;
  delayDuration?: number;
  className?: string;
}) {
  const generatedId = useId();
  const tooltipId = `cursor-tooltip-${generatedId}`;
  const [visible, setVisible] = useState(false);
  const [position, setPosition] = useState<TooltipPosition>({
    x: 0,
    y: 0,
    placement: "pointer",
  });
  const [reduceMotion, setReduceMotion] = useState(prefersReducedMotion);
  const timerRef = useRef<number | null>(null);
  const focusResetTimerRef = useRef<number | null>(null);
  const pointerActiveRef = useRef(false);
  const suppressFocusRef = useRef(false);

  const clearRevealTimer = () => {
    if (timerRef.current === null) return;
    window.clearTimeout(timerRef.current);
    timerRef.current = null;
  };

  const close = () => {
    clearRevealTimer();
    pointerActiveRef.current = false;
    setVisible(false);
  };

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = (event: MediaQueryListEvent) =>
      setReduceMotion(event.matches);
    setReduceMotion(query.matches);
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, []);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      if (focusResetTimerRef.current !== null) {
        window.clearTimeout(focusResetTimerRef.current);
      }
    },
    [],
  );

  const triggerProps: CursorTooltipTriggerProps = {
    "aria-describedby": visible ? tooltipId : undefined,
    onPointerEnter: (event) => {
      if (event.pointerType !== "mouse") return;
      clearRevealTimer();
      pointerActiveRef.current = true;
      setVisible(false);
      setPosition({
        x: event.clientX + 12,
        y: event.clientY + 12,
        placement: "pointer",
      });
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        if (pointerActiveRef.current) setVisible(true);
      }, delayDuration);
    },
    onPointerMove: (event) => {
      if (
        event.pointerType !== "mouse" ||
        !pointerActiveRef.current ||
        reduceMotion
      ) {
        return;
      }
      setPosition({
        x: event.clientX + 12,
        y: event.clientY + 12,
        placement: "pointer",
      });
    },
    onPointerLeave: close,
    onPointerCancel: close,
    onPointerDown: () => {
      suppressFocusRef.current = true;
      close();
      if (focusResetTimerRef.current !== null) {
        window.clearTimeout(focusResetTimerRef.current);
      }
      focusResetTimerRef.current = window.setTimeout(() => {
        suppressFocusRef.current = false;
        focusResetTimerRef.current = null;
      }, 0);
    },
    onFocus: (event) => {
      if (suppressFocusRef.current || !hasKeyboardFocus(event.currentTarget)) {
        return;
      }
      clearRevealTimer();
      pointerActiveRef.current = false;
      const bounds = event.currentTarget.getBoundingClientRect();
      setPosition({
        x: bounds.left + bounds.width / 2,
        y: bounds.top - 12,
        placement: "keyboard",
      });
      setVisible(true);
    },
    onBlur: close,
    onKeyDown: (event) => {
      if (event.key === "Escape") close();
    },
  };

  const tooltip = visible ? (
    <div
      id={tooltipId}
      role="tooltip"
      className={cn(
        "pointer-events-none fixed z-50 rounded border border-muted bg-foreground px-3 py-1.5 text-sm text-background shadow-md",
        !reduceMotion && "animate-in fade-in-0 zoom-in-95 duration-150",
        className,
      )}
      style={
        {
          left: position.x,
          top: position.y,
          transform:
            position.placement === "keyboard"
              ? "translate(-50%, -100%)"
              : undefined,
        } satisfies CSSProperties
      }
    >
      {content}
    </div>
  ) : null;

  return (
    <>
      {children(triggerProps)}
      {tooltip && typeof document !== "undefined"
        ? createPortal(tooltip, document.body)
        : null}
    </>
  );
}
