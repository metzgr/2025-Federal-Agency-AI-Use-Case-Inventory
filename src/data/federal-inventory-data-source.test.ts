import { describe, expect, it } from "vitest";

import type {
  CatalogItem,
  ContentProfile,
  ProfilePreview,
  SourceLink,
} from "../types";
import {
  FEDERAL_INVENTORY_CSV_FILENAME,
  FederalInventoryDataError,
  exportFederalInventoryCatalogCsv,
  federalInventoryDataSource,
  fingerprint,
  loadFederalInventorySummary,
  normalizeInventorySearchText,
} from "./federal-inventory-data-source";

function signal(): AbortSignal {
  return new AbortController().signal;
}

async function findByExactTitle(title: string): Promise<CatalogItem> {
  const page = await federalInventoryDataSource.searchCatalog(
    { query: title, pageSize: 100 },
    signal(),
  );
  const item = page.items.find((candidate) => candidate.title === title);
  if (!item) throw new Error(`Expected an inventory item titled "${title}".`);
  return item;
}

async function findByExactTitleAndAgency(
  title: string,
  agency: string,
): Promise<CatalogItem> {
  const page = await federalInventoryDataSource.searchCatalog(
    { query: title, pageSize: 100 },
    signal(),
  );
  const item = page.items.find(
    (candidate) =>
      candidate.title === title && candidate.sourceLabel === agency,
  );
  if (!item) {
    throw new Error(
      `Expected an inventory item titled "${title}" from "${agency}".`,
    );
  }
  return item;
}

function articleSources(profile: ContentProfile): SourceLink[] {
  return profile.articles.flatMap((article) => article.sources ?? []);
}

async function previewFor(item: CatalogItem): Promise<ProfilePreview> {
  if (!federalInventoryDataSource.loadPreview) {
    throw new Error("Federal previews are required.");
  }
  return federalInventoryDataSource.loadPreview(item.target, signal());
}

