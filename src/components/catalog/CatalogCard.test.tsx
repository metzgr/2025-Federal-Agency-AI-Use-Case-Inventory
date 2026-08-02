import "@testing-library/jest-dom/vitest";

import type { ReactElement } from "react";
import {
  cleanup,
  render as renderWithTestingLibrary,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "@/components/ui/tooltip";
import { createMockDataSource, mockCatalogRecords } from "@/data";
import { targetHref } from "@/lib/routes";
import type { CatalogMatch, UiShellDataSource } from "@/types";

import { CatalogCard } from "./CatalogCard";

afterEach(cleanup);

function render(ui: ReactElement) {
  return renderWithTestingLibrary(
    <TooltipProvider delayDuration={0} skipDelayDuration={0}>
      {ui}
    </TooltipProvider>,
  );
}

function match(id: string, excerpt: string): CatalogMatch {
  return {
    id,
    itemId: "night-market-field-guide",
    excerpt,
    target: { profileId: "night-market-field-guide" },
  };
}

describe("CatalogCard", () => {
  it("links an individual bureau footer to its scoped agency profile", () => {
    const sourceTarget = {
      profileId: "agency:department-of-homeland-security",
      nodeId:
        "agency:department-of-homeland-security:node:individual:1mha4j0cs0ky2",
      articleId:
        "agency:department-of-homeland-security:article:individual:1mha4j0cs0ky2",
      tabId: "services",
    };
    const item = {
      ...mockCatalogRecords[0].item,
      id: "individual:department-of-homeland-security:dhs-185",
      kindId: "individual",
      kindLabel: "Individual use case",
      title: "Babel.",
      sourceLabel: "Department of Homeland Security",
      sourceShortLabel: "DHS",
      byline: "CBP",
      sourceTarget,
      target: {
        profileId: "individual:department-of-homeland-security:dhs-185",
      },
      metadata: [
        ...(mockCatalogRecords[0].item.metadata ?? []),
        { id: "topic", label: "Topic", value: "Law Enforcement" },
      ],
      badges: [
        ...(mockCatalogRecords[0].item.badges ?? []),
        { id: "high-impact", label: "High-impact" },
      ],
    };

    render(
      <MemoryRouter
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <CatalogCard
          item={item}
          query=""
          searching={false}
          layout="cards"
          dataSource={createMockDataSource()}
          matchPageSize={10}
        />
      </MemoryRouter>,
    );

    const footerLink = screen.getByRole("link", {
      name: "Go to agency profile: CBP, Department of Homeland Security",
    });
    expect(footerLink).toHaveAttribute("data-catalog-service-link", "");
    expect(footerLink).toHaveAttribute("href", targetHref(sourceTarget));
    const footerLines = footerLink.querySelectorAll("p");
    expect(footerLines[0]).toHaveTextContent("CBP");
    expect(footerLines[1]).toHaveTextContent("Department of Homeland Security");
    expect(screen.getByText("Law Enforcement", { exact: true })).toBeVisible();
    expect(screen.getByText("High-impact", { exact: true })).toHaveClass(
      "border-0",
      "bg-highlight/25",
      "text-highlight-foreground",
    );
    expect(screen.getByRole("heading", { name: "Babel" })).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Open Individual use case: Babel" }),
    ).toHaveAttribute("href", targetHref(item.target));
  });

  it("links a COTS product footer to its scoped agency profile", () => {
    const sourceTarget = {
      profileId: "agency:department-of-housing-and-urban-development",
      nodeId:
        "agency:department-of-housing-and-urban-development:node:cots:31ovfm2tygbkh",
      articleId:
        "agency:department-of-housing-and-urban-development:article:cots:31ovfm2tygbkh",
      tabId: "services",
    };
    const item = {
      ...mockCatalogRecords[0].item,
      id: "cots:department-of-housing-and-urban-development:mdkb0lbdadyj",
      kindId: "cots",
      kindLabel: "Consolidated COTS use",
      title:
        "Generating first drafts of documents, briefing, or communication materials using AI.",
      sourceLabel: "Department of Housing and Urban Development",
      sourceShortLabel: "HUD",
      byline: "Microsoft Copilot",
      sourceTarget,
      target: {
        profileId:
          "cots:department-of-housing-and-urban-development:mdkb0lbdadyj",
      },
    };

    render(
      <MemoryRouter
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <CatalogCard
          item={item}
          query=""
          searching={false}
          layout="cards"
          dataSource={createMockDataSource()}
          matchPageSize={10}
        />
      </MemoryRouter>,
    );

    const footerLink = screen.getByRole("link", {
      name: "Go to agency profile: Microsoft Copilot, Department of Housing and Urban Development",
    });
    expect(footerLink).toHaveAttribute("data-catalog-service-link", "");
    expect(footerLink).toHaveAttribute("href", targetHref(sourceTarget));
    const footerLines = footerLink.querySelectorAll("p");
    expect(footerLines[0]).toHaveTextContent("Microsoft Copilot");
    expect(footerLines[1]).toHaveTextContent(
      "Department of Housing and Urban Development",
    );
  });

  it("labels the catalog card preview and agency footer hover targets", async () => {
    const user = userEvent.setup();
    const onOpenPreview = vi.fn();
    const item = {
      ...mockCatalogRecords[0].item,
      sourceTarget: {
        profileId: "agency:lantern-house",
        nodeId: "agency:lantern-house:node:guide",
        articleId: "agency:lantern-house:article:guide",
        tabId: "services",
      },
    };

    const renderCatalogCard = () =>
      render(
        <MemoryRouter
          future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
        >
          <CatalogCard
            item={item}
            query=""
            searching={false}
            layout="cards"
            dataSource={createMockDataSource()}
            matchPageSize={10}
            onOpenPreview={onOpenPreview}
          />
        </MemoryRouter>,
      );

    renderCatalogCard();

    const previewTrigger = screen.getByRole("button", {
      name: `Preview ${item.kindLabel}: ${item.title}`,
    });
    await user.hover(previewTrigger);
    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "View use case",
    );

    cleanup();
    renderCatalogCard();
    const agencyTrigger = screen.getByRole("link", {
      name: `Go to agency profile: ${item.byline ? `${item.byline}, ` : ""}${item.sourceLabel}`,
    });
    await user.hover(agencyTrigger);
    expect(
      await screen.findByText("Go to agency profile", {
        selector: '[role="tooltip"]',
      }),
    ).toBeVisible();
  });

  it("turns a related card footer into a preview action without linking away", async () => {
    const onOpenPreview = vi.fn();
    const item = {
      ...mockCatalogRecords[0].item,
      sourceTarget: {
        profileId: "agency:lantern-house",
        nodeId: "agency:lantern-house:node:guide",
        articleId: "agency:lantern-house:article:guide",
        tabId: "services",
      },
    };

    render(
      <MemoryRouter
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <CatalogCard
          item={item}
          query=""
          searching={false}
          layout="cards"
          dataSource={createMockDataSource()}
          matchPageSize={10}
          onOpenPreview={onOpenPreview}
          footerAction="preview"
        />
      </MemoryRouter>,
    );

    await userEvent.click(
      screen.getByRole("button", {
        name: `Preview use case: ${mockCatalogRecords[0].item.title}`,
      }),
    );

    expect(onOpenPreview).toHaveBeenCalledWith(item, expect.any(HTMLElement));
    expect(
      document.querySelector("[data-catalog-service-link]"),
    ).not.toBeInTheDocument();
  });

  it("renders an agency-profile card as one compact rounded preview surface", async () => {
    const onOpenPreview = vi.fn();
    const item = mockCatalogRecords[0].item;

    render(
      <MemoryRouter
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <CatalogCard
          item={item}
          query=""
          searching={false}
          layout="cards"
          dataSource={createMockDataSource()}
          matchPageSize={10}
          onOpenPreview={onOpenPreview}
          footerAction="hidden"
        />
      </MemoryRouter>,
    );

    const card = document.querySelector("[data-catalog-item]");
    expect(card).toHaveClass("h-[112px]", "rounded-lg");
    expect(
      card?.querySelector("[data-catalog-footer]"),
    ).not.toBeInTheDocument();
    const trigger = screen.getByRole("button", {
      name: `Preview ${item.kindLabel}: ${item.title}`,
    });
    expect(trigger).toHaveClass("inset-0", "rounded-lg");
    await userEvent.click(trigger);
    expect(onOpenPreview).toHaveBeenCalledWith(item, expect.any(HTMLElement));
  });

  it("opens a search match in the use-case preview when previewing is available", async () => {
    const user = userEvent.setup();
    const onOpenPreview = vi.fn();
    const item = {
      ...mockCatalogRecords[0].item,
      matchCount: 1,
      initialMatches: [
        {
          ...match("title-match", "After Dark is a field guide."),
          title: "After Dark",
        },
      ],
    };

    render(
      <MemoryRouter
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <CatalogCard
          item={item}
          query="After Dark"
          searching
          layout="cards"
          dataSource={createMockDataSource()}
          matchPageSize={10}
          onOpenPreview={onOpenPreview}
        />
      </MemoryRouter>,
    );

    const matchTrigger = screen.getByRole("button", {
      name: "Preview match: After Dark",
    });
    expect(screen.getByText("1 match", { exact: true })).toHaveClass(
      "inline-flex",
      "h-5",
      "items-center",
      "text-xs",
      "font-medium",
      "leading-5",
      "text-muted-foreground",
    );
    await user.hover(matchTrigger);
    const tooltip = await screen.findByRole("tooltip");
    expect(tooltip).toHaveTextContent("Go to excerpt");
    expect(tooltip).toHaveClass("border-card");
    await user.click(matchTrigger);
    expect(onOpenPreview).toHaveBeenCalledWith(item, expect.any(HTMLElement));
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  it("uses one specific eyebrow for identity and section matches", () => {
    const identityMatch = {
      ...match(
        "identity-match",
        "AI-Assisted Legal Research · Department of Transportation",
      ),
      label: "Identity",
      title: "AI-Assisted Legal Research",
    };
    const overviewMatch = {
      ...match("problem-match", "The research tool summarizes key cases."),
      label: "Overview",
      title: "Problem addressed",
    };

    render(
      <MemoryRouter
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <CatalogCard
          item={{
            ...mockCatalogRecords[0].item,
            matchCount: 2,
            initialMatches: [identityMatch, overviewMatch],
          }}
          query="research"
          searching
          layout="cards"
          dataSource={createMockDataSource()}
          matchPageSize={10}
        />
      </MemoryRouter>,
    );

    const headings = [...document.querySelectorAll("[data-match-heading]")].map(
      (heading) => heading.textContent,
    );
    expect(headings).toEqual(["Metadata", "Problem addressed"]);
    expect(screen.getByText("2 matches", { exact: true })).toBeVisible();
    expect(screen.queryByText("Identity", { exact: true })).not.toBeInTheDocument();
    expect(screen.queryByText("Overview", { exact: true })).not.toBeInTheDocument();
    expect(
      screen.queryByText("AI-Assisted Legal Research", { exact: true }),
    ).not.toBeInTheDocument();
  });

  it("replays page zero when initial matches are an arbitrary preview", async () => {
    const first = match("first", "First market match");
    const second = match("second", "Second market match");
    const third = match("third", "Third market match");
    const requestedPages: number[] = [];
    const base = createMockDataSource();
    const dataSource: UiShellDataSource = {
      ...base,
      async loadCatalogMatches(request) {
        const page = request.page || 0;
        requestedPages.push(page);
        return {
          itemId: request.itemId,
          query: request.query,
          matches: page === 0 ? [first, second] : [third],
          total: 3,
          page,
          pageSize: request.pageSize || 10,
          hasMore: page === 0,
        };
      },
    };

    render(
      <MemoryRouter
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <CatalogCard
          item={{
            ...mockCatalogRecords[0].item,
            matchCount: 3,
            initialMatches: [first],
            nextMatchPage: undefined,
          }}
          query="market"
          searching
          layout="cards"
          dataSource={dataSource}
          matchPageSize={10}
        />
      </MemoryRouter>,
    );

    await userEvent.click(screen.getByRole("button", { name: "More matches" }));
    expect(await screen.findByText(/Second/)).toBeInTheDocument();
    expect(requestedPages).toEqual([0]);

    await userEvent.click(screen.getByRole("button", { name: "More matches" }));
    expect(await screen.findByText(/Third/)).toBeInTheDocument();
    await waitFor(() => expect(requestedPages).toEqual([0, 1]));
    expect(
      screen.queryByRole("button", { name: "More matches" }),
    ).not.toBeInTheDocument();
  });
});
