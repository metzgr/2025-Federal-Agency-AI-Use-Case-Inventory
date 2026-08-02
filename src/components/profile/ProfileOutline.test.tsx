import "@testing-library/jest-dom/vitest";

import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import type { ProfileNode } from "@/types";

import { ProfileOutline } from "./ProfileOutline";

describe("ProfileOutline", () => {
  it("groups agency scopes into label-only strategy-tree sections", () => {
    const nodes: ProfileNode[] = [
      {
        id: "bureau-one",
        label: "Office of Testing",
        kindLabel: "Bureau or component",
        articleId: "bureau-one-article",
      },
      {
        id: "bureau-two",
        label: "Office of Review",
        kindLabel: "Bureau or component",
        articleId: "bureau-two-article",
      },
      {
        id: "product-one",
        label: "Example AI service",
        kindLabel: "Product or service",
        articleId: "product-one-article",
      },
    ];

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <ProfileOutline
          nodes={nodes}
          profileId="agency:test"
          selectedNodeId="bureau-one"
          tabId="services"
          ariaLabel="Agency catalog filters"
          grouped
        />
      </MemoryRouter>,
    );

    const navigation = screen.getByRole("navigation", {
      name: "Agency catalog filters",
    });
    const bureauSection = within(navigation).getByRole("heading", {
      name: "Bureau or component",
    }).closest("section");
    const productSection = within(navigation).getByRole("heading", {
      name: "Product or service",
    }).closest("section");

    expect(bureauSection).toBeInTheDocument();
    expect(productSection).toBeInTheDocument();
    expect(bureauSection?.querySelector(".lucide-landmark")).toBeInTheDocument();
    expect(productSection?.querySelector(".lucide-wrench")).toBeInTheDocument();
    expect(
      productSection?.querySelector("[data-outline-spine]"),
    ).toHaveClass("ml-[13.5px]");
    expect(
      productSection?.querySelector("[data-outline-branch]"),
    ).toHaveClass("-left-[18.5px]", "w-[20px]");
    expect(
      productSection?.querySelector("[data-outline-item]"),
    ).toHaveClass("px-2");
    expect(within(bureauSection as HTMLElement).getAllByRole("link")).toHaveLength(2);
    expect(within(productSection as HTMLElement).getAllByRole("link")).toHaveLength(1);
    const selectedLink = within(bureauSection as HTMLElement).getByRole("link", {
      name: "Office of Testing",
    });
    expect(selectedLink).toHaveAttribute("aria-current", "page");
    expect(selectedLink.parentElement).not.toHaveClass("hover:bg-muted/60");
    expect(selectedLink.querySelector("span")).toHaveClass(
      "underline",
      "decoration-solid",
      "group-hover:decoration-solid",
    );
    const unselectedLink = within(bureauSection as HTMLElement).getByRole(
      "link",
      { name: "Office of Review" },
    );
    expect(unselectedLink.querySelector("span")).toHaveClass(
      "group-hover:underline",
      "group-hover:decoration-dotted",
    );
  });
});
