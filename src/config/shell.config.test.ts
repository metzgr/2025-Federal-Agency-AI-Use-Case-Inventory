import { describe, expect, it } from "vitest";

import {
  profileRoute,
  shellConfig,
  targetFromProfileHash,
} from "./shell.config";

describe("shell configuration", () => {
  it("uses the documented catalog request defaults", () => {
    expect(shellConfig.catalog).toEqual({
      minimumQueryLength: 2,
      searchDebounceMs: 250,
      pageSize: 30,
      matchPageSize: 10,
      defaultSort: "explore",
      sortOptions: [
        { value: "explore", label: "Explore" },
        { value: "agency-asc", label: "Agency A–Z" },
        { value: "impact-first", label: "High-impact first" },
        { value: "stage-order", label: "Development stage" },
        { value: "title-asc", label: "Name A–Z" },
        { value: "title-desc", label: "Name Z–A" },
      ],
    });
  });

  it("uses the federal inventory brand and reports both catalog models", () => {
    expect(shellConfig.brand.name).toBe("Federal AI Use Case Inventory");
    expect(shellConfig.brand.catalogTitle).toBe("AI Use Case Catalog");
    expect(shellConfig.brand.catalogDescription).toContain("3,611 individually reported");
    expect(shellConfig.brand.catalogDescription).toContain(
      "468 affirmative consolidated COTS uses",
    );
    expect(shellConfig.actions).toEqual({});
    expect(shellConfig.navigation).toContainEqual({
      id: "api-docs",
      label: "API",
      href: "/api",
    });
    expect(shellConfig.routes.apiDocs()).toBe("/api");
  });

  it("encodes profile IDs and stable deep-link selections", () => {
    expect(
      profileRoute({
        profileId: "collection/42",
        nodeId: "part one",
        articleId: "article/7",
        tabId: "field notes",
        previewId: "record:9",
      }),
    ).toBe(
      "/profiles/collection%2F42?preview=record%3A9#node=part+one&article=article%2F7&tab=field+notes",
    );
  });

  it("parses a profile hash back into a target", () => {
    expect(
      targetFromProfileHash(
        "collection/42",
        "#node=part+one&article=article%2F7&tab=field+notes",
      ),
    ).toEqual({
      profileId: "collection/42",
      nodeId: "part one",
      articleId: "article/7",
      tabId: "field notes",
    });
  });
});
