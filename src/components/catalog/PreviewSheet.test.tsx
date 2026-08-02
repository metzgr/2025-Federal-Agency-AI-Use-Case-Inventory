import "@testing-library/jest-dom/vitest";

import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { CatalogItem, ProfilePreview } from "@/types";

import { PreviewSheet } from "./PreviewSheet";

const agency =
  "Committee for Purchase from People Who are Blind or Significantly Disabled";
const title =
  "Generating first drafts of documents, briefing, or communication materials using AI.";
const product = "Microsoft 365 Copilot GCC";

const cotsItem: CatalogItem = {
  id: "cots:abilityone:first-drafts",
  kindId: "cots",
  kindLabel: "Consolidated COTS use",
  eyebrow: "2025 consolidated COTS reporting",
  title,
  subtitle: product,
  sourceLabel: agency,
  sourceShortLabel: "ABILITYONE",
  byline: product,
  badges: [
    {
      id: "cots:abilityone:first-drafts:badge:reported-use",
      label: "Agency reported use",
      tone: "accent",
    },
  ],
  metadata: [
    {
      id: "cots:abilityone:first-drafts:field:topic",
      label: "Topic",
      value: "Consolidated COTS (not applicable)",
    },
    {
      id: "cots:abilityone:first-drafts:field:agency-use",
      label: "Agency use",
      value: "Yes",
    },
    {
      id: "cots:abilityone:first-drafts:field:product",
      label: "Product or service",
      value: product,
    },
    {
      id: "cots:abilityone:first-drafts:field:licenses",
      label: "Estimated licenses or users",
      value: "1-100",
    },
  ],
  sourceTarget: {
    profileId:
      "agency:committee-for-purchase-from-people-who-are-blind-or-significantly-disabled",
    nodeId:
      "agency:committee-for-purchase-from-people-who-are-blind-or-significantly-disabled:node:cots:q5hjitsppoti",
    articleId:
      "agency:committee-for-purchase-from-people-who-are-blind-or-significantly-disabled:article:cots:q5hjitsppoti",
    tabId: "services",
  },
  target: { profileId: "cots:abilityone:first-drafts" },
  matchCount: 0,
  initialMatches: [],
};

const cotsPreview: ProfilePreview = {
  target: cotsItem.target,
  kindLabel: cotsItem.kindLabel,
  title,
  sourceLabel: agency,
  sourceShortLabel: "ABILITYONE",
  byline: product,
  badges: cotsItem.badges,
  metadata: [
    {
      id: "cots:abilityone:first-drafts:field:agency",
      label: "Agency",
      value: agency,
    },
    {
      id: "cots:abilityone:first-drafts:field:task",
      label: "Reported task",
      value: title,
    },
    {
      id: "cots:abilityone:first-drafts:field:agency-use",
      label: "Agency use",
      value: "Yes",
    },
    {
      id: "cots:abilityone:first-drafts:field:product",
      label: "Product or service",
      value: product,
    },
    {
      id: "cots:abilityone:first-drafts:field:licenses",
      label: "Estimated licenses or users",
      value: "1-100",
    },
  ],
};

afterEach(cleanup);