describe("federal inventory adapter", () => {
  it("loads the complete individual and affirmative COTS inventory", async () => {
    await expect(loadFederalInventorySummary(signal())).resolves.toEqual({
      total: 4_079,
      individual: 3_611,
      cots: 468,
      agencies: 52,
    });

    const page = await federalInventoryDataSource.searchCatalog(
      { pageSize: 30, sort: "agency-asc" },
      signal(),
    );

    expect(page.total).toBe(4_079);
    expect(page.items).toHaveLength(30);
    expect(page.page).toBe(0);
    expect(page.pageSize).toBe(30);
    expect(page.hasMore).toBe(true);
    expect(page.stats.map(({ id, count }) => ({ id, count }))).toEqual([
      { id: "all", count: 4_079 },
      { id: "pilot", count: 440 },
      { id: "pre-deployment", count: 1_479 },
      { id: "deployed", count: 1_040 },
      { id: "retired", count: 314 },
    ]);
    expect(
      page.distributions?.reduce((total, group) => total + group.count, 0),
    ).toBe(4_079);
    expect(page.facets.find((facet) => facet.id === "agency")?.options).toHaveLength(
      52,
    );
    for (const facetId of ["topic", "impact", "classification"]) {
      const facet = page.facets.find((candidate) => candidate.id === facetId);
      expect(
        facet?.options.reduce((total, option) => total + option.count, 0),
      ).toBe(4_079);
    }
  });

  it("keeps stable IDs and exact pagination at the catalog boundary", async () => {
    const request = { page: 0, pageSize: 100, sort: "agency-asc" } as const;
    const first = await federalInventoryDataSource.searchCatalog(request, signal());
    const replay = await federalInventoryDataSource.searchCatalog(request, signal());
    const last = await federalInventoryDataSource.searchCatalog(
      { ...request, page: 40 },
      signal(),
    );

    expect(replay.items.map((item) => item.id)).toEqual(
      first.items.map((item) => item.id),
    );
    expect(new Set(first.items.map((item) => item.id))).toHaveLength(100);
    expect(last.items).toHaveLength(79);
    expect(last.hasMore).toBe(false);
    expect(last.total).toBe(4_079);
  });

  it("uses a stable coverage-first order for the default catalog", async () => {
    const request = { page: 0, pageSize: 30, sort: "explore" } as const;
    const first = await federalInventoryDataSource.searchCatalog(request, signal());
    const replay = await federalInventoryDataSource.searchCatalog(request, signal());
    const valuesFor = (facetId: string) =>
      new Set(
        first.items.flatMap((item) => item.filterValues?.[facetId] ?? []),
      );

    expect(first.items.map((item) => item.id)).toEqual(
      replay.items.map((item) => item.id),
    );
    expect(new Set(first.items.map((item) => item.sourceLabel)).size).toBe(30);
    expect(valuesFor("reporting-type").size).toBe(2);
    expect(valuesFor("topic").size).toBeGreaterThanOrEqual(8);
    expect(valuesFor("stage").size).toBeGreaterThanOrEqual(4);
    expect(valuesFor("classification").size).toBeGreaterThanOrEqual(5);
    expect(
      first.items.filter((item) =>
        item.filterValues?.impact?.includes("high-impact"),
      ).length,
    ).toBeGreaterThanOrEqual(3);
  });

  it("targets stable agency profiles scoped to each reported service", async () => {
    const abilityOneAgency =
      "Committee for Purchase from People Who Are Blind or Significantly Disabled";
    const abilityOneTask =
      "Generating first drafts of documents, briefing, or communication materials using AI.";
    const abilityOne = await findByExactTitleAndAgency(
      abilityOneTask,
      abilityOneAgency,
    );
    const abilityOneReplay = await findByExactTitleAndAgency(
      abilityOneTask,
      abilityOneAgency,
    );

    expect(abilityOne.sourceTarget).toEqual(abilityOneReplay.sourceTarget);
    expect(abilityOne.sourceTarget).toMatchObject({
      profileId: "agency:committee-for-purchase-from-people-who-are-blind-or-significantly-disabled",
      nodeId: expect.any(String),
      articleId: expect.any(String),
      tabId: "services",
    });
    expect(abilityOne.sourceTarget?.nodeId).not.toContain(
      "Microsoft 365 Copilot GCC",
    );

    const treasuryIndividual = await findByExactTitleAndAgency(
      "AskBEP AI ChatBot",
      "Department of the Treasury",
    );
    const treasuryCots = await findByExactTitleAndAgency(
      "Scheduling internal-to-government meetings or appointments or setting reminders using AI.",
      "Department of the Treasury",
    );
    expect(treasuryIndividual.sourceTarget?.profileId).toBe(
      "agency:department-of-the-treasury",
    );
    expect(treasuryCots.sourceTarget?.profileId).toBe(
      treasuryIndividual.sourceTarget?.profileId,
    );
    expect(treasuryCots.sourceTarget?.nodeId).not.toBe(
      treasuryIndividual.sourceTarget?.nodeId,
    );
    expect(treasuryCots.sourceTarget?.articleId).not.toBe(
      treasuryIndividual.sourceTarget?.articleId,
    );
  });

  it("loads service-scoped agency profiles with related catalog items", async () => {
    const agency =
      "Committee for Purchase from People Who Are Blind or Significantly Disabled";
    const item = await findByExactTitleAndAgency(
      "Generating first drafts of documents, briefing, or communication materials using AI.",
      agency,
    );
    const target = item.sourceTarget;
    expect(target).toBeDefined();

    const profile = await federalInventoryDataSource.loadProfile(
      target!.profileId,
      signal(),
    );
    const node = profile.outline.find(
      (candidate) => candidate.id === target!.nodeId,
    );
    const article = profile.articles.find(
      (candidate) => candidate.id === target!.articleId,
    );

    expect(profile).toMatchObject({
      id: target!.profileId,
      kindLabel: "Federal agency",
      title: agency,
      subtitle: "ABILITYONE",
      defaultTabId: "services",
      tabs: [
        {
          id: "services",
          label: "Use cases",
          kind: "articles",
        },
      ],
    });
    expect(node).toMatchObject({
      label: "Microsoft 365 Copilot GCC",
      kindLabel: "Product or service",
      articleId: target!.articleId,
    });
    expect(article).toMatchObject({
      nodeId: target!.nodeId,
      title: "Microsoft 365 Copilot GCC",
      summary: "8 related use cases",
    });
    expect(article?.relatedItems).toHaveLength(8);
    expect(
      article?.relatedItems?.every(
        (related) =>
          related.matchCount === 0 &&
          related.initialMatches.length === 0 &&
          related.sourceTarget?.profileId === target!.profileId &&
          related.sourceTarget?.nodeId === target!.nodeId &&
          related.sourceTarget?.articleId === target!.articleId,
      ),
    ).toBe(true);
    expect(article?.relatedItems?.map((related) => related.id)).toContain(
      item.id,
    );

    const preview = await previewFor(article!.relatedItems![0]);
    expect(preview.sourceLabel).toBe(agency);
  });

  it("groups missing bureau and product values under truthful service labels", async () => {
    const gsa = await federalInventoryDataSource.searchCatalog(
      {
        filters: {
          "reporting-type": "individual",
          agency: "general-services-administration",
        },
        pageSize: 100,
      },
      signal(),
    );
    expect(gsa.total).toBe(49);
    expect(
      gsa.items.every(
        (item) => item.byline === "Bureau/component not reported",
      ),
    ).toBe(true);
    expect(new Set(gsa.items.map((item) => item.sourceTarget?.nodeId))).toHaveLength(
      1,
    );
    const gsaProfile = await federalInventoryDataSource.loadProfile(
      gsa.items[0]!.sourceTarget!.profileId,
      signal(),
    );
    const missingBureauNode = gsaProfile.outline.find(
      (node) => node.label === "Bureau/component not reported",
    );
    expect(missingBureauNode).toMatchObject({
      kindLabel: "Bureau or component",
    });
    expect(
      gsaProfile.articles.find(
        (article) => article.id === missingBureauNode?.articleId,
      )?.relatedItems,
    ).toHaveLength(49);

    const inspectorGeneralCots = await federalInventoryDataSource.searchCatalog(
      {
        filters: {
          "reporting-type": "cots",
          agency:
            "department-of-veterans-affairs-office-of-the-inspector-general",
        },
        pageSize: 100,
      },
      signal(),
    );
    const missingProducts = inspectorGeneralCots.items.filter(
      (item) => item.byline === "Product/service not reported",
    );
    expect(missingProducts).toHaveLength(2);
    expect(
      new Set(missingProducts.map((item) => item.sourceTarget?.nodeId)),
    ).toHaveLength(1);
    const missingProductProfile = await federalInventoryDataSource.loadProfile(
      missingProducts[0]!.sourceTarget!.profileId,
      signal(),
    );
    const missingProductArticle = missingProductProfile.articles.find(
      (article) => article.id === missingProducts[0]!.sourceTarget!.articleId,
    );
    expect(missingProductArticle).toMatchObject({
      title: "Product/service not reported",
    });
    expect(missingProductArticle?.relatedItems).toHaveLength(2);
  });

  it("searches agency profiles and targets the matching service", async () => {
    const agency =
      "Committee for Purchase from People Who Are Blind or Significantly Disabled";
    const item = await findByExactTitleAndAgency(
      "Generating first drafts of documents, briefing, or communication materials using AI.",
      agency,
    );
    if (!federalInventoryDataSource.searchProfile) {
      throw new Error("Federal profile search is required.");
    }
    if (!federalInventoryDataSource.searchProfileCatalog) {
      throw new Error("Federal scoped catalog search is required.");
    }

    const result = await federalInventoryDataSource.searchProfile(
      {
        profileId: item.sourceTarget!.profileId,
        query: "Generating first drafts documents",
      },
      signal(),
    );
    expect(result.total).toBe(1);
    expect(result.results[0]).toMatchObject({
      profileId: item.sourceTarget!.profileId,
      title: "Microsoft 365 Copilot GCC",
      matchedField: "Related use case",
      target: item.sourceTarget,
    });

    const agencyResult = await federalInventoryDataSource.searchProfile(
      {
        profileId: item.sourceTarget!.profileId,
        query: "ABILITYONE",
      },
      signal(),
    );
    expect(agencyResult.total).toBe(1);
    expect(agencyResult.results[0]).toMatchObject({
      title: agency,
      matchedField: "Agency",
    });

    const catalogResult = await federalInventoryDataSource.searchProfileCatalog(
      {
        profileId: item.sourceTarget!.profileId,
        articleId: item.sourceTarget!.articleId,
        query: "Generating first drafts documents",
        sort: "title-asc",
      },
      signal(),
    );
    expect(catalogResult.total).toBe(1);
    expect(catalogResult.items[0]).toMatchObject({
      id: item.id,
      sourceTarget: item.sourceTarget,
      matchCount: 1,
    });
    expect(catalogResult.items[0]?.initialMatches[0]?.excerpt).toContain(
      "Generating first drafts",
    );
  });

  it("filters COTS Y rows, high-impact records, and agency selections exactly", async () => {
    const cots = await federalInventoryDataSource.searchCatalog(
      { filters: { "reporting-type": "cots" }, pageSize: 100 },
      signal(),
    );
    const highImpact = await federalInventoryDataSource.searchCatalog(
      { filters: { impact: "high-impact" }, pageSize: 100 },
      signal(),
    );

    expect(cots.total).toBe(468);
    expect(cots.items.every((item) => item.kindId === "cots")).toBe(true);
    expect(highImpact.total).toBe(445);
    expect(highImpact.items.every((item) => item.kindId === "individual")).toBe(
      true,
    );
    expect(
      highImpact.items.every((item) =>
        item.badges?.some((badge) => badge.label === "High-impact"),
      ),
    ).toBe(true);
    expect(
      highImpact.stats.map(({ id, count }) => ({ id, count })),
    ).toEqual([
      { id: "all", count: 445 },
      { id: "pilot", count: 23 },
      { id: "pre-deployment", count: 140 },
      { id: "deployed", count: 227 },
      { id: "retired", count: 55 },
    ]);

    const agencyFacet = cots.facets.find((facet) => facet.id === "agency");
    const committee = agencyFacet?.options.find((option) =>
      option.label.startsWith("Committee for Purchase"),
    );
    const courtServices = agencyFacet?.options.find(
      (option) =>
        option.label === "Court Services and Offender Supervision Agency",
    );
    expect(committee?.count).toBe(8);
    expect(courtServices?.count).toBe(16);

    const combined = await federalInventoryDataSource.searchCatalog(
      {
        filters: {
          "reporting-type": "cots",
          agency: [committee!.id, courtServices!.id],
        },
        pageSize: 100,
      },
      signal(),
    );
    expect(combined.total).toBe(24);
  });

  it("builds filter-responsive CFO Act and non-CFO Act agency distributions", async () => {
    const all = await federalInventoryDataSource.searchCatalog({}, signal());
    const distributions = all.distributions ?? [];
    const categoryTotal = (categoryId: string) =>
      distributions
        .filter((group) => group.categoryId === categoryId)
        .reduce((total, group) => total + group.count, 0);
    const breakdownTotal = (categoryId: string, breakdownId: string) =>
      distributions
        .filter((group) => group.categoryId === categoryId)
        .reduce(
          (total, group) =>
            total +
            (group.breakdown?.find((part) => part.id === breakdownId)?.count ?? 0),
          0,
        );

    expect(distributions).toHaveLength(52);
    expect(distributions.every((group) => Boolean(group.shortLabel))).toBe(true);
    expect(
      distributions.every(
        (group) =>
          group.breakdown?.reduce((total, part) => total + part.count, 0) ===
          group.count,
      ),
    ).toBe(true);
    expect(categoryTotal("cfo-act")).toBe(3_498);
    expect(categoryTotal("non-cfo-act")).toBe(581);
    expect(breakdownTotal("cfo-act", "individual")).toBe(3_296);
    expect(breakdownTotal("cfo-act", "cots")).toBe(202);
    expect(breakdownTotal("non-cfo-act", "individual")).toBe(315);
    expect(breakdownTotal("non-cfo-act", "cots")).toBe(266);
    expect(
      distributions.find(
        (group) => group.label === "Department of the Treasury",
      ),
    ).toMatchObject({
      categoryId: "cfo-act",
      shortLabel: "TREAS",
      count: 145,
    });
    expect(
      distributions.find(
        (group) =>
          group.label ===
          "Department of Veterans Affairs Office of the Inspector General",
      ),
    ).toMatchObject({
      categoryId: "non-cfo-act",
      shortLabel: "VA OIG",
      count: 7,
    });

    const treasuryId = distributions.find(
      (group) => group.label === "Department of the Treasury",
    )!.id;
    const selected = await federalInventoryDataSource.searchCatalog(
      { filters: { agency: treasuryId } },
      signal(),
    );
    expect(selected.total).toBe(145);
    expect(
      selected.distributions?.reduce((total, group) => total + group.count, 0),
    ).toBe(145);
    expect(selected.distributions).toHaveLength(1);
    expect(selected.distributions?.[0]).toMatchObject({
      id: treasuryId,
      shortLabel: "TREAS",
      count: 145,
    });

    const selectedCots = await federalInventoryDataSource.searchCatalog(
      { filters: { "reporting-type": "cots", agency: treasuryId } },
      signal(),
    );
    expect(selectedCots.total).toBe(16);
    expect(
      selectedCots.distributions?.reduce(
        (total, group) => total + group.count,
        0,
      ),
    ).toBe(16);
    expect(selectedCots.distributions).toHaveLength(1);
  });

  it("exports the complete filtered catalog as escaped CSV", async () => {
    const csv = await exportFederalInventoryCatalogCsv({
      query: "Stress Testing Scenarios with Deep Learning",
    });
    const lines = csv.split("\r\n");

    expect(FEDERAL_INVENTORY_CSV_FILENAME).toBe(
      "2025-federal-ai-use-case-inventory.csv",
    );
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain('"Agency category"');
    expect(lines[1]).toContain('"Stress Testing Scenarios with Deep Learning"');
    expect(lines[1]).toContain('"Non-CFO Act"');
  });

  it("normalizes AND searches and returns section-aware matches", async () => {
    const title = "Stress Testing Scenarios with Deep Learning";
    const page = await federalInventoryDataSource.searchCatalog(
      { query: "  STRESS-testing,   deep learning  ", pageSize: 100 },
      signal(),
    );

    expect(page.total).toBe(1);
    expect(page.items[0]?.title).toBe(title);
    expect(page.items[0]?.matchCount).toBeGreaterThan(0);
    expect(page.items[0]?.initialMatches[0]?.target).toMatchObject({
      profileId: page.items[0]?.id,
      articleId: expect.any(String),
      nodeId: expect.any(String),
    });
    expect(normalizeInventorySearchText("  STRESS-testing,  ")).toBe(
      "stress testing",
    );
    expect(fingerprint("stable source row")).toBe(
      fingerprint("stable source row"),
    );
  });

  it("maps sparse individual and consolidated COTS profiles without placeholders", async () => {
    const sparseItem = await findByExactTitle("Anomaly Detection for Data Quality");
    const sparse = await federalInventoryDataSource.loadProfile(
      sparseItem.id,
      signal(),
    );
    expect(sparse.kindLabel).toBe("Individual use case");
    expect(sparse.outline.length).toBeGreaterThan(1);
    expect(sparse.articles[0]?.title).toBe("Overview");
    expect(JSON.stringify(sparse)).not.toContain("No information provided");

    const cotsPage = await federalInventoryDataSource.searchCatalog(
      {
        query: "Microsoft 365 Copilot GCC",
        filters: { "reporting-type": "cots" },
        pageSize: 1,
      },
      signal(),
    );
    const cotsItem = cotsPage.items[0];
    expect(cotsItem).toBeDefined();
    const cots = await federalInventoryDataSource.loadProfile(
      cotsItem!.id,
      signal(),
    );
    expect(cots.kindLabel).toBe("Consolidated COTS use");
    expect(cots.sourceLabel).toBeTruthy();
    expect(cots.articles).toHaveLength(1);
    expect(JSON.stringify(cots.articles[0])).toContain(cots.title);
    expect(JSON.stringify(cots.articles[0])).toContain(cots.sourceLabel);
    expect(cots.metadata).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ label: "Agency use", value: "Yes" }),
      ]),
    );
  });

  it("keeps COTS agency identity in the banner and orders the remaining source fields", async () => {
    const task =
      "Generating first drafts of documents, briefing, or communication materials using AI.";
    const item = await findByExactTitle(task);
    const preview = await previewFor(item);

    expect(item).toMatchObject({
      sourceLabel:
        "Committee for Purchase from People Who Are Blind or Significantly Disabled",
      sourceShortLabel: "ABILITYONE",
    });
    expect(preview).toMatchObject({
      sourceLabel:
        "Committee for Purchase from People Who Are Blind or Significantly Disabled",
      sourceShortLabel: "ABILITYONE",
    });
    expect(
      preview.metadata?.map(({ label, value }) => ({ label, value })),
    ).toEqual([
      { label: "Reported task", value: task },
      { label: "Agency use", value: "Yes" },
      { label: "Product or service", value: "Microsoft 365 Copilot GCC" },
      { label: "Estimated licenses or users", value: "1-100" },
    ]);
  });

  it("maps every reported Babel preview field in source-column order", async () => {
    const item = await findByExactTitle("Babel");
    const preview = await previewFor(item);
    const metadata = preview.metadata ?? [];

    expect(preview).toMatchObject({
      sourceLabel: "Department of Homeland Security",
      sourceShortLabel: "DHS",
    });
    expect(metadata.map((field) => field.label)).toEqual([
      "Reported ID",
      "Use case name",
      "Bureau or component",
      "Public contact",
      "Development stage",
      "Impact designation",
      "Topic",
      "AI classification",
      "Problem addressed",
      "Expected benefits",
      "System outputs",
      "Operational or pilot date",
      "Development approach",
      "Vendor",
      "Authority to operate",
      "ATO system",
      "Data description",
      "Contains PII",
      "Privacy Impact Assessment",
      "Custom code",
      "Pre-deployment testing",
      "AI impact assessment",
      "Potential impacts",
      "Independent review",
      "Ongoing monitoring",
      "Operator training",
      "Fail-safe",
      "Appeal process",
      "Public consultation",
    ]);
    expect(metadata).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ label: "Use case name", value: "Babel" }),
        expect.objectContaining({
          label: "Problem addressed",
          value: expect.stringContaining("text detection and translation"),
        }),
        expect.objectContaining({
          label: "Operational or pilot date",
          value: "2023-08-29",
        }),
        expect.objectContaining({
          label: "Data description",
          value: expect.stringContaining("proprietary data"),
        }),
        expect.objectContaining({
          label: "Pre-deployment testing",
          value: "Yes",
        }),
        expect.objectContaining({
          label: "Public consultation",
          value: "Other",
        }),
      ]),
    );

    const privacyAssessment = metadata.find(
      (field) => field.label === "Privacy Impact Assessment",
    );
    const expectedPrivacyUrl =
      "https://www.dhs.gov/publication/dhscbppia-058-publicly-available-social-media-monitoring-and-situational-awareness";
    expect(privacyAssessment).toMatchObject({
      value: expectedPrivacyUrl,
      href: expectedPrivacyUrl,
    });
  });

  it("maps configured agency abbreviations into preview banner identity", async () => {
    const item = await findByExactTitle("AskBEP AI ChatBot");
    const preview = await previewFor(item);

    expect(item).toMatchObject({
      sourceLabel: "Department of the Treasury",
      sourceShortLabel: "TREAS",
    });
    expect(preview).toMatchObject({
      sourceLabel: "Department of the Treasury",
      sourceShortLabel: "TREAS",
    });
    expect(preview.metadata).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ label: "Agency" }),
        expect.objectContaining({ label: "Agency abbreviation" }),
      ]),
    );
  });

  it("maps reported lists and only emits valid HTTP(S) source links", async () => {
    const passengerItem = await findByExactTitle(
      "Passenger Security Assessment Model",
    );
    const passenger = await federalInventoryDataSource.loadProfile(
      passengerItem.id,
      signal(),
    );
    const listItems = passenger.articles
      .flatMap((article) => article.blocks)
      .filter((block) => block.type === "list")
      .flatMap((block) => block.items.map((item) => item.text));
    expect(listItems).toEqual(expect.arrayContaining(["b) Sex", "c) Age"]));
    expect(articleSources(passenger)).toEqual([]);
    const passengerPreview = await previewFor(passengerItem);
    expect(
      passengerPreview.metadata?.find(
        (field) => field.label === "Demographic features",
      ),
    ).toMatchObject({ value: "b) Sex; c) Age" });
    const reportedPrivacyUrl = passengerPreview.metadata?.find(
      (field) => field.label === "Privacy Impact Assessment",
    );
    expect(reportedPrivacyUrl?.value).toBe(
      "https://www.dhs.gov/publication/automated-targeting-system-ats-update https://www.govinfo.gov/content/pkg/FR-2012-05-22/html/2012-12396.htm",
    );
    expect(reportedPrivacyUrl).not.toHaveProperty("href");

    const babelItem = await findByExactTitle("Babel");
    const babel = await federalInventoryDataSource.loadProfile(
      babelItem.id,
      signal(),
    );
    expect(babel.redirectTarget).toEqual({
      ...babelItem.sourceTarget,
      previewId: babelItem.id,
    });
    const sources = articleSources(babel);
    expect(sources.length).toBeGreaterThan(0);
    expect(sources.every((source) => /^https?:\/\//.test(source.href))).toBe(true);
    expect(new Set(sources.map((source) => source.id)).size).toBe(sources.length);
    expect(
      babel.articles
        .flatMap((article) => article.blocks)
        .filter((block) => block.type === "list")
        .flatMap((block) => block.items.map((item) => item.text)),
    ).toContain("Other");
  });

  it("supports previews, profile search, empty results, aborts, and typed misses", async () => {
    const item = await findByExactTitle("Babel");
    if (!federalInventoryDataSource.loadPreview) {
      throw new Error("Federal previews are required.");
    }
    if (!federalInventoryDataSource.searchProfile) {
      throw new Error("Federal profile search is required.");
    }

    const preview = await federalInventoryDataSource.loadPreview(
      item.target,
      signal(),
    );
    const profileResults = await federalInventoryDataSource.searchProfile(
      { profileId: item.id, query: "proprietary data" },
      signal(),
    );
    const empty = await federalInventoryDataSource.searchCatalog(
      { query: "definitely-not-an-inventory-record-zzzz" },
      signal(),
    );

    expect(preview.title).toBe("Babel");
    expect(preview.sourceLabel).toBe("Department of Homeland Security");
    expect(profileResults.total).toBeGreaterThan(0);
    expect(profileResults.results[0]?.target.articleId).toBeTruthy();
    expect(empty.total).toBe(0);
    expect(empty.items).toEqual([]);

    const withheld = await federalInventoryDataSource.searchCatalog(
      { query: "Prohibited by Law", pageSize: 100 },
      signal(),
    );
    expect(withheld.total).toBe(4);

    const combined = await federalInventoryDataSource.searchCatalog(
      { query: "limitations traffickers", pageSize: 100 },
      signal(),
    );
    expect(combined.total).toBeGreaterThan(0);
    expect(combined.items[0]?.initialMatches[0]?.excerpt.toLocaleLowerCase()).toEqual(
      expect.stringContaining("limitations"),
    );
    expect(combined.items[0]?.initialMatches[0]?.excerpt.toLocaleLowerCase()).toEqual(
      expect.stringContaining("traffickers"),
    );

    const controller = new AbortController();
    controller.abort();
    await expect(
      federalInventoryDataSource.searchCatalog({}, controller.signal),
    ).rejects.toMatchObject({ name: "AbortError" });
    await expect(
      federalInventoryDataSource.loadProfile("missing-profile", signal()),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      federalInventoryDataSource.loadProfile("", signal()),
    ).rejects.toMatchObject({ code: "INVALID_REQUEST" });
    await expect(
      federalInventoryDataSource.searchCatalog({ page: -1 }, signal()),
    ).rejects.toMatchObject({ code: "INVALID_REQUEST" });
    expect(
      new FederalInventoryDataError("INVALID_REQUEST", "Bad request"),
    ).toMatchObject({
      name: "FederalInventoryDataError",
      code: "INVALID_REQUEST",
      message: "Bad request",
    });
  });

  it("uses reported identity instead of an invented title when a name is blank", async () => {
    const page = await federalInventoryDataSource.searchCatalog(
      { query: "DOI-0015", pageSize: 100 },
      signal(),
    );
    const item = page.items.find((candidate) => candidate.title === "DOI-0015");
    expect(item).toBeDefined();
    expect(item?.title).not.toContain("Untitled");
  });
});
