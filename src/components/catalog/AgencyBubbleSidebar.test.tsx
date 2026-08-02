import "@testing-library/jest-dom/vitest";

import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { AgencyBubbleSidebar } from "@/components/catalog/AgencyBubbleSidebar";
import type { DistributionGroup } from "@/types";

const groups: DistributionGroup[] = [
  {
    id: "agency:treasury",
    label: "Department of the Treasury",
    shortLabel: "TREAS",
    categoryId: "cfo-act",
    count: 75,
    breakdown: [
      { id: "individual", label: "Individual", count: 60 },
      { id: "cots", label: "COTS", count: 15 },
    ],
    selection: { facetId: "agency", valueId: "treasury" },
  },
  {
    id: "agency:osc",
    label: "Office of Special Counsel",
    shortLabel: "OSC",
    categoryId: "non-cfo-act",
    count: 25,
    breakdown: [
      { id: "individual", label: "Individual", count: 20 },
      { id: "cots", label: "COTS", count: 5 },
    ],
    selection: { facetId: "agency", valueId: "osc" },
  },
];

const classifications: DistributionGroup[] = [
  {
    id: "classification:classical-ml",
    label: "Classical ML",
    shortLabel: "ML",
    categoryId: "classification",
    count: 70,
    selection: { facetId: "classification", valueId: "classical-ml" },
  },
  {
    id: "classification:generative-ai",
    label: "Generative AI",
    shortLabel: "GEN AI",
    categoryId: "classification",
    count: 30,
    selection: { facetId: "classification", valueId: "generative-ai" },
  },
];

