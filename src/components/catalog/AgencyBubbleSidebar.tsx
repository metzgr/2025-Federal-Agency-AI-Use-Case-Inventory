import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import * as d3 from "d3";

import {
  layoutBubbleGroups,
  type BubbleDatum,
  type PositionedBubble,
} from "@/components/catalog/agency-bubble-layout";
import type { CatalogFilterValue } from "@/types";

const CHART_WIDTH = 460;
const CHART_HEIGHT = 380;
const BUBBLE_TRAVEL_DURATION = 380;
const BUBBLE_ENTRANCE_DURATION = 420;
const TOOLTIP_BAR_COLOR = "#c9ae62";
const EMPTY_BUBBLES: BubbleDatum[] = [];
const BUBBLE_MOTION_CSS = `
  .agency-bubble-node {
    transition: transform ${BUBBLE_TRAVEL_DURATION}ms cubic-bezier(0.22, 1, 0.36, 1);
    cursor: pointer;
    will-change: transform;
  }

  .agency-bubble-body {
    transform-box: fill-box;
    transform-origin: center;
    will-change: transform;
  }

  .agency-bubble-ring {
    transition: r 360ms cubic-bezier(0.2, 0, 0, 1);
  }

  .agency-bubble-disc {
    transition: fill 160ms ease-out, stroke 160ms ease-out;
  }

  .agency-bubble-node:focus {
    outline: none;
  }

  .agency-bubble-node:focus-visible .agency-bubble-disc {
    stroke: #09090b;
    stroke-width: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    .agency-bubble-node,
    .agency-bubble-ring,
    .agency-bubble-disc {
      transition: none;
    }
  }
`;

function usePrefersReducedMotion() {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false,
  );

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };
    setPrefersReducedMotion(mediaQuery.matches);
    mediaQuery.addEventListener("change", updatePreference);
    return () => mediaQuery.removeEventListener("change", updatePreference);
  }, []);

  return prefersReducedMotion;
}

function bubbleLabel(item: BubbleDatum): string {
  if (item.shortLabel) return item.shortLabel;
  return item.label
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 6)
    .toUpperCase();
}

function containsValue(value: CatalogFilterValue, optionId: string): boolean {
  return Array.isArray(value) ? value.includes(optionId) : value === optionId;
}

interface BubbleTooltipState {
  item: PositionedBubble;
  x: number;
  y: number;
  above: boolean;
}

