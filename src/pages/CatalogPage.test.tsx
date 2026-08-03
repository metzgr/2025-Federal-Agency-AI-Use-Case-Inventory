import "@testing-library/jest-dom/vitest";

import {
  act,
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "@/components/ui/tooltip";
import {
  UiShellDataProvider,
  createMockDataSource,
  mockCatalogRecords,
} from "@/data";
import type {
  CatalogPage as CatalogPageData,
  CatalogRequest,
  UiShellDataSource,
} from "@/types";

import CatalogPage from "./CatalogPage";

const originalDocumentFonts = Object.getOwnPropertyDescriptor(document, "fonts");

Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
  configurable: true,
  value: vi.fn(),
});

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

afterEach(() => {
  cleanup();
  if (originalDocumentFonts) {
    Object.defineProperty(document, "fonts", originalDocumentFonts);
  } else {
    Reflect.deleteProperty(document, "fonts");
  }
});

function catalogFixture(request: CatalogRequest): CatalogPageData {
  const selectedAgency = request.filters?.agency;
  const selectedStage = request.filters?.stage;
  const highImpactOnly = request.filters?.impact === "high-impact";
  const stageCounts = highImpactOnly
    ? {
        pilot: 23,
        "pre-deployment": 140,
        deployed: 227,
        retired: 55,
      }
    : {
        pilot: 440,
        "pre-deployment": 1_479,
        deployed: 1_040,
        retired: 314,
      };
  const stageTotal =
    typeof selectedStage === "string"
      ? stageCounts[selectedStage as keyof typeof stageCounts]
      : undefined;

  return {
    query: request.query || "",
    items: [{ ...mockCatalogRecords[0].item }],
    total:
      selectedAgency === "treasury"
        ? 145
        : (stageTotal ?? (highImpactOnly ? 445 : 4_079)),
    page: request.page || 0,
    pageSize: request.pageSize || 30,
    hasMore: false,
    facets: [
      {
        id: "reporting-type",
        label: "Reporting type",
        placeholder: "All reporting types",
        selection: "single",
        options: [
          { id: "individual", label: "Individual use cases", count: 3_611 },
          { id: "cots", label: "COTS in use", count: 468 },
        ],
      },
      {
        id: "agency",
        label: "Agency",
        placeholder: "All agencies",
        selection: "single",
        options: [
          {
            id: "treasury",
            label: "Department of the Treasury",
            count: 145,
          },
          {
            id: "osc",
            label: "Office of Special Counsel",
            count: 7,
          },
        ],
      },
      {
        id: "topic",
        label: "Topic",
        placeholder: "All topics",
        selection: "multiple",
        options: [{ id: "mission", label: "Mission enablement", count: 100 }],
      },
      {
        id: "stage",
        label: "Development stage",
        placeholder: "All stages",
        selection: "single",
        options: [
          { id: "deployed", label: "Deployed", count: 1_072 },
          { id: "pilot", label: "Pilot", count: 408 },
        ],
      },
      {
        id: "impact",
        label: "Impact designation",
        placeholder: "All impact designations",
        selection: "single",
        options: [{ id: "high-impact", label: "High-impact", count: 445 }],
      },
      {
        id: "classification",
        label: "AI classification",
        placeholder: "All classifications",
        selection: "multiple",
        options: [
          { id: "predictive", label: "Predictive AI", count: 100 },
          { id: "generative", label: "Generative AI", count: 50 },
        ],
      },
    ],
    stats: [
      { id: "all", label: "All", count: highImpactOnly ? 445 : 4_079 },
      {
        id: "pilot",
        label: "Pilot",
        count: stageCounts.pilot,
        selection: { facetId: "stage", valueId: "pilot" },
      },
      {
        id: "pre-deployment",
        label: "Pre-deployment",
        count: stageCounts["pre-deployment"],
        selection: { facetId: "stage", valueId: "pre-deployment" },
      },
      {
        id: "deployed",
        label: "Deployed",
        count: stageCounts.deployed,
        selection: { facetId: "stage", valueId: "deployed" },
      },
      {
        id: "retired",
        label: "Retired",
        count: stageCounts.retired,
        selection: { facetId: "stage", valueId: "retired" },
      },
    ],
    distributions: [
      {
        id: "treasury",
        label: "Department of the Treasury",
        shortLabel: "TREAS",
        categoryId: "cfo-act",
        count: 145,
        breakdown: [
          { id: "individual", label: "Individual use cases", count: 129 },
          { id: "cots", label: "COTS in use", count: 16 },
        ],
        selection: { facetId: "agency", valueId: "treasury" },
      },
      ...(selectedAgency === "treasury"
        ? []
        : [
            {
              id: "osc",
              label: "Office of Special Counsel",
              shortLabel: "OSC",
              categoryId: "non-cfo-act",
              count: 7,
              breakdown: [
                { id: "individual", label: "Individual use cases", count: 1 },
                { id: "cots", label: "COTS in use", count: 6 },
              ],
              selection: { facetId: "agency", valueId: "osc" },
            },
          ]),
    ],
  };
}

