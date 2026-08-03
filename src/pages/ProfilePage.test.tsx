import "@testing-library/jest-dom/vitest";

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { UiShellDataProvider, createMockDataSource } from "@/data";
import { targetHref } from "@/lib/routes";
import type {
  CatalogItem,
  ContentProfile,
  EntityTarget,
  UiShellDataSource,
} from "@/types";

import ProfilePage from "./ProfilePage";

Object.defineProperty(window, "scrollTo", {
  configurable: true,
  value: vi.fn(),
});

Object.defineProperty(HTMLElement.prototype, "scrollTo", {
  configurable: true,
  value: vi.fn(),
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function LocationProbe() {
  const location = useLocation();
  return (
    <output data-testid="location">
      {`${location.pathname}${location.search}${location.hash}`}
    </output>
  );
}

describe("ProfilePage agency profiles", () => {
  it("shows only a spinner while the profile is loading", () => {
    const base = createMockDataSource();
    const dataSource: UiShellDataSource = {
      ...base,
      loadProfile: () => new Promise<ContentProfile>(() => undefined),
    };

    render(
      <MemoryRouter
        initialEntries={["/profiles/agency:pending"]}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <UiShellDataProvider dataSource={dataSource}>
          <Routes>
            <Route path="/profiles/:profileId" element={<ProfilePage />} />
          </Routes>
        </UiShellDataProvider>
      </MemoryRouter>,
    );

    const status = screen.getByRole("status", { name: "Loading" });
    expect(status.textContent).toBe("");
    expect(status.querySelector("svg")).toHaveClass("animate-spin");
    expect(screen.queryByText("Loading")).not.toBeInTheDocument();
  });

  it("keeps the master agency in the sidebar and previews a service-scoped related card", async () => {
    const profileId = "agency:department-of-homeland-security";
    const nodeId = `${profileId}:node:individual:1mha4j0cs0ky2`;
    const articleId = `${profileId}:article:individual:1mha4j0cs0ky2`;
    const otherNodeId = `${profileId}:node:individual:ice`;
    const otherArticleId = `${profileId}:article:individual:ice`;
    const profileTarget: EntityTarget = {
      profileId,
      nodeId,
      articleId,
      tabId: "services",
    };
    const item: CatalogItem = {
      id: "individual:department-of-homeland-security:dhs-185",
      kindId: "individual",
      kindLabel: "Individual use case",
      title: "Babel.",
      sourceLabel: "Department of Homeland Security",
      sourceShortLabel: "DHS",
      byline: "CBP",
      metadata: [
        { id: "topic", label: "Topic", value: "Law Enforcement" },
        { id: "stage", label: "Development stage", value: "Pilot" },
        { id: "impact", label: "Impact designation", value: "High-impact" },
      ],
      filterValues: {
        stage: ["pilot"],
        impact: ["high-impact"],
      },
      sourceTarget: profileTarget,
      target: {
        profileId: "individual:department-of-homeland-security:dhs-185",
      },
      matchCount: 0,
      initialMatches: [],
    };
    const otherItem: CatalogItem = {
      ...item,
      id: "individual:department-of-homeland-security:ice-001",
      title: "Cargo screening.",
      byline: "ICE",
      metadata: [
        { id: "topic", label: "Topic", value: "Law Enforcement" },
        { id: "stage", label: "Development stage", value: "Deployed" },
        { id: "impact", label: "Impact designation", value: "Not high-impact" },
      ],
      filterValues: {
        stage: ["deployed"],
        impact: ["not-high-impact"],
      },
      sourceTarget: {
        profileId,
        nodeId: otherNodeId,
        articleId: otherArticleId,
        tabId: "services",
      },
      target: {
        profileId: "individual:department-of-homeland-security:ice-001",
      },
    };
    const profile: ContentProfile = {
      id: profileId,
      kindLabel: "Agency",
      title: "Department of Homeland Security",
      subtitle: "DHS",
      outline: [
        {
          id: nodeId,
          label: "CBP",
          kindLabel: "Bureau or component",
          articleId,
        },
        {
          id: otherNodeId,
          label: "ICE",
          kindLabel: "Bureau or component",
          articleId: otherArticleId,
        },
      ],
      articles: [
        {
          id: articleId,
          nodeId,
          title: "CBP",
          blocks: [],
          relatedItems: [item],
        },
        {
          id: otherArticleId,
          nodeId: otherNodeId,
          title: "ICE",
          blocks: [],
          relatedItems: [otherItem],
        },
      ],
      tabs: [
        {
          id: "services",
          label: "Use cases",
          kind: "articles",
          articleIds: [articleId, otherArticleId],
        },
      ],
      defaultTabId: "services",
      defaultArticleId: articleId,
    };
    const base = createMockDataSource();
    const loadProfile = vi.fn(async () => profile);
    const searchProfile: NonNullable<UiShellDataSource["searchProfile"]> =
      async (request) => ({
        profileId,
        query: request.query,
        results: [
          {
            id: `${otherArticleId}:search-result`,
            profileId,
            nodeId: otherNodeId,
            articleId: otherArticleId,
            title: "ICE",
            excerpt: "1 related use case",
            target: {
              profileId,
              nodeId: otherNodeId,
              articleId: otherArticleId,
              tabId: "services",
            },
          },
        ],
        total: 1,
        page: request.page ?? 0,
        pageSize: request.pageSize ?? 10,
        hasMore: false,
      });
    const loadPreview = vi.fn(async () => ({
      target: item.target,
      kindLabel: item.kindLabel,
      title: item.title,
      sourceLabel: item.sourceLabel,
      sourceShortLabel: item.sourceShortLabel,
      byline: item.byline,
      metadata: item.metadata,
    }));
    const dataSource: UiShellDataSource = {
      searchCatalog: base.searchCatalog,
      loadProfile,
      loadPreview,
      searchProfile,
    };

    render(
      <MemoryRouter
        initialEntries={[
          targetHref({ ...profileTarget, nodeId: `${profileId}:node:invalid` }),
        ]}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <UiShellDataProvider dataSource={dataSource}>
          <Routes>
            <Route path="/profiles/:profileId" element={<ProfilePage />} />
          </Routes>
        </UiShellDataProvider>
      </MemoryRouter>,
    );

    const agencyHeading = await screen.findByRole("heading", {
      name: "Department of Homeland Security",
    });
    expect(agencyHeading).toBeVisible();
    expect(agencyHeading.nextElementSibling).toHaveTextContent("DHS");
    expect(
      agencyHeading.nextElementSibling?.querySelector("svg"),
    ).not.toBeInTheDocument();
    const agencyMaster = document.querySelector<HTMLElement>("[data-agency-master]");
    const profileShell = document.querySelector("[data-agency-profile]");
    const contentScroll = document.querySelector<HTMLElement>(
      "[data-profile-content-scroll]",
    );
    if (!agencyMaster || !contentScroll) {
      throw new Error("Profile scroll panes were unavailable");
    }
    expect(agencyMaster).toContainElement(agencyHeading);
    expect(agencyMaster).toHaveAttribute("data-plan-profile-scroll");
    expect(profileShell).toHaveClass("xl:h-full", "xl:min-h-0");
    expect(profileShell).not.toHaveClass("xl:h-screen");
    expect(profileShell).toHaveAttribute(
      "data-service-id",
      nodeId,
    );
    expect(contentScroll).toHaveAttribute("data-plan-profile-scroll");
    expect(contentScroll).toHaveClass("visible-scrollbar");
    expect(contentScroll).not.toHaveClass("hover-scrollbar");
    expect(agencyMaster).toHaveClass("hover-scrollbar");
    expect(document.querySelector("[data-profile-sidebar-details]")).toHaveClass(
      "hidden",
      "xl:flex",
    );
    expect(
      screen.getByRole("textbox", { name: "Search this profile" }),
    ).toHaveAttribute("placeholder", "Search agency profile");
    expect(screen.getByRole("button", { name: "Download" })).toBeEnabled();

    Object.defineProperty(agencyMaster, "scrollTop", {
      configurable: true,
      writable: true,
      value: 84,
    });
    let repaint: FrameRequestCallback | undefined;
    const animationFrame = vi
      .spyOn(window, "requestAnimationFrame")
      .mockImplementationOnce((callback) => {
        repaint = callback;
        return 2;
      });
    fireEvent.mouseEnter(agencyMaster);
    expect(agencyMaster.style.overflowY).toBe("hidden");
    repaint?.(0);
    expect(agencyMaster.style.overflowY).toBe("");
    expect(agencyMaster.scrollTop).toBe(84);
    animationFrame.mockRestore();

    const breadcrumb = screen.getByRole("navigation", { name: "breadcrumb" });
    const homeLink = within(breadcrumb).getByRole("link", { name: "Home" });
    expect(homeLink).toHaveAttribute(
      "href",
      targetHref({ profileId }),
    );
    expect(within(breadcrumb).getByText("CBP", { exact: true })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(breadcrumb).toHaveTextContent(/Home\s*\/\s*CBP/);

    const related = document.querySelector("[data-agency-related-catalog]");
    expect(related).toBeInTheDocument();
    expect(related).not.toHaveClass("rise-in");
    const summary = document.querySelector("[data-agency-catalog-summary]");
    expect(summary).toBeInTheDocument();
    expect(
      within(summary as HTMLElement).getByRole("button", {
        name: "All, 1 item",
      }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      within(summary as HTMLElement).getByRole("button", {
        name: "Pilot, 1 item",
      }),
    ).toBeVisible();
    expect(
      within(summary as HTMLElement).getByRole("button", {
        name: "Deployed, 0 items",
      }),
    ).toBeVisible();
    expect(within(summary as HTMLElement).getByRole("status")).toHaveTextContent(
      "1 result",
    );
    expect(related?.querySelectorAll("[data-catalog-item]")).toHaveLength(1);
    expect(
      within(related as HTMLElement).queryByRole("button", {
        name: "Preview Individual use case: Cargo screening",
      }),
    ).not.toBeInTheDocument();
    expect(
      related?.querySelector("[data-catalog-service-link]"),
    ).not.toBeInTheDocument();
    expect(
      related?.querySelector("[data-catalog-footer]"),
    ).not.toBeInTheDocument();

    const previewTrigger = within(related as HTMLElement).getByRole("button", {
      name: "Preview Individual use case: Babel",
    });
    await userEvent.click(previewTrigger);
    const preview = await screen.findByRole("dialog");
    expect(
      within(preview).getByRole("heading", { name: "Babel" }),
    ).toBeVisible();
    expect(loadPreview).toHaveBeenCalledWith(
      item.target,
      expect.any(AbortSignal),
    );
    expect(
      within(preview).queryByRole("link", { name: "Go to agency profile" }),
    ).not.toBeInTheDocument();

    await userEvent.click(within(preview).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(previewTrigger).toHaveFocus());

    const deployedFilter = within(summary as HTMLElement).getByRole("button", {
      name: "Deployed, 0 items",
    });
    await userEvent.click(deployedFilter);
    expect(deployedFilter).toHaveFocus();
    await waitFor(() =>
      expect(
        related?.querySelectorAll("[data-catalog-item]"),
      ).toHaveLength(0),
    );

    await userEvent.click(homeLink);
    await waitFor(() =>
      expect(document.querySelector("[data-agency-profile]")).not.toHaveAttribute(
        "data-service-id",
      ),
    );
    expect(homeLink).toHaveFocus();
    expect(within(breadcrumb).getByRole("link", { name: "Home" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(breadcrumb).toHaveTextContent(/^Home$/);
    const homeRelated = document.querySelector("[data-agency-related-catalog]");
    expect(homeRelated).toBe(related);
    expect(document.querySelector("[data-agency-catalog-summary]")).toBe(summary);
    expect(homeRelated?.querySelectorAll("[data-catalog-item]")).toHaveLength(1);
    expect(
      within(homeRelated as HTMLElement).getByRole("button", {
        name: "Preview Individual use case: Cargo screening",
      }),
    ).toBeVisible();
    expect(
      within(summary as HTMLElement).getByRole("button", {
        name: "All, 2 items",
      }),
    ).toBeVisible();
    expect(
      within(summary as HTMLElement).getByRole("button", {
        name: "Pilot, 1 item",
      }),
    ).toBeVisible();
    expect(
      within(summary as HTMLElement).getByRole("button", {
        name: "Deployed, 1 item",
      }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(within(summary as HTMLElement).getByRole("status")).toHaveTextContent(
      "1 result",
    );

    const highImpactSwitch = within(summary as HTMLElement).getByRole("switch", {
      name: "High-impact only",
    });
    await userEvent.click(highImpactSwitch);
    expect(highImpactSwitch).toHaveFocus();
    expect(highImpactSwitch).toBeChecked();
    await waitFor(() =>
      expect(
        related?.querySelectorAll("[data-catalog-item]"),
      ).toHaveLength(0),
    );
    expect(
      within(summary as HTMLElement).getByRole("button", {
        name: "Deployed, 0 items",
      }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(within(summary as HTMLElement).getByRole("status")).toHaveTextContent(
      "0 results",
    );

    await userEvent.click(
      within(summary as HTMLElement).getByRole("button", {
        name: "All, 1 item",
      }),
    );
    expect(
      screen.getByRole("button", {
        name: "Preview Individual use case: Babel",
      }),
    ).toBeVisible();

    const agencyFilters = screen.getByRole("navigation", {
      name: "Agency catalog filters",
    });
    const iceFilter = within(agencyFilters).getByRole("link", { name: /ICE/ });
    const contentScrollTo = vi.mocked(contentScroll.scrollTo);
    contentScrollTo.mockClear();
    await userEvent.click(iceFilter);
    expect(iceFilter).toHaveFocus();
    await waitFor(() =>
      expect(document.querySelector("[data-agency-profile]")).toHaveAttribute(
        "data-service-id",
        otherNodeId,
      ),
    );
    await waitFor(() =>
      expect(contentScrollTo).toHaveBeenCalledWith({
        top: 0,
        left: 0,
        behavior: "auto",
      }),
    );
    expect(breadcrumb).toHaveTextContent(/Home\s*\/\s*ICE/);
    expect(document.querySelector("[data-agency-related-catalog]")).toBe(related);
    expect(related).not.toHaveClass("rise-in");
    expect(document.querySelector("[data-agency-catalog-summary]")).toBe(summary);
    expect(highImpactSwitch).not.toBeChecked();
    expect(highImpactSwitch).toBeDisabled();
    expect(highImpactSwitch.closest("label")).toHaveAttribute(
      "data-disabled",
      "",
    );
    expect(highImpactSwitch.closest("label")).toHaveClass(
      "text-muted-foreground",
    );
    expect(
      within(summary as HTMLElement).getByRole("button", {
        name: "All, 1 item",
      }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(within(summary as HTMLElement).getByRole("status")).toHaveTextContent(
      "1 result",
    );
    expect(related?.querySelectorAll("[data-catalog-item]")).toHaveLength(1);
    expect(
      screen.getByRole("button", {
        name: "Preview Individual use case: Cargo screening",
      }),
    ).toBeVisible();

    const returnHomeLink = within(breadcrumb).getByRole("link", { name: "Home" });
    await userEvent.click(returnHomeLink);
    await waitFor(() =>
      expect(document.querySelector("[data-agency-profile]")).not.toHaveAttribute(
        "data-service-id",
      ),
    );
    expect(returnHomeLink).toHaveFocus();
    expect(highImpactSwitch).toBeChecked();
    expect(highImpactSwitch).toBeEnabled();
    expect(
      within(summary as HTMLElement).getByRole("button", {
        name: "All, 1 item",
      }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(within(summary as HTMLElement).getByRole("status")).toHaveTextContent(
      "1 result",
    );
    expect(
      screen.getByRole("button", {
        name: "Preview Individual use case: Babel",
      }),
    ).toBeVisible();

    const searchBox = screen.getByRole("textbox", {
      name: "Search this profile",
    });
    await userEvent.type(searchBox, "ICE");
    const matchesLabel = await screen.findByText("Profile matches");
    expect(
      screen.getByRole("region", { name: "Profile search results" }),
    ).toHaveClass(
      "max-h-[min(24rem,calc(100dvh-8rem))]",
      "overflow-y-auto",
      "overscroll-contain",
    );
    const searchResult = within(matchesLabel.parentElement as HTMLElement).getByRole(
      "link",
      { name: /ICE/ },
    );
    await userEvent.click(searchResult);
    await waitFor(() => expect(searchBox).toHaveValue(""));
    await waitFor(() => expect(searchBox).toHaveFocus());
    expect(document.querySelector("[data-agency-profile]")).toHaveAttribute(
      "data-service-id",
      otherNodeId,
    );
  });

  it("renders scoped catalog cards with match excerpts and shareable previews", async () => {
    const profileId = "agency:example-agency";
    const nodeId = `${profileId}:node:individual:service`;
    const articleId = `${profileId}:article:individual:service`;
    const sourceTarget: EntityTarget = {
      profileId,
      nodeId,
      articleId,
      tabId: "services",
    };
    const item: CatalogItem = {
      id: "individual:example-agency:record-1",
      kindId: "individual",
      kindLabel: "Individual use case",
      title: "Benefits navigator",
      sourceLabel: "Example Agency",
      byline: "Digital Service",
      sourceTarget,
      target: { profileId: "individual:example-agency:record-1" },
      filterValues: {
        stage: ["pilot"],
        impact: ["not-high-impact"],
      },
      matchCount: 0,
      initialMatches: [],
    };
    const matchedItem: CatalogItem = {
      ...item,
      matchCount: 1,
      initialMatches: [
        {
          id: `${item.id}:match:problem`,
          itemId: item.id,
          label: "Overview",
          title: "Problem addressed",
          excerpt: "The navigator finds applicable benefit programs for residents.",
          matchedField: "Problem addressed",
          target: item.target,
        },
      ],
      nextMatchPage: 1,
    };
    const profile: ContentProfile = {
      id: profileId,
      kindLabel: "Federal agency",
      title: "Example Agency",
      outline: [
        {
          id: nodeId,
          label: "Digital Service",
          kindLabel: "Bureau or component",
          articleId,
        },
      ],
      articles: [
        {
          id: articleId,
          nodeId,
          title: "Digital Service",
          blocks: [],
          relatedItems: [item],
        },
      ],
      tabs: [{ id: "services", label: "Use cases", kind: "articles" }],
      defaultTabId: "services",
      defaultArticleId: articleId,
    };
    const base = createMockDataSource();
    const searchProfileCatalog: NonNullable<
      UiShellDataSource["searchProfileCatalog"]
    > = vi.fn(async (request) => ({
      query: request.query || "",
      items: [matchedItem],
      total: 1,
      page: request.page ?? 0,
      pageSize: request.pageSize ?? 30,
      hasMore: false,
      facets: [],
      stats: [
        { id: "all", label: "All", count: 1 },
        {
          id: "pilot",
          label: "Pilot",
          count: 1,
          selection: { facetId: "stage", valueId: "pilot" },
        },
      ],
    }));
    const dataSource: UiShellDataSource = {
      searchCatalog: base.searchCatalog,
      loadProfile: async () => profile,
      searchProfileCatalog,
      loadPreview: async () => ({
        target: item.target,
        kindLabel: item.kindLabel,
        title: item.title,
        sourceLabel: item.sourceLabel,
        byline: item.byline,
      }),
    };

    render(
      <MemoryRouter
        initialEntries={[targetHref({ profileId })]}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <UiShellDataProvider dataSource={dataSource}>
          <Routes>
            <Route
              path="/profiles/:profileId"
              element={
                <>
                  <ProfilePage />
                  <LocationProbe />
                </>
              }
            />
          </Routes>
        </UiShellDataProvider>
      </MemoryRouter>,
    );

    const heading = await screen.findByRole("heading", { name: "Example Agency" });
    await waitFor(() => expect(heading).toHaveFocus());
    const search = screen.getByRole("textbox", { name: "Search this profile" });
    expect(search.closest("[data-profile-search-mode]")).toHaveAttribute(
      "data-profile-search-mode",
      "catalog",
    );
    await userEvent.click(search);
    await userEvent.type(search, "applicable benefit");
    expect(search).toHaveValue("applicable benefit");

    await waitFor(() => expect(searchProfileCatalog).toHaveBeenCalled());
    const matches = await screen.findByRole("list", {
      name: "Matches for applicable benefit",
    });
    expect(
      screen.getByRole("region", {
        name: "Use cases related to Example Agency",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Download" })).toBeDisabled();
    const card = screen.getByRole("button", {
      name: "Preview Individual use case: Benefits navigator",
    });
    expect(screen.queryByRole("region", { name: "Profile search results" })).not.toBeInTheDocument();
    expect(matches).toHaveTextContent(
      "The navigator finds applicable benefit programs for residents.",
    );
    expect(
      screen.getByRole("link", {
        name: "Go to agency profile: Digital Service, Example Agency",
      }),
    ).toHaveAttribute("href", targetHref(sourceTarget));
    expect(searchProfileCatalog).toHaveBeenCalledWith(
      expect.objectContaining({
        profileId,
        query: "applicable benefit",
        page: 0,
      }),
      expect.any(AbortSignal),
    );

    await userEvent.click(card);
    await screen.findByRole("dialog");
    expect(screen.getByTestId("location")).toHaveTextContent(
      targetHref({ ...sourceTarget, previewId: item.id }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() =>
      expect(screen.getByTestId("location")).toHaveTextContent(
        targetHref(sourceTarget),
      ),
    );
  });
});

describe("ProfilePage reading profiles", () => {
  it("keeps tabs and the active reading context inside the framed scroller", async () => {
    render(
      <MemoryRouter
        initialEntries={["/profiles/night-market-field-guide"]}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <UiShellDataProvider dataSource={createMockDataSource()}>
          <Routes>
            <Route path="/profiles/:profileId" element={<ProfilePage />} />
          </Routes>
        </UiShellDataProvider>
      </MemoryRouter>,
    );

    await screen.findByRole("heading", { name: "After Dark" });
    const profileMain = document.getElementById("profile-content");
    const contentScroll = document.querySelector<HTMLElement>(
      "[data-profile-content-scroll]",
    );
    const stickyToolbar = document.querySelector<HTMLElement>(
      "[data-profile-sticky-toolbar]",
    );
    if (!profileMain || !contentScroll || !stickyToolbar) {
      throw new Error("The reading profile frame was unavailable");
    }

    expect(profileMain).toHaveClass("mx-3", "rounded-xl", "xl:rounded-none");
    expect(contentScroll).toContainElement(screen.getByRole("tablist"));
    expect(contentScroll).toContainElement(stickyToolbar);
    expect(stickyToolbar).toHaveClass("sticky", "top-0");

    const articleHeading = screen.getByRole("heading", {
      name: "Arrive before the lights come on",
    });
    expect(articleHeading.closest("article")).toHaveClass(
      "max-w-3xl",
      "sm:py-12",
    );
    expect(articleHeading).toHaveClass("mt-5", "leading-[1.1]");
    expect(articleHeading).not.toHaveClass("sm:text-6xl");

    const contextTitle = document.querySelector<HTMLElement>(
      "[data-profile-context-title]",
    );
    if (!contextTitle) throw new Error("The active profile title was unavailable");
    expect(contextTitle).toHaveAttribute("aria-hidden", "true");
    expect(contextTitle).toHaveClass("opacity-0");

    Object.defineProperty(contentScroll, "scrollTop", {
      configurable: true,
      writable: true,
      value: 121,
    });
    fireEvent.scroll(contentScroll);
    expect(contextTitle).toHaveAttribute("aria-hidden", "false");
    expect(contextTitle).toHaveClass("opacity-100");
  });
});