function BubblePanel({
  title,
  bubbles,
  loading,
  highlightedIds,
  selectedIds,
  totalItems,
  showPercentages,
  tooltipVerb,
  ringRadius,
  animationKey,
  onSelect,
}: {
  title: string;
  bubbles: PositionedBubble[];
  loading: boolean;
  highlightedIds: ReadonlySet<string>;
  selectedIds: ReadonlySet<string>;
  totalItems: number;
  showPercentages: boolean;
  tooltipVerb: "owns" | "represents";
  ringRadius: number;
  animationKey: string;
  onSelect: (item: BubbleDatum) => void;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const pointerFrameRef = useRef<number | null>(null);
  const pointerPositionRef = useRef<{ x: number; y: number } | null>(null);
  const [tooltip, setTooltip] = useState<BubbleTooltipState | null>(null);
  const prefersReducedMotion = usePrefersReducedMotion();
  const previousAnimationKeyRef = useRef<string | null>(null);
  const tooltipId = `agency-bubble-tooltip-${useId()}`;

  useEffect(() => {
    setTooltip(null);
    pointerPositionRef.current = null;
    if (pointerFrameRef.current !== null) {
      window.cancelAnimationFrame(pointerFrameRef.current);
      pointerFrameRef.current = null;
    }
  }, [animationKey, loading]);

  useEffect(
    () => () => {
      if (pointerFrameRef.current !== null) {
        window.cancelAnimationFrame(pointerFrameRef.current);
      }
    },
    [],
  );

  useLayoutEffect(() => {
    if (loading || !svgRef.current) return;
    if (bubbles.length === 0) return;
    if (previousAnimationKeyRef.current === animationKey) return;
    previousAnimationKeyRef.current = animationKey;
    if (prefersReducedMotion) return;

    const svg = d3.select(svgRef.current);
    const bodies = svg.selectAll<SVGGElement, unknown>(".agency-bubble-body");

    bodies
      .interrupt()
      .style("transform", "scale(0)")
      .transition()
      .duration(BUBBLE_ENTRANCE_DURATION)
      .ease(d3.easeCubicOut)
      .delay((_datum, index) => Math.min(index * 1.5, 18))
      .style("transform", "scale(1)");

    return () => {
      // Strict Mode intentionally cleans up and re-runs effects in local
      // development. Leave the circles visible if that interrupts entrance.
      bodies.interrupt().style("transform", "scale(1)");
    };
  }, [animationKey, bubbles.length, loading, prefersReducedMotion]);

  const showTooltip = (item: PositionedBubble, x: number, y: number) => {
    pointerPositionRef.current = { x, y };
    setTooltip({
      item,
      x,
      y,
      above: y > window.innerHeight * 0.58,
    });
  };

  const moveTooltip = (x: number, y: number) => {
    pointerPositionRef.current = { x, y };
    if (pointerFrameRef.current !== null) return;
    pointerFrameRef.current = window.requestAnimationFrame(() => {
      pointerFrameRef.current = null;
      const position = pointerPositionRef.current;
      const element = tooltipRef.current;
      if (!position || !element) return;
      const above = position.y > window.innerHeight * 0.58;
      element.style.left = `${Math.max(
        8,
        Math.min(position.x + 12, window.innerWidth - 264),
      )}px`;
      element.style.top = `${above ? position.y - 12 : position.y + 12}px`;
      element.style.transform = above ? "translateY(-100%)" : "";
    });
  };

  const hideTooltip = () => {
    pointerPositionRef.current = null;
    if (pointerFrameRef.current !== null) {
      window.cancelAnimationFrame(pointerFrameRef.current);
      pointerFrameRef.current = null;
    }
    setTooltip(null);
  };

  const tooltipShare =
    tooltip && totalItems > 0 ? (tooltip.item.count / totalItems) * 100 : 0;
  const formattedTooltipShare = `${Math.round(tooltipShare)}%`;
  const tooltipBreakdown = tooltip?.item.breakdown ?? [];
  const tooltipBreakdownMax = Math.max(
    1,
    ...tooltipBreakdown.map((category) => category.count),
  );

  return (
    <section
      className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg bg-muted/60"
      aria-busy={loading}
    >
      <h3 className="pointer-events-none absolute left-4 top-4 z-10 inline-flex h-5 items-center rounded-full border border-taupe-400/50 bg-transparent px-2 py-0 text-xs font-medium leading-5 text-foreground">
        {title}
      </h3>
      <div className="absolute inset-0 p-0.5">
        <svg
          ref={svgRef}
          className="block h-full w-full"
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          role="img"
          aria-label={`${title}; circle size represents share of matching catalog records`}
        >
          <style>{BUBBLE_MOTION_CSS}</style>
          <circle
            className="agency-bubble-ring"
            cx={CHART_WIDTH / 2}
            cy={CHART_HEIGHT / 2}
            r={ringRadius}
            fill="none"
            stroke="rgba(171, 160, 156, 0.5)"
            strokeWidth="1"
          />
          {bubbles.map((bubble) => {
            const emphasized = highlightedIds.has(bubble.id);
            const selected = selectedIds.has(bubble.id);
            const label = bubbleLabel(bubble);
            const showLabel = bubble.radius >= 27;
            const share =
              totalItems > 0 ? (bubble.count / totalItems) * 100 : 0;
            const formattedShare = `${Math.round(share)}%`;
            return (
              <g
                key={bubble.id}
                className="agency-bubble-node"
                style={{ transform: `translate(${bubble.x}px, ${bubble.y}px)` }}
                role="button"
                tabIndex={0}
                aria-label={`Filter catalog by ${bubble.label}`}
                aria-pressed={selected}
                aria-describedby={
                  tooltip?.item.id === bubble.id ? tooltipId : undefined
                }
                data-bubble-id={bubble.id}
                data-agency-id={
                  bubble.selection?.facetId === "agency" ? bubble.id : undefined
                }
                data-classification-id={
                  bubble.selection?.facetId === "classification"
                    ? bubble.id
                    : undefined
                }
                onClick={() => {
                  hideTooltip();
                  onSelect(bubble);
                }}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" && event.key !== " ") return;
                  event.preventDefault();
                  hideTooltip();
                  onSelect(bubble);
                }}
                onMouseEnter={(event) => {
                  showTooltip(bubble, event.clientX, event.clientY);
                }}
                onMouseMove={(event) => {
                  moveTooltip(event.clientX, event.clientY);
                }}
                onMouseLeave={hideTooltip}
                onFocus={(event) => {
                  const bounds = event.currentTarget.getBoundingClientRect();
                  showTooltip(
                    bubble,
                    bounds.left + bounds.width / 2,
                    bounds.top + bounds.height / 2,
                  );
                }}
                onBlur={hideTooltip}
              >
                <g className="agency-bubble-body">
                  <circle
                    className="agency-bubble-disc"
                    r={bubble.radius}
                    fill={emphasized ? "#09090b" : "#ffffff"}
                    stroke={emphasized ? "#09090b" : "#aba09c"}
                    strokeWidth="1"
                  />
                  {showLabel ? (
                    <g className="agency-bubble-label pointer-events-none select-none">
                      <text
                        y={showPercentages ? "-2" : "4"}
                        textAnchor="middle"
                        className="fill-foreground font-cond font-semibold"
                        style={{
                          fill: emphasized ? "#ffffff" : "#09090b",
                          fontSize: `${Math.min(13, Math.max(9, bubble.radius / 3.2))}px`,
                        }}
                      >
                        {label}
                      </text>
                      {showPercentages ? (
                        <text
                          y="12"
                          textAnchor="middle"
                          style={{
                            fill: emphasized ? "#ffffff" : "#09090b",
                            fontSize: "10px",
                            fontWeight: 500,
                            opacity: 0.72,
                          }}
                        >
                          {formattedShare}
                        </text>
                      ) : null}
                    </g>
                  ) : null}
                </g>
              </g>
            );
          })}
        </svg>
      </div>
      {tooltip ? (
        <div
          id={tooltipId}
          ref={tooltipRef}
          className="pointer-events-none fixed z-50 w-64 rounded border border-muted bg-foreground p-3 pb-4 text-xs text-background shadow-xl"
          style={{
            left: Math.max(
              8,
              Math.min(tooltip.x + 12, window.innerWidth - 264),
            ),
            top: tooltip.above ? tooltip.y - 12 : tooltip.y + 12,
            transform: tooltip.above ? "translateY(-100%)" : undefined,
          }}
          role="tooltip"
          data-agency-tooltip
        >
          <p className="text-[13px] leading-[18px] text-background/80">
            <strong className="font-semibold text-background">
              {tooltip.item.label}
            </strong>{" "}
            {tooltipVerb}{" "}
            <strong className="font-semibold tabular-nums text-background">
              {tooltip.item.count.toLocaleString()}
            </strong>{" "}
            {tooltip.item.count === 1 ? "use case" : "use cases"} meeting your
            criteria
          </p>
          <div
            className="mt-3 border-t border-background/15 pt-3"
            data-tooltip-share
            data-tooltip-percentage={Math.round(tooltipShare)}
          >
            <div className="mb-[6px] flex items-center justify-between gap-3">
              <span className="text-xs font-medium leading-4 text-background">
                % of use cases
              </span>
              <span className="shrink-0 text-right text-[11px] tabular-nums text-background/70">
                {formattedTooltipShare}
              </span>
            </div>
            <span className="block h-1 overflow-hidden bg-background/20">
              <span
                className="block h-full"
                data-tooltip-share-bar
                style={{
                  width: `${Math.min(100, Math.max(0, tooltipShare))}%`,
                  backgroundColor: TOOLTIP_BAR_COLOR,
                }}
              />
            </span>
          </div>
          {tooltipBreakdown.length > 0 ? (
            <div
              className="mt-3 space-y-2.5 border-t border-background/15 pt-3"
              data-tooltip-breakdown
            >
              {tooltipBreakdown.map((category) => {
                const categoryShare =
                  (category.count / tooltipBreakdownMax) * 100;
                return (
                  <div
                    key={category.id}
                    data-tooltip-category={category.id}
                    data-tooltip-count={category.count}
                  >
                    <div className="mb-[6px] flex items-center justify-between gap-3">
                      <span className="text-xs font-medium leading-4 text-background">
                        {category.label}
                      </span>
                      <span className="shrink-0 text-right text-[11px] tabular-nums text-background/70">
                        {category.count.toLocaleString()}
                      </span>
                    </div>
                    <span className="block h-1 overflow-hidden bg-background/20">
                      <span
                        className="block h-full"
                        data-tooltip-category-bar
                        style={{
                          width: `${Math.min(100, Math.max(0, categoryShare))}%`,
                          backgroundColor: TOOLTIP_BAR_COLOR,
                        }}
                      />
                    </span>
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function highlightedBubbleIds(
  items: BubbleDatum[],
  filters: Record<string, CatalogFilterValue>,
): ReadonlySet<string> {
  const selectedIds = selectedBubbleIds(items, filters);
  if (selectedIds.size > 0) return selectedIds;

  const largestId = items.reduce<BubbleDatum | null>((largest, item) => {
    if (!largest) return item;
    if (item.count !== largest.count) {
      return item.count > largest.count ? item : largest;
    }
    const labelOrder = item.label.localeCompare(largest.label);
    if (labelOrder !== 0) return labelOrder < 0 ? item : largest;
    return item.id.localeCompare(largest.id) < 0 ? item : largest;
  }, null)?.id;
  return new Set(largestId ? [largestId] : []);
}

function selectedBubbleIds(
  items: BubbleDatum[],
  filters: Record<string, CatalogFilterValue>,
): ReadonlySet<string> {
  return new Set(
    items
      .filter(
        (item) =>
          item.selection &&
          containsValue(filters[item.selection.facetId], item.selection.valueId),
      )
      .map((item) => item.id),
  );
}

export function AgencyBubbleSidebar({
  agencyGroups,
  classificationGroups,
  filters,
  loading,
  animationKey,
  onSelect,
}: {
  agencyGroups?: BubbleDatum[];
  classificationGroups?: BubbleDatum[];
  filters: Record<string, CatalogFilterValue>;
  loading: boolean;
  animationKey: string;
  onSelect: (item: BubbleDatum) => void;
}) {
  const agencyRows = agencyGroups ?? EMPTY_BUBBLES;
  const classificationRows = classificationGroups ?? EMPTY_BUBBLES;
  const {
    first: agencies,
    second: classifications,
    ringRadius,
  } = useMemo(
    () =>
      layoutBubbleGroups(
        agencyRows,
        classificationRows,
        CHART_WIDTH,
        CHART_HEIGHT,
      ),
    [agencyRows, classificationRows],
  );
  const agencyTotal = agencyRows.reduce((total, item) => total + item.count, 0);
  const classificationTotal = classificationRows.reduce(
    (total, item) => total + item.count,
    0,
  );

  return (
    <aside
      className="hidden border-l bg-background xl:block"
      aria-label="Catalog distributions"
      data-animation-key={animationKey}
    >
      <div className="sticky top-0 flex h-[calc(100dvh-1.5rem)] flex-col p-4">
        <div className="grid min-h-0 flex-1 grid-rows-2 gap-4">
          <BubblePanel
            title="Agencies"
            bubbles={agencies}
            loading={loading}
            highlightedIds={highlightedBubbleIds(agencyRows, filters)}
            selectedIds={selectedBubbleIds(agencyRows, filters)}
            totalItems={agencyTotal}
            showPercentages
            tooltipVerb="owns"
            ringRadius={ringRadius}
            animationKey={animationKey}
            onSelect={onSelect}
          />
          <BubblePanel
            title="Classifications"
            bubbles={classifications}
            loading={loading}
            highlightedIds={highlightedBubbleIds(classificationRows, filters)}
            selectedIds={selectedBubbleIds(classificationRows, filters)}
            totalItems={classificationTotal}
            showPercentages
            tooltipVerb="represents"
            ringRadius={ringRadius}
            animationKey={animationKey}
            onSelect={onSelect}
          />
        </div>
      </div>
    </aside>
  );
}