beforeAll(() => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn().mockImplementation(() => ({
      matches: true,
      media: "(prefers-reduced-motion: reduce)",
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});

afterEach(cleanup);

describe("AgencyBubbleSidebar", () => {
  it("renders agency and classification distributions with percentages", () => {
    render(
      <AgencyBubbleSidebar
        agencyGroups={groups}
        classificationGroups={classifications}
        filters={{}}
        loading={false}
        animationKey="all"
        onSelect={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("complementary", { name: "Catalog distributions" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Agencies")).toBeInTheDocument();
    expect(screen.getByText("Classifications")).toBeInTheDocument();
    expect(screen.getByText("TREAS")).toBeInTheDocument();
    expect(screen.getByText("OSC")).toBeInTheDocument();
    expect(screen.getByText("ML")).toBeInTheDocument();
    expect(screen.getByText("GEN AI")).toBeInTheDocument();
    expect(screen.getByText("75%")).toBeInTheDocument();
    expect(screen.getByText("25%")).toBeInTheDocument();
    expect(screen.getByText("70%")).toBeInTheDocument();
    expect(screen.getByText("30%")).toBeInTheDocument();
    const defaultTreasury = screen.getByRole("button", {
      name: "Filter catalog by Department of the Treasury",
    });
    expect(defaultTreasury).toHaveAttribute("aria-pressed", "false");
    expect(
      defaultTreasury.querySelector(".agency-bubble-disc"),
    ).toHaveAttribute("fill", "#09090b");
    const motionStyles = Array.from(document.querySelectorAll("style"))
      .map((style) => style.textContent)
      .join("\n");
    expect(motionStyles).toContain(
      "transition: transform 380ms cubic-bezier(0.22, 1, 0.36, 1)",
    );
    expect(motionStyles).toContain(
      "transition: r 360ms cubic-bezier(0.2, 0, 0, 1)",
    );
    expect(motionStyles).toContain(
      "transition: fill 160ms ease-out, stroke 160ms ease-out",
    );
    expect(motionStyles).toContain("@media (prefers-reduced-motion: reduce)");
  });

  it("supports pointer, keyboard, percentage and breakdown tooltips, and selected-filter states with string IDs", async () => {
    const onSelect = vi.fn();
    render(
      <AgencyBubbleSidebar
        agencyGroups={groups}
        classificationGroups={classifications}
        filters={{ agency: "treasury" }}
        loading={false}
        animationKey="treasury"
        onSelect={onSelect}
      />,
    );

    const treasury = screen.getByRole("button", {
      name: "Filter catalog by Department of the Treasury",
    });
    const osc = screen.getByRole("button", {
      name: "Filter catalog by Office of Special Counsel",
    });
    expect(treasury).toHaveAttribute("aria-pressed", "true");
    expect(osc).toHaveAttribute("aria-pressed", "false");
    expect(treasury.querySelector(".agency-bubble-disc")).toHaveAttribute(
      "fill",
      "#09090b",
    );

    fireEvent.mouseEnter(treasury, { clientX: 100, clientY: 100 });
    const agencyTooltip = screen.getByRole("tooltip");
    expect(agencyTooltip).toHaveAttribute("id");
    expect(treasury).toHaveAttribute("aria-describedby", agencyTooltip.id);
    expect(agencyTooltip.querySelector("p")).toHaveTextContent(
      /^Department of the Treasury owns 75 use cases meeting your criteria$/,
    );
    expect(agencyTooltip.querySelectorAll("[data-tooltip-share]")).toHaveLength(1);

    const agencyShare = agencyTooltip.querySelector("[data-tooltip-share]");
    expect(agencyShare).toHaveAttribute("data-tooltip-percentage", "75");
    expect(within(agencyShare as HTMLElement).getByText("% of use cases")).toBeVisible();
    expect(within(agencyShare as HTMLElement).getByText("75%")).toHaveClass(
      "text-background/70",
    );
    expect(
      agencyShare?.querySelector("[data-tooltip-share-bar]"),
    ).toHaveStyle({ width: "75%", backgroundColor: "#c9ae62" });
    const agencyBreakdown = agencyTooltip.querySelector(
      "[data-tooltip-breakdown]",
    );
    expect(agencyBreakdown).toBeInTheDocument();
    const individual = agencyBreakdown?.querySelector(
      '[data-tooltip-category="individual"]',
    );
    const cots = agencyBreakdown?.querySelector(
      '[data-tooltip-category="cots"]',
    );
    expect(individual).toHaveAttribute("data-tooltip-count", "60");
    expect(within(individual as HTMLElement).getByText("Individual")).toBeVisible();
    expect(within(individual as HTMLElement).getByText("60")).toBeVisible();
    expect(individual?.querySelector("[data-tooltip-category-bar]")).toHaveStyle({
      width: "100%",
      backgroundColor: "#c9ae62",
    });
    expect(cots).toHaveAttribute("data-tooltip-count", "15");
    expect(within(cots as HTMLElement).getByText("COTS")).toBeVisible();
    expect(cots?.querySelector("[data-tooltip-category-bar]")).toHaveStyle({
      width: "25%",
      backgroundColor: "#c9ae62",
    });

    fireEvent.mouseLeave(treasury);
    expect(treasury).not.toHaveAttribute("aria-describedby");
    const classification = screen.getByRole("button", {
      name: "Filter catalog by Classical ML",
    });
    fireEvent.mouseEnter(classification, { clientX: 100, clientY: 100 });
    const classificationTooltip = screen.getByRole("tooltip");
    expect(classificationTooltip.querySelector("p")).toHaveTextContent(
      /^Classical ML represents 70 use cases meeting your criteria$/,
    );
    const classificationShare = classificationTooltip.querySelector(
      "[data-tooltip-share]",
    );
    expect(classificationShare).toHaveAttribute(
      "data-tooltip-percentage",
      "70",
    );
    expect(
      within(classificationShare as HTMLElement).getByText("% of use cases"),
    ).toBeVisible();
    expect(
      within(classificationShare as HTMLElement).getByText("70%"),
    ).toHaveClass("text-background/70");
    expect(
      classificationShare?.querySelector("[data-tooltip-share-bar]"),
    ).toHaveStyle({ width: "70%", backgroundColor: "#c9ae62" });
    expect(
      classificationTooltip.querySelector("[data-tooltip-breakdown]"),
    ).not.toBeInTheDocument();

    fireEvent.mouseLeave(classification);

    await userEvent.click(treasury);
    fireEvent.keyDown(treasury, { key: "Enter" });
    expect(onSelect).toHaveBeenCalledTimes(2);
    expect(onSelect.mock.calls[0]?.[0]).toMatchObject({
      id: "agency:treasury",
      categoryId: "cfo-act",
    });
  });

  it("coalesces pointer movement into one animation frame and updates only the tooltip position", () => {
    let queuedFrame: FrameRequestCallback | undefined;
    const requestFrame = vi
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation((callback) => {
        queuedFrame = callback;
        return 42;
      });

    render(
      <AgencyBubbleSidebar
        agencyGroups={groups}
        classificationGroups={classifications}
        filters={{}}
        loading={false}
        animationKey="all"
        onSelect={vi.fn()}
      />,
    );

    const treasury = screen.getByRole("button", {
      name: "Filter catalog by Department of the Treasury",
    });
    fireEvent.mouseEnter(treasury, { clientX: 100, clientY: 100 });
    const tooltip = screen.getByRole("tooltip");

    fireEvent.mouseMove(treasury, { clientX: 180, clientY: 190 });
    fireEvent.mouseMove(treasury, { clientX: 220, clientY: 230 });

    expect(requestFrame).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("tooltip")).toBe(tooltip);
    queuedFrame?.(0);
    expect(tooltip).toHaveStyle({
      left: "232px",
      top: "242px",
      transform: "",
    });

    requestFrame.mockRestore();
  });

  it("preserves shared cross-panel sizing when filtered counts change", () => {
    const { container, rerender } = render(
      <AgencyBubbleSidebar
        agencyGroups={groups}
        classificationGroups={classifications}
        filters={{}}
        loading={false}
        animationKey="all"
        onSelect={vi.fn()}
      />,
    );

    const radius = (agencyId: string) =>
      Number(
        container
          .querySelector(
            `[data-agency-id="agency:${agencyId}"] .agency-bubble-disc`,
          )
          ?.getAttribute("r"),
      );
    const initialTreasuryRadius = radius("treasury");
    const initialOscRadius = radius("osc");

    rerender(
      <AgencyBubbleSidebar
        agencyGroups={[
          { ...groups[0], count: 1 },
          { ...groups[1], count: 2 },
        ]}
        classificationGroups={classifications}
        filters={{ topic: ["automation"] }}
        loading={false}
        animationKey="topic:automation"
        onSelect={vi.fn()}
      />,
    );

    expect(radius("treasury")).toBeLessThan(initialTreasuryRadius);
    expect(radius("osc")).toBeLessThan(initialOscRadius);

    const filteredTreasury = screen.getByRole("button", {
      name: "Filter catalog by Department of the Treasury",
    });
    fireEvent.mouseEnter(filteredTreasury, { clientX: 100, clientY: 100 });
    const filteredTooltip = screen.getByRole("tooltip");
    expect(filteredTooltip.querySelector("p")).toHaveTextContent(
      /^Department of the Treasury owns 1 use case meeting your criteria$/,
    );
    const filteredShare = filteredTooltip.querySelector("[data-tooltip-share]");
    expect(filteredShare).toHaveAttribute("data-tooltip-percentage", "33");
    expect(within(filteredShare as HTMLElement).getByText("33%")).toHaveClass(
      "text-background/70",
    );
    expect(
      filteredShare?.querySelector("[data-tooltip-share-bar]"),
    ).toHaveStyle({
      width: `${(1 / 3) * 100}%`,
      backgroundColor: "#c9ae62",
    });
  });
});
