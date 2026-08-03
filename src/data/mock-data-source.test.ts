import { describe, expect, it } from "vitest";

import {
  resolveShellCapabilities,
  shellConfig,
} from "../config";
import type { CatalogMatch, UiShellDataSource } from "../types";
import { richProfileFixture, sparseProfileFixture } from "./fixtures";
import {
  UiShellDataError,
  createMockDataSource,
  dedupeCatalogMatches,
  normalizeSourceId,
} from "./mock-data-source";

function signal(): AbortSignal {
  return new AbortController().signal;
}

describe("source ID normalization", () => {
  it("normalizes string and numeric source identifiers to non-empty strings", () => {
    expect(normalizeSourceId(42)).toBe("42");
    expect(normalizeSourceId("  entry-42  ")).toBe("entry-42");
  });

  it("rejects unusable source identifiers", () => {
    expect(() => normalizeSourceId("  ")).toThrow(UiShellDataError);
    expect(() => normalizeSourceId(Number.NaN)).toThrow("must be finite");
  });
});

describe("mock catalog adapter", () => {
  const dataSource = createMockDataSource();

  it("browses in a stable order and paginates with zero-based pages", async () => {
    const first = await dataSource.searchCatalog(
      { page: 0, pageSize: 2 },
      signal(),
    );
    const second = await dataSource.searchCatalog(
      { page: 1, pageSize: 2 },
      signal(),
    );

    expect(first.total).toBe(6);
    expect(first.items.map((item) => item.id)).toEqual([
      "night-market-field-guide",
      "city-trees-atlas",
    ]);
    expect(first.hasMore).toBe(true);
    expect(second.items.map((item) => item.id)).toEqual([
      "listening-rooms",
      "bread-notebook",
    ]);
    expect(second.page).toBe(1);
    expect(second.pageSize).toBe(2);
  });

  it("sorts without mutating the fixture's browse order", async () => {
    const descending = await dataSource.searchCatalog(
      { sort: "title-desc", pageSize: 100 },
      signal(),
    );
    const browseAgain = await dataSource.searchCatalog(
      { pageSize: 2 },
      signal(),
    );

    expect(descending.items[0]?.title).toBe("The Patient Repair");
    expect(browseAgain.items[0]?.id).toBe("night-market-field-guide");
  });

  it("applies OR within a facet and AND across facets", async () => {
    const craft = await dataSource.searchCatalog(
      { filters: { topic: ["craft", "nature"] }, pageSize: 100 },
      signal(),
    );
    const craftFromLanternHouse = await dataSource.searchCatalog(
      {
        filters: {
          topic: ["craft", "nature"],
          publisher: "lantern-house",
        },
        pageSize: 100,
      },
      signal(),
    );

    expect(craft.items.map((item) => item.id)).toEqual([
      "city-trees-atlas",
      "bread-notebook",
      "repair-manual",
    ]);
    expect(craftFromLanternHouse.items.map((item) => item.id)).toEqual([
      "bread-notebook",
    ]);
  });

  it("returns data-driven facets, kind stats, and publisher distributions", async () => {
    const page = await dataSource.searchCatalog(
      { filters: { topic: "craft" }, pageSize: 100 },
      signal(),
    );

    expect(page.total).toBe(2);
    expect(page.facets.map((facet) => facet.id)).toEqual([
      "kind",
      "topic",
      "publisher",
    ]);
    expect(page.stats.find((stat) => stat.id === "all")?.count).toBe(2);
    expect(
      page.stats
        .filter((stat) => stat.count > 0 && stat.selection)
        .map((stat) => stat.id),
    ).toEqual(["handbook", "notebook"]);
    expect(page.distributions?.map(({ id, count }) => ({ id, count }))).toEqual([
      { id: "common-frequency", count: 1 },
      { id: "lantern-house", count: 1 },
    ]);
  });

  it("searches catalog metadata and evidence using normalized terms", async () => {
    const page = await dataSource.searchCatalog(
      { query: "  PAPER,   lanterns  ", pageSize: 100 },
      signal(),
    );

    expect(page.query).toBe("PAPER, lanterns");
    expect(page.items).toHaveLength(1);
    expect(page.items[0]?.id).toBe("night-market-field-guide");
    expect(page.items[0]?.matchCount).toBe(1);
    expect(page.items[0]?.initialMatches).toHaveLength(1);
    expect(page.items[0]?.nextMatchPage).toBe(1);
    expect(page.items[0]?.initialMatches[0]?.id).toBe("night-market-lanterns");
  });

  it("paginates lazy evidence after semantic deduplication", async () => {
    if (!dataSource.loadCatalogMatches) throw new Error("Mock matches are required");

    const first = await dataSource.loadCatalogMatches(
      {
        itemId: "night-market-field-guide",
        query: "article",
        page: 0,
        pageSize: 1,
      },
      signal(),
    );
    const second = await dataSource.loadCatalogMatches(
      {
        itemId: "night-market-field-guide",
        query: "article",
        page: 1,
        pageSize: 1,
      },
      signal(),
    );

    expect(first.total).toBe(2);
    expect(first.matches).toHaveLength(1);
    expect(first.hasMore).toBe(true);
    expect(second.matches).toHaveLength(1);
    expect(second.matches[0]?.id).not.toBe(first.matches[0]?.id);
    expect(second.hasMore).toBe(false);
  });

  it("deduplicates repeated IDs and repeated evidence while preserving order", () => {
    const base: CatalogMatch = {
      id: "first",
      itemId: "entry",
      excerpt: "The same evidence.",
      target: { profileId: "profile", articleId: "article" },
    };

    expect(
      dedupeCatalogMatches([
        base,
        { ...base },
        { ...base, id: "import-copy", excerpt: "The same evidence!" },
        { ...base, id: "different", excerpt: "Different evidence." },
      ]).map((match) => match.id),
    ).toEqual(["first", "different"]);
  });

  it("rejects an already cancelled request with AbortError", async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(
      dataSource.searchCatalog({}, controller.signal),
    ).rejects.toMatchObject({ name: "AbortError" });
  });

  it("cancels a request while mock latency is pending", async () => {
    const delayed = createMockDataSource({ latencyMs: 1_000 });
    const controller = new AbortController();
    const pending = delayed.searchCatalog({}, controller.signal);
    controller.abort();

    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  });

  it("fails closed for unknown item IDs", async () => {
    if (!dataSource.loadCatalogMatches) throw new Error("Mock matches are required");

    await expect(
      dataSource.loadCatalogMatches(
        { itemId: "missing", query: "anything" },
        signal(),
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("mock profile adapter", () => {
  const dataSource = createMockDataSource();

  it("loads both rich and deliberately sparse profiles", async () => {
    const rich = await dataSource.loadProfile(
      richProfileFixture.id,
      signal(),
    );
    const sparse = await dataSource.loadProfile(
      sparseProfileFixture.id,
      signal(),
    );

    expect(rich.articles.length).toBeGreaterThan(3);
    expect(rich.tabs.some((tab) => tab.kind === "blocks")).toBe(true);
    expect(sparse.stats).toBeUndefined();
    expect(sparse.metadata).toBeUndefined();
    expect(sparse.sources).toBeUndefined();
    expect(sparse.articles).toHaveLength(1);
    expect(sparse.tabs).toHaveLength(0);
  });

  it("loads a node-aware preview", async () => {
    if (!dataSource.loadPreview) throw new Error("Mock previews are required");
    const preview = await dataSource.loadPreview(
      {
        profileId: richProfileFixture.id,
        nodeId: "lantern-lines",
      },
      signal(),
    );

    expect(preview.title).toBe("Follow the lantern line");
    expect(preview.target.nodeId).toBe("lantern-lines");
    expect(preview.description).toContain("Paper lanterns");
  });

  it("searches article blocks and returns deep-link targets", async () => {
    if (!dataSource.searchProfile) throw new Error("Mock profile search is required");
    const page = await dataSource.searchProfile(
      {
        profileId: richProfileFixture.id,
        query: "shared condiments",
      },
      signal(),
    );

    expect(page.results).toHaveLength(1);
    expect(page.results[0]).toMatchObject({
      articleId: "reading-stalls-article",
      nodeId: "reading-stalls",
      target: {
        profileId: richProfileFixture.id,
        nodeId: "reading-stalls",
        articleId: "reading-stalls-article",
      },
    });
  });

  it("searches block-only tabs", async () => {
    if (!dataSource.searchProfile) throw new Error("Mock profile search is required");
    const page = await dataSource.searchProfile(
      {
        profileId: richProfileFixture.id,
        query: "best starting point",
      },
      signal(),
    );

    expect(page.results).toHaveLength(1);
    expect(page.results[0]?.matchedField).toBe("Tab");
    expect(page.results[0]?.target).toEqual({
      profileId: richProfileFixture.id,
      tabId: "quick-facts",
    });
  });

  it("paginates profile search results and returns no matches for an empty query", async () => {
    if (!dataSource.searchProfile) throw new Error("Mock profile search is required");
    const empty = await dataSource.searchProfile(
      { profileId: richProfileFixture.id, query: "  " },
      signal(),
    );
    const first = await dataSource.searchProfile(
      {
        profileId: richProfileFixture.id,
        query: "market",
        page: 0,
        pageSize: 1,
      },
      signal(),
    );

    expect(empty.total).toBe(0);
    expect(first.results).toHaveLength(1);
    expect(first.total).toBeGreaterThan(1);
    expect(first.hasMore).toBe(true);
  });

  it("fails closed instead of fabricating an unknown profile", async () => {
    await expect(
      dataSource.loadProfile("not-a-profile", signal()),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("optional capabilities", () => {
  it("requires both configuration and an optional adapter method", () => {
    const requiredOnly: UiShellDataSource = {
      searchCatalog: createMockDataSource().searchCatalog,
      loadProfile: createMockDataSource().loadProfile,
    };

    expect(resolveShellCapabilities(requiredOnly)).toEqual({
      catalogMatches: false,
      catalogPreview: false,
      catalogDistributions: true,
      profileSearch: false,
      profileCatalogSearch: false,
      catalogExport: false,
      profileShare: false,
    });
  });

  it("shows actions only when their callback is configured", () => {
    const capabilities = resolveShellCapabilities(createMockDataSource(), {
      ...shellConfig,
      actions: {
        onCatalogExport: () => undefined,
        onProfileShare: () => undefined,
      },
    });

    expect(capabilities.catalogExport).toBe(true);
    expect(capabilities.profileShare).toBe(true);
  });
});