describe("PreviewSheet", () => {
  it("moves the COTS agency into the strip and renders the remaining source fields in order", () => {
    render(
      <MemoryRouter
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <PreviewSheet
          item={cotsItem}
          preview={cotsPreview}
          loading={false}
          error={null}
          onOpenChange={vi.fn()}
          onRetry={vi.fn()}
        />
      </MemoryRouter>,
    );

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveClass("h-dvh", "max-h-dvh", "overflow-hidden");
    expect(dialog).not.toHaveClass("overflow-y-auto");
    const scrollViewport = dialog.querySelector(
      "[data-preview-scroll-viewport]",
    );
    expect(scrollViewport).toHaveClass(
      "visible-scrollbar",
      "min-h-0",
      "flex-1",
      "overflow-y-auto",
      "overscroll-y-none",
    );
    expect(scrollViewport).not.toHaveClass("no-scrollbar");
    expect(
      within(dialog).getByRole("link", { name: "Go to agency profile" }),
    ).toBeVisible();
    expect(
      within(dialog).queryByText("Use case", { exact: true }),
    ).not.toBeInTheDocument();

    const agencyStrip = document.querySelector<HTMLElement>(
      "[data-preview-agency-strip]",
    );
    expect(agencyStrip).not.toBeNull();
    expect(agencyStrip?.textContent?.trim()).toBe(`ABILITYONE • ${agency}`);
    expect(agencyStrip).not.toHaveTextContent(product);

    const topicPill = dialog.querySelector<HTMLElement>(
      "[data-preview-topic-pill]",
    );
    expect(topicPill).not.toBeNull();
    expect(topicPill).toHaveTextContent(/^Emergency Mgmt$/);
    expect(topicPill).toHaveClass(
      "h-5",
      "min-w-0",
      "truncate",
      "rounded-full",
      "border",
      "bg-background",
      "px-2",
      "py-0",
      "text-xs",
      "font-medium",
      "leading-5",
    );
    expect(
      dialog.querySelector("[data-preview-high-impact-pill]"),
    ).not.toBeInTheDocument();
    const titleHeading = within(dialog).getByRole("heading", {
      name: title.replace(/\.$/, ""),
    });
    expect(titleHeading.nextElementSibling).toBe(topicPill?.parentElement);
    expect(topicPill?.parentElement?.nextElementSibling).toBe(agencyStrip);

    const fieldStack = document.querySelector<HTMLElement>(
      "[data-preview-field-stack]",
    );
    expect(fieldStack).not.toBeNull();

    const fieldCards = Array.from(
      fieldStack?.querySelectorAll<HTMLElement>("[data-preview-field-card]") ??
        [],
    );
    const expectedFields = [
      ["Reported task", title],
      ["Agency use", "Yes"],
      ["Product or service", product],
      ["Estimated licenses or users", "1-100"],
    ] as const;

    expect(fieldCards).toHaveLength(expectedFields.length);
    expect(fieldStack).toHaveClass("flex", "flex-col", "gap-0");
    expect(fieldStack).not.toHaveClass("flex-1");
    fieldCards.forEach((card) => {
      expect(card).toHaveClass(
        "rounded-none",
        "border-0",
        "border-t",
        "border-border/70",
        "first:rounded-t-lg",
        "first:border-t-0",
        "last:rounded-b-lg",
      );
      expect(card).not.toHaveClass("last:flex-1");
    });
    expect(
      fieldCards.map((card) =>
        within(card).getByRole("heading").textContent?.trim(),
      ),
    ).toEqual(expectedFields.map(([label]) => label));

    expectedFields.forEach(([label, value], index) => {
      const card = fieldCards[index];
      if (!card) throw new Error(`Missing preview field card ${index + 1}`);
      expect(within(card).getByRole("heading", { name: label })).toBeVisible();
      expect(within(card).getByText(value, { exact: true })).toBeVisible();
    });

    expect(
      within(fieldStack!).queryByRole("heading", { name: "Agency" }),
    ).not.toBeInTheDocument();
    expect(
      within(fieldStack!).queryByRole("heading", {
        name: "Agency abbreviation",
      }),
    ).not.toBeInTheDocument();
  });

  it("appends the bureau to the agency strip and removes every identity field from the cards", () => {
    const agencyName = "Department of the Treasury";
    render(
      <MemoryRouter
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <PreviewSheet
          item={{
            ...cotsItem,
            id: "individual:treasury:example",
            kindId: "individual",
            kindLabel: "Individual use case",
            sourceLabel: agencyName,
            sourceShortLabel: "TREAS",
            target: { profileId: "individual:treasury:example" },
          }}
          preview={{
            target: { profileId: "individual:treasury:example" },
            kindLabel: "Individual use case",
            title: "Example use case",
            sourceLabel: agencyName,
            sourceShortLabel: "TREAS",
            byline: "IRS",
            badges: [{ id: "high-impact", label: "High-impact" }],
            metadata: [
              {
                id: "individual:treasury:example:preview:agency",
                label: "Agency abbreviation",
                value: "TREAS",
              },
              {
                id: "individual:treasury:example:preview:agency-name",
                label: "Agency",
                value: agencyName,
              },
              {
                id: "individual:treasury:example:preview:id",
                label: "Reported ID",
                value: "TREAS-001",
              },
              {
                id: "individual:treasury:example:preview:name",
                label: "Use case name",
                value: "Example use case",
              },
              {
                id: "individual:treasury:example:preview:stage",
                label: "Development stage",
                value: "Deployed",
              },
              {
                id: "individual:treasury:example:preview:impact-reason",
                label: "High-impact determination justification",
                value: "A principal basis for a significant decision.",
              },
              {
                id: "individual:treasury:example:preview:topic",
                label: "Topic",
                value: "Service Delivery",
              },
              {
                id: "individual:treasury:example:preview:classification",
                label: "AI classification",
                value: "Predictive AI",
              },
              {
                id: "individual:treasury:example:preview:problem",
                label: "Problem addressed",
                value: "Manual review is slow.",
              },
              {
                id: "individual:treasury:example:preview:benefits",
                label: "Expected benefits",
                value: "Faster, more consistent review.",
              },
              {
                id: "individual:treasury:example:preview:outputs",
                label: "System outputs",
                value: "A prioritized review queue.",
              },
              {
                id: "individual:treasury:example:preview:date",
                label: "Operational or pilot date",
                value: "2025",
              },
              {
                id: "individual:treasury:example:preview:vendor",
                label: "Vendor",
                value: "Example vendor",
              },
            ],
          }}
          loading={false}
          error={null}
          onOpenChange={vi.fn()}
          onRetry={vi.fn()}
        />
      </MemoryRouter>,
    );

    const agencyStrip = document.querySelector<HTMLElement>(
      "[data-preview-agency-strip]",
    );
    expect(agencyStrip?.textContent?.trim()).toBe(
      "TREAS • Department of the Treasury • IRS",
    );

    const dialog = screen.getByRole("dialog");
    const topicPill = dialog.querySelector<HTMLElement>(
      "[data-preview-topic-pill]",
    );
    const highImpactPill = dialog.querySelector<HTMLElement>(
      "[data-preview-high-impact-pill]",
    );
    expect(topicPill).toHaveTextContent(/^Service Delivery$/);
    expect(topicPill).toHaveClass(
      "h-5",
      "min-w-0",
      "truncate",
      "rounded-full",
      "border",
      "bg-background",
      "px-2",
      "py-0",
      "text-xs",
      "font-medium",
      "leading-5",
    );
    expect(highImpactPill).toHaveTextContent(/^High-impact$/);
    expect(highImpactPill).toHaveClass(
      "h-5",
      "rounded-full",
      "border-0",
      "bg-highlight/25",
      "px-2",
      "py-0",
      "text-xs",
      "font-medium",
      "leading-5",
      "text-highlight-foreground",
    );
    const titleHeading = within(dialog).getByRole("heading", {
      name: "Example use case",
    });
    expect(titleHeading.nextElementSibling).toBe(topicPill?.parentElement);
    expect(topicPill?.parentElement?.nextElementSibling).toBe(agencyStrip);

    const fieldStack = document.querySelector<HTMLElement>(
      "[data-preview-field-stack]",
    );
    expect(fieldStack).not.toBeNull();
    expect(
      within(fieldStack!).queryByRole("heading", { name: "Agency" }),
    ).not.toBeInTheDocument();
    expect(
      within(fieldStack!).queryByRole("heading", {
        name: "Agency abbreviation",
      }),
    ).not.toBeInTheDocument();
    expect(
      within(fieldStack!).queryByRole("heading", {
        name: "Bureau or component",
      }),
    ).not.toBeInTheDocument();
    for (const movedLabel of ["Use case name", "Topic", "Impact designation"]) {
      expect(
        within(fieldStack!).queryByRole("heading", { name: movedLabel }),
      ).not.toBeInTheDocument();
    }
    const fieldCards = Array.from(
      fieldStack!.querySelectorAll<HTMLElement>("[data-preview-field-card]"),
    );
    expect(
      fieldCards.map((card) =>
        within(card).getByRole("heading").textContent?.trim(),
      ),
    ).toEqual([
      "Reported ID",
      "Problem addressed",
      "Expected benefits",
      "System outputs",
      "Development stage",
      "High-impact determination justification",
      "AI classification",
      "Operational or pilot date",
      "Vendor",
    ]);
  });

  it("omits the abbreviation and separator when no short agency label is available", () => {
    const agencyName = "Federal Deposit Insurance Corporation";
    render(
      <MemoryRouter
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <PreviewSheet
          item={{
            ...cotsItem,
            id: "individual:fdic:example",
            kindId: "individual",
            kindLabel: "Individual use case",
            sourceLabel: agencyName,
            sourceShortLabel: undefined,
            byline: undefined,
            badges: [{ id: "high-impact", label: "High-impact" }],
            target: { profileId: "individual:fdic:example" },
          }}
          preview={{
            target: { profileId: "individual:fdic:example" },
            kindLabel: "Individual use case",
            title: "Example use case",
            sourceLabel: agencyName,
            badges: [{ id: "high-impact", label: "High-impact" }],
            metadata: [
              {
                id: "individual:fdic:example:preview:agency-name",
                label: "Agency",
                value: agencyName,
              },
              {
                id: "individual:fdic:example:preview:id",
                label: "Reported ID",
                value: "FDIC-001",
              },
              {
                id: "individual:fdic:example:preview:impact",
                label: "Impact designation",
                value: "Not High-impact",
              },
            ],
          }}
          loading={false}
          error={null}
          onOpenChange={vi.fn()}
          onRetry={vi.fn()}
        />
      </MemoryRouter>,
    );

    const agencyStrip = document.querySelector<HTMLElement>(
      "[data-preview-agency-strip]",
    );
    expect(agencyStrip?.textContent?.trim()).toBe(agencyName);
    expect(agencyStrip).not.toHaveTextContent("•");
    expect(
      document.querySelector("[data-preview-high-impact-pill]"),
    ).not.toBeInTheDocument();
    expect(
      document.querySelector(
        '[data-preview-field-card][data-preview-field-label="Impact designation"]',
      ),
    ).not.toBeInTheDocument();
  });

  it("hides the agency-profile action when previewing a related use case in place", () => {
    render(
      <MemoryRouter
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <PreviewSheet
          item={cotsItem}
          preview={cotsPreview}
          loading={false}
          error={null}
          onOpenChange={vi.fn()}
          onRetry={vi.fn()}
          showProfileAction={false}
        />
      </MemoryRouter>,
    );

    const dialog = screen.getByRole("dialog");
    expect(
      within(dialog).getByRole("heading", {
        name: title.replace(/\.$/, ""),
      }),
    ).toBeVisible();
    expect(
      within(dialog).queryByRole("link", { name: "Go to agency profile" }),
    ).not.toBeInTheDocument();
    expect(
      within(dialog).queryByRole("link", { name: "Open profile" }),
    ).not.toBeInTheDocument();
  });
});