function LocationProbe() {
  const location = useLocation();
  return (
    <output data-testid="catalog-location" className="sr-only">
      {location.pathname}
      {location.search}
    </output>
  );
}

function renderCatalog(
  dataSource: UiShellDataSource,
  initialEntry = "/catalog",
) {
  return render(
    <MemoryRouter
      initialEntries={[initialEntry]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <UiShellDataProvider dataSource={dataSource}>
        <TooltipProvider delayDuration={0}>
          <CatalogPage />
          <LocationProbe />
        </TooltipProvider>
      </UiShellDataProvider>
    </MemoryRouter>,
  );
}

describe("CatalogPage", () => {
  it("uses the exact catalog browser title", () => {
    renderCatalog(createMockDataSource());
    expect(document.title).toBe(
      "Catalog • Federal AI Use Case Inventory",
    );
  });

  it("reserves honest facet, stat, and distribution geometry while loading", () => {
    const base = createMockDataSource();
    const dataSource: UiShellDataSource = {
      ...base,
      searchCatalog: () => new Promise<CatalogPageData>(() => undefined),
    };

    renderCatalog(dataSource);

    expect(
      document.querySelectorAll("[data-catalog-facets-loading]"),
    ).toHaveLength(5);
    for (const facetSkeleton of document.querySelectorAll(
      "[data-catalog-facets-loading]",
    )) {
      expect(facetSkeleton).toHaveClass("bg-muted-foreground/10");
      expect(facetSkeleton).not.toHaveClass("border");
    }
    const statSkeleton = document.querySelector<HTMLElement>(
      "[data-catalog-stats-loading]",
    );
    expect(statSkeleton).toBeInTheDocument();
    expect(statSkeleton?.children).toHaveLength(5);
    const rail = screen.getByRole("complementary", {
      name: "Catalog distributions",
    });
    expect(within(rail).getByRole("heading", { name: "Agencies" })).toBeVisible();
    expect(
      within(rail).getByRole("heading", { name: "Classifications" }),
    ).toBeVisible();
    expect(within(rail).queryAllByRole("button")).toHaveLength(0);
    expect(screen.getByRole("status", { name: "Loading" })).toBeVisible();
    expect(screen.queryByText("Loading")).not.toBeInTheDocument();
    expect(screen.queryByText("Loading catalog")).not.toBeInTheDocument();
    expect(
      document.querySelector('[data-slot="loading-spinner"] svg'),
    ).toHaveClass("animate-spin");
  });

  it("keeps stat tiles reserved until Mānuka is ready", async () => {
    let resolveFont!: (faces: FontFace[]) => void;
    const fontLoaded = new Promise<FontFace[]>((resolve) => {
      resolveFont = resolve;
    });
    const load = vi.fn(() => fontLoaded);
    Object.defineProperty(document, "fonts", {
      configurable: true,
      value: {
        check: vi.fn(() => false),
        load,
      },
    });

    const base = createMockDataSource();
    renderCatalog({
      ...base,
      searchCatalog: async (request) => catalogFixture(request),
    });

    await screen.findByText("4,079 results");
    expect(load).toHaveBeenCalledWith('700 3rem "Manuka"');
    expect(
      screen.queryByRole("group", { name: "Development stage filters" }),
    ).not.toBeInTheDocument();
    expect(
      document.querySelector("[data-catalog-stats-loading]"),
    ).toBeInTheDocument();

    await act(async () => resolveFont([]));

    expect(
      await screen.findByRole("group", { name: "Development stage filters" }),
    ).toBeVisible();
    expect(
      document.querySelector("[data-catalog-stats-loading]"),
    ).not.toBeInTheDocument();
  });

  it("restores shareable criteria and an open use case from the URL", async () => {
    const requests: CatalogRequest[] = [];
    const base = createMockDataSource();
    const dataSource: UiShellDataSource = {
      ...base,
      async searchCatalog(request) {
        requests.push(request);
        return catalogFixture(request);
      },
    };
    const item = mockCatalogRecords[0].item;
    const directUrl =
      "/catalog?q=night+market&agency=treasury&topic=mission&stage=pilot&impact=high-impact&classification=generative&page=2" +
      `&preview=${encodeURIComponent(item.id)}`;

    renderCatalog(dataSource, directUrl);

    await waitFor(() =>
      expect(requests[requests.length - 1]).toMatchObject({
        query: "night market",
        page: 1,
        filters: {
          agency: "treasury",
          topic: ["mission"],
          stage: "pilot",
          impact: "high-impact",
          classification: ["generative"],
        },
      }),
    );
    expect(
      document.querySelector(
        'input[aria-label="Search federal AI use cases"]',
      ),
    ).toHaveValue("night market");
    expect(
      await screen.findByRole("dialog", { name: item.title }),
    ).toBeVisible();
    expect(screen.getByTestId("catalog-location")).toHaveTextContent(
      `preview=${encodeURIComponent(item.id)}`,
    );

    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() =>
      expect(screen.getByTestId("catalog-location")).not.toHaveTextContent(
        "preview=",
      ),
    );
    expect(screen.getByTestId("catalog-location")).toHaveTextContent(
      "agency=treasury",
    );
    expect(screen.getByTestId("catalog-location")).toHaveTextContent("page=2");
  });

  it("renders the exact reference catalog frame with only inventory copy", async () => {
    const requests: CatalogRequest[] = [];
    const base = createMockDataSource();
    const dataSource: UiShellDataSource = {
      ...base,
      async searchCatalog(request) {
        requests.push(request);
        return catalogFixture(request);
      },
    };

    renderCatalog(dataSource);

    expect(
      await screen.findByRole("searchbox", {
        name: "Search federal AI use cases",
      }),
    ).toHaveAttribute("placeholder", "Search federal AI use cases");
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Download" })).toBeEnabled(),
    );
    for (const filterName of [
      "Agencies",
      "Topics",
      "Stages",
      "Impact designations",
      "Classifications",
    ]) {
      expect(screen.getByRole("button", { name: filterName })).toBeVisible();
    }
    expect(
      screen.queryByRole("button", { name: "All reporting types" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("combobox", { name: "Sort catalog results" }),
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "All, 4,079 items" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.getByRole("button", { name: "Pilot, 440 items" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", {
        name: "Pre-deployment, 1,479 items",
      }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Deployed, 1,040 items" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Retired, 314 items" }),
    ).toBeVisible();

    expect(
      screen.getByRole("switch", { name: "High-impact only" }),
    ).not.toBeChecked();
    expect(
      screen.queryByRole("radio", { name: "List" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("radio", { name: "Cards" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("complementary", { name: "Catalog distributions" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Agencies" })).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Classifications" }),
    ).toBeVisible();

    await waitFor(() =>
      expect(requests[requests.length - 1]).toMatchObject({
        page: 0,
        sort: "explore",
      }),
    );
  });

  it("preserves the catalog frame and empty distribution charts when no use cases match", async () => {
    const base = createMockDataSource();
    const dataSource: UiShellDataSource = {
      ...base,
      async searchCatalog(request) {
        const response = catalogFixture(request);
        return {
          ...response,
          items: [],
          total: 0,
          distributions: [],
          facets: response.facets.map((facet) => ({
            ...facet,
            options: facet.options.map((option) => ({ ...option, count: 0 })),
          })),
        };
      },
    };

    const { container } = renderCatalog(dataSource, "/catalog?stage=retired");

    expect(await screen.findByText("No use cases match")).toBeVisible();
    expect(screen.queryByText("No matching records")).not.toBeInTheDocument();
    expect(screen.getByText("0 results")).toBeVisible();
    expect(
      screen.getByRole("complementary", { name: "Catalog distributions" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Agencies" })).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Classifications" }),
    ).toBeVisible();
    expect(container.querySelectorAll(".agency-bubble-ring")).toHaveLength(2);
    expect(container.querySelectorAll(".agency-bubble-node")).toHaveLength(0);
  });

  it("composes clearable stage tiles with the independent high-impact toggle", async () => {
    const requests: CatalogRequest[] = [];
    const base = createMockDataSource();
    const dataSource: UiShellDataSource = {
      ...base,
      async searchCatalog(request) {
        requests.push(request);
        return catalogFixture(request);
      },
    };

    renderCatalog(dataSource);
    await screen.findByText("4,079 results");

    await userEvent.click(
      screen.getByRole("button", { name: "Pilot, 440 items" }),
    );
    await waitFor(() =>
      expect(requests[requests.length - 1]?.filters).toMatchObject({
        stage: "pilot",
      }),
    );
    expect(await screen.findByText("440 results")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Pilot, 440 items" }),
    ).toHaveAttribute("aria-pressed", "true");

    await userEvent.click(
      screen.getByRole("button", { name: "Pilot, 440 items" }),
    );
    await waitFor(() =>
      expect(requests[requests.length - 1]?.filters?.stage).toBeUndefined(),
    );
    expect(await screen.findByText("4,079 results")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "All, 4,079 items" }),
    ).toHaveAttribute("aria-pressed", "true");

    await userEvent.click(
      screen.getByRole("button", { name: "Pilot, 440 items" }),
    );
    await screen.findByText("440 results");
    const highImpactToggle = screen.getByRole("switch", {
      name: "High-impact only",
    });
    await userEvent.click(highImpactToggle);
    await waitFor(() =>
      expect(requests[requests.length - 1]?.filters).toMatchObject({
        stage: "pilot",
        impact: "high-impact",
      }),
    );
    expect(await screen.findByText("23 results")).toBeInTheDocument();
    expect(highImpactToggle).toBeChecked();
    expect(
      screen.getByRole("button", { name: "Pilot, 23 items" }),
    ).toHaveAttribute("aria-pressed", "true");

    await userEvent.click(
      screen.getByRole("button", { name: "All, 445 items" }),
    );
    await waitFor(() => {
      const current = requests[requests.length - 1]?.filters;
      expect(current?.stage).toBeUndefined();
      expect(current?.impact).toBe("high-impact");
    });
    expect(await screen.findByText("445 results")).toBeInTheDocument();
    expect(highImpactToggle).toBeChecked();
    expect(
      screen.getByRole("button", { name: "All, 445 items" }),
    ).toHaveAttribute("aria-pressed", "true");

    await userEvent.click(highImpactToggle);
    await waitFor(() =>
      expect(requests[requests.length - 1]?.filters?.impact).toBeUndefined(),
    );
    expect(await screen.findByText("4,079 results")).toBeInTheDocument();
    expect(highImpactToggle).not.toBeChecked();
  });

  it("uses the fixed card layout and applies an agency bubble as a single filter", async () => {
    const requests: CatalogRequest[] = [];
    const base = createMockDataSource();
    const dataSource: UiShellDataSource = {
      ...base,
      async searchCatalog(request) {
        requests.push(request);
        return catalogFixture(request);
      },
    };

    const { container } = renderCatalog(dataSource);
    await screen.findByText("4,079 results");

    expect(
      container.querySelector("[data-catalog-layout='cards']"),
    ).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole("button", {
        name: "Filter catalog by Department of the Treasury",
      }),
    );

    await waitFor(() =>
      expect(requests[requests.length - 1]?.filters).toMatchObject({
        agency: "treasury",
      }),
    );
    expect(await screen.findByText("145 results")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Department of the Treasury" }),
    ).toBeVisible();
    const agencyBubbles = container.querySelectorAll("[data-agency-id]");
    expect(agencyBubbles).toHaveLength(1);
    expect(
      screen.queryByRole("button", {
        name: "Filter catalog by Office of Special Counsel",
      }),
    ).not.toBeInTheDocument();
    expect(
      within(agencyBubbles[0] as HTMLElement).getByText("100%"),
    ).toBeInTheDocument();
  });

  it("re-packs classification bubbles around the active multi-select filter", async () => {
    const requests: CatalogRequest[] = [];
    const base = createMockDataSource();
    const dataSource: UiShellDataSource = {
      ...base,
      async searchCatalog(request) {
        requests.push(request);
        return catalogFixture(request);
      },
    };

    const { container } = renderCatalog(dataSource);
    await screen.findByText("4,079 results");
    expect(container.querySelectorAll("[data-classification-id]")).toHaveLength(
      2,
    );

    await userEvent.click(
      screen.getByRole("button", { name: "Filter catalog by Generative AI" }),
    );

    await waitFor(() =>
      expect(requests[requests.length - 1]?.filters).toMatchObject({
        classification: ["generative"],
      }),
    );
    const classificationBubbles = container.querySelectorAll(
      "[data-classification-id]",
    );
    expect(classificationBubbles).toHaveLength(1);
    expect(
      screen.queryByRole("button", { name: "Filter catalog by Predictive AI" }),
    ).not.toBeInTheDocument();
    expect(
      within(classificationBubbles[0] as HTMLElement).getByText("100%"),
    ).toBeInTheDocument();
  });

  it("updates bubble animation and selection only after the requested response resolves", async () => {
    const requests: CatalogRequest[] = [];
    let pendingRequest: CatalogRequest | undefined;
    let resolvePending: ((response: CatalogPageData) => void) | undefined;
    const base = createMockDataSource();
    const dataSource: UiShellDataSource = {
      ...base,
      searchCatalog(request) {
        requests.push(request);
        if (requests.length === 1) {
          return Promise.resolve(catalogFixture(request));
        }
        pendingRequest = request;
        return new Promise((resolve) => {
          resolvePending = resolve;
        });
      },
    };

    const { container } = renderCatalog(dataSource);
    await screen.findByText("4,079 results");

    const rail = screen.getByRole("complementary", {
      name: "Catalog distributions",
    });
    const initialAnimationKey = rail.getAttribute("data-animation-key");
    const bubbleFill = (name: string) =>
      screen
        .getByRole("button", { name: `Filter catalog by ${name}` })
        .querySelector(".agency-bubble-disc");

    expect(bubbleFill("Department of the Treasury")).toHaveAttribute(
      "fill",
      "#09090b",
    );
    expect(bubbleFill("Office of Special Counsel")).toHaveAttribute(
      "fill",
      "#ffffff",
    );

    await userEvent.click(
      screen.getByRole("button", {
        name: "Filter catalog by Office of Special Counsel",
      }),
    );
    await waitFor(() => expect(requests).toHaveLength(2));

    expect(rail).toHaveAttribute("data-animation-key", initialAnimationKey);
    expect(bubbleFill("Department of the Treasury")).toHaveAttribute(
      "fill",
      "#09090b",
    );
    expect(bubbleFill("Office of Special Counsel")).toHaveAttribute(
      "fill",
      "#ffffff",
    );
    expect(container.querySelector("[data-catalog-layout]")).not.toHaveClass(
      "opacity-60",
    );

    await act(async () => {
      if (!resolvePending || !pendingRequest) {
        throw new Error("The filtered catalog request was not pending");
      }
      resolvePending(catalogFixture(pendingRequest));
    });

    await waitFor(() =>
      expect(rail.getAttribute("data-animation-key")).not.toBe(
        initialAnimationKey,
      ),
    );
    expect(bubbleFill("Office of Special Counsel")).toHaveAttribute(
      "fill",
      "#09090b",
    );
  });

  it("uses hasMore pagination without inventing an unknown total", async () => {
    const requests: CatalogRequest[] = [];
    const base = createMockDataSource();
    const dataSource: UiShellDataSource = {
      ...base,
      async searchCatalog(request) {
        requests.push(request);
        return {
          query: request.query || "",
          items: [{ ...mockCatalogRecords[0].item }],
          page: request.page || 0,
          pageSize: request.pageSize || 30,
          hasMore: (request.page || 0) === 0,
          facets: [],
          stats: [],
        };
      },
    };

    renderCatalog(dataSource);

    expect(await screen.findByText("1 results")).toBeInTheDocument();
    expect(screen.getByText("Page 1")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(requests[requests.length - 1]?.page).toBe(1));
    expect(await screen.findByText("Page 2")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  });
});
