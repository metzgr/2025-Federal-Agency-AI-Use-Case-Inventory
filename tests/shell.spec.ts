import { expect, test, type Page } from "@playwright/test";

const runtimeErrors = new WeakMap<Page, string[]>();

const catalogCards = (page: Page) => page.locator("[data-catalog-item]");
const catalogStatus = (page: Page) => page.locator("[data-catalog-status]");
const usesDesktopProfileLayout = (page: Page) =>
  (page.viewportSize()?.width ?? 0) >= 1280;

async function expectCatalogReady(
  page: Page,
  resultText: string,
  cardCount: number,
) {
  await expect(catalogStatus(page)).toHaveText(resultText);
  const layout = page.locator("[data-catalog-layout]");
  await expect(layout).toBeVisible();
  await expect(layout.locator("xpath=..")).toHaveAttribute(
    "aria-busy",
    "false",
  );
  await expect(catalogCards(page)).toHaveCount(cardCount);
}

async function selectFacetOption(
  page: Page,
  triggerName: string | RegExp,
  facetLabel: string,
  optionSearch: string,
  optionName: RegExp,
) {
  await page.getByRole("button", { name: triggerName }).click();
  const facet = page.getByRole("dialog", {
    name: `${facetLabel} filter options`,
  });
  await expect(facet).toBeVisible();
  await facet.getByRole("combobox").fill(optionSearch);

  const option = facet.getByRole("option", { name: optionName });
  await expect(option).toBeVisible();
  await option.click();
  if (await facet.isVisible()) await page.keyboard.press("Escape");
  await expect(facet).toBeHidden();
}

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  runtimeErrors.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
});

test.afterEach(async ({ page }) => {
  expect(runtimeErrors.get(page) || []).toEqual([]);
});

test("serves agent-ready API documentation without loading catalog data", async ({
  page,
  request,
}) => {
  const inventoryRequests: string[] = [];
  page.on("request", (networkRequest) => {
    if (/2025_(?:individually_reported|consolidated_COTS).*\.csv/.test(networkRequest.url())) {
      inventoryRequests.push(networkRequest.url());
    }
  });

  await page.goto("/api");

  await expect(page).toHaveTitle(
    "API Docs • Federal AI Use Case Inventory",
  );
  await expect(page.getByLabel("Prototype notice")).toContainText(
    "A prototype from the U.S. Strategy Data Project",
  );
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Federal AI Use Case Data API",
    }),
  ).toBeVisible();
  await expect(page.getByText("/api/v1/use-cases", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "OpenAPI", exact: true }),
  ).toHaveAttribute("href", "/api/openapi.json");
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(1);
  expect(inventoryRequests).toEqual([]);

  const health = await request.get("/api/health");
  expect(health.ok()).toBe(true);
  await expect(health.json()).resolves.toMatchObject({
    status: "ok",
    record_count: 4_079,
  });

  const unknown = await request.get("/api/v1/not-real");
  expect(unknown.status()).toBe(404);
  expect(unknown.headers()["content-type"]).toContain("application/json");

  await page.getByRole("link", { name: "Catalog", exact: true }).click();
  await expectCatalogReady(page, "4,079 results", 30);
  expect(inventoryRequests.length).toBeGreaterThan(0);
});

test("keeps catalog criteria and the open use case in a shareable URL", async ({
  page,
}) => {
  const title = "Cover Crop Mapping";
  await page.goto("/catalog");
  await expectCatalogReady(page, "4,079 results", 30);

  await page
    .getByRole("searchbox", { name: "Search federal AI use cases" })
    .fill(title);
  const catalogClearIcon = page
    .getByRole("button", { name: "Clear search" })
    .locator("svg");
  await expect(catalogClearIcon).toHaveCSS("width", "12px");
  await expect(catalogClearIcon).toHaveCSS("height", "12px");
  const result = catalogCards(page).filter({
    has: page.getByRole("heading", { name: title, exact: true }),
  });
  await expect(result).toHaveCount(1);
  await expect.poll(() => new URL(page.url()).searchParams.get("q")).toBe(title);

  await page
    .getByRole("button", { name: /^Pre-deployment, / })
    .click();
  await page.getByRole("switch", { name: "High-impact only" }).click();
  await expect(result).toHaveCount(1);

  const itemId = await result.getAttribute("data-catalog-item");
  if (!itemId) throw new Error("Shareable catalog result ID was unavailable");
  await result
    .getByRole("button", { name: `Preview Individual use case: ${title}` })
    .click();
  const preview = page.getByRole("dialog", { name: title });
  await expect(preview).toBeVisible();

  const sharedUrl = new URL(page.url());
  expect(sharedUrl.searchParams.get("q")).toBe(title);
  expect(sharedUrl.searchParams.get("stage")).toBe("pre-deployment");
  expect(sharedUrl.searchParams.get("impact")).toBe("high-impact");
  expect(sharedUrl.searchParams.get("preview")).toBe(itemId);

  await page.goBack();
  await expect(preview).toBeHidden();
  expect(new URL(page.url()).searchParams.get("preview")).toBeNull();
  expect(new URL(page.url()).searchParams.get("q")).toBe(title);
  expect(new URL(page.url()).searchParams.get("stage")).toBe("pre-deployment");

  await page.goForward();
  await expect(preview).toBeVisible();
  expect(new URL(page.url()).searchParams.get("preview")).toBe(itemId);

  await page.reload();
  await expect(preview).toBeVisible();
  await preview.getByRole("button", { name: "Close" }).click();
  await expect(preview).toBeHidden();
  await page.waitForTimeout(350);
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  const closedUrl = new URL(page.url());
  expect(closedUrl.searchParams.get("preview")).toBeNull();
  expect(closedUrl.searchParams.get("q")).toBe(title);
  expect(closedUrl.searchParams.get("stage")).toBe("pre-deployment");
  expect(closedUrl.searchParams.get("impact")).toBe("high-impact");
});

test("opens an individual bureau profile, previews a related use case, and preserves history", async ({
  page,
}) => {
  const babelTitle = "Babel";
  const babelId = "individual:department-of-homeland-security:dhs-185";
  const excludedIceId = "individual:department-of-homeland-security:dhs-2424";
  const agencyHomeHref = "/profiles/agency%3Adepartment-of-homeland-security";
  const sourceHref =
    "/profiles/agency%3Adepartment-of-homeland-security#node=agency%3Adepartment-of-homeland-security%3Anode%3Aindividual%3A1mha4j0cs0ky2&article=agency%3Adepartment-of-homeland-security%3Aarticle%3Aindividual%3A1mha4j0cs0ky2&tab=services";

  await page.goto("/catalog");

  await expect(page).toHaveTitle(
    "Catalog • Federal AI Use Case Inventory",
  );
  await expect(page.getByLabel("Prototype notice")).toContainText(
    "A prototype from the U.S. Strategy Data Project",
  );
  await expect(
    page.getByRole("searchbox", {
      name: "Search federal AI use cases",
    }),
  ).toHaveAttribute("placeholder", "Search federal AI use cases");
  await expectCatalogReady(page, "4,079 results", 30);

  const search = page.getByRole("searchbox", {
    name: "Search federal AI use cases",
  });
  await search.fill(babelTitle);
  await expectCatalogReady(page, "2 results", 2);

  const result = catalogCards(page).filter({
    has: page.getByRole("heading", { name: babelTitle, exact: true }),
  });
  await expect(result).toHaveCount(1);
  await expect(
    result.getByText("Law Enforcement", { exact: true }),
  ).toBeVisible();

  const sourceLink = result.locator("[data-catalog-service-link]");
  await expect(sourceLink).toHaveAttribute(
    "aria-label",
    "Go to agency profile: CBP, Department of Homeland Security",
  );
  await expect(sourceLink).toHaveAttribute("href", sourceHref);
  await expect(sourceLink.locator("p")).toHaveText([
    "CBP",
    "Department of Homeland Security",
  ]);
  if ((page.viewportSize()?.width ?? 0) >= 768) {
    const excerptTrigger = result
      .getByRole("button", { name: /^Preview match:/ })
      .first();
    await excerptTrigger.hover();
    const excerptTooltip = page
      .getByRole("tooltip")
      .filter({ hasText: "Go to excerpt" });
    await expect(excerptTooltip).toBeVisible();
    await expect(excerptTooltip).toHaveCSS("position", "fixed");
  }
  await sourceLink.click();

  await expect(page).toHaveURL(new URL(sourceHref, page.url()).toString());
  await expect(page).toHaveTitle(
    "Department of Homeland Security · Federal AI Use Case Inventory",
  );
  const agencyHeading = page.getByRole("heading", {
    name: "Department of Homeland Security",
    exact: true,
  });
  await expect(agencyHeading).toBeVisible();
  await expect(agencyHeading).toBeFocused();
  await expect(
    agencyHeading.locator("xpath=following-sibling::p[1]"),
  ).toHaveText("DHS");
  await expect(
    agencyHeading.locator("xpath=following-sibling::p[1]").locator("svg"),
  ).toHaveCount(0);

  const breadcrumb = page.getByRole("navigation", { name: "breadcrumb" });
  await expect(breadcrumb.getByRole("link", { name: "Home" })).toHaveAttribute(
    "href",
    agencyHomeHref,
  );
  await expect(breadcrumb.getByRole("link", { name: "CBP" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(breadcrumb).toContainText(/Home\s*\/\s*CBP/);
  await expect(
    page.getByRole("textbox", { name: "Search this profile" }),
  ).toHaveAttribute("placeholder", "Search agency profile");
  await expect(page.getByRole("button", { name: "Download" })).toBeEnabled();

  if ((page.viewportSize()?.width ?? 0) >= 1280) {
    const outlineSection = page
      .locator('[data-outline-section="Bureau or component"]')
      .first();
    await expect(outlineSection).toBeVisible();
    const outlineGeometry = await outlineSection.evaluate((section) => {
      const bounds = (selector: string) => {
        const element = section.querySelector(selector);
        if (!element) throw new Error(`Missing outline element: ${selector}`);
        return element.getBoundingClientRect();
      };
      const icon = bounds("[data-outline-icon]");
      const spine = bounds("[data-outline-spine]");
      const heading = bounds("h2");
      const itemLabel = bounds("[data-outline-item] a > span");
      const branch = bounds("[data-outline-branch]");
      return {
        iconCenter: icon.left + icon.width / 2,
        spineCenter: spine.left + spine.width / 2,
        headingLeft: heading.left,
        itemLabelLeft: itemLabel.left,
        branchRight: branch.right,
      };
    });
    expect(
      Math.abs(outlineGeometry.iconCenter - outlineGeometry.spineCenter),
    ).toBeLessThanOrEqual(0.25);
    expect(
      Math.abs(outlineGeometry.headingLeft - outlineGeometry.itemLabelLeft),
    ).toBeLessThanOrEqual(0.5);
    const branchGap = outlineGeometry.headingLeft - outlineGeometry.branchRight;
    expect(branchGap).toBeGreaterThanOrEqual(6);
    expect(branchGap).toBeLessThanOrEqual(8);
  }

  const related = page.locator("[data-agency-related-catalog]");
  const agencyCatalogSummary = page.locator("[data-agency-catalog-summary]");
  await expect(related).not.toHaveClass(/rise-in/);
  await expect(related).toHaveCSS("animation-name", "none");
  await expect(agencyCatalogSummary).toBeVisible();
  await expect(
    agencyCatalogSummary.getByRole("button", { name: "All, 83 items" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(agencyCatalogSummary.getByRole("status")).toHaveText(
    "83 results",
  );
  const relatedCards = related.locator("[data-catalog-item]");
  await expect(relatedCards).toHaveCount(30);
  const showMore = related.getByRole("button", { name: "Show more" });
  await expect(showMore.locator(".lucide-plus")).toHaveCount(1);
  await showMore.click();
  await expect(relatedCards).toHaveCount(60);
  await related.getByRole("button", { name: "Show more" }).click();
  await expect(relatedCards).toHaveCount(83);
  await expect(
    related.getByRole("button", { name: "Show more" }),
  ).toHaveCount(0);
  await expect(related.locator(`[data-catalog-item="${babelId}"]`)).toHaveCount(
    1,
  );
  await expect(
    related.locator(`[data-catalog-item="${excludedIceId}"]`),
  ).toHaveCount(0);
  await expect(related.locator("[data-catalog-service-link]")).toHaveCount(0);
  await expect(related.locator("[data-catalog-footer]")).toHaveCount(0);
  expect(
    await related.locator("section").evaluate((grid) => {
      const style = window.getComputedStyle(grid);
      return [style.rowGap, style.columnGap];
    }),
  ).toEqual(["16px", "16px"]);
  await expect(
    page.getByText("RELATED USE CASES", { exact: true }),
  ).toHaveCount(0);

  const relatedBabel = related.locator(`[data-catalog-item="${babelId}"]`);
  const previewTrigger = relatedBabel.getByRole("button", {
    name: `Preview Individual use case: ${babelTitle}`,
  });
  await previewTrigger.click();
  const preview = page.getByRole("dialog");
  await expect(
    preview.getByRole("heading", { name: babelTitle, exact: true }),
  ).toBeVisible();
  await expect(preview.locator("[data-preview-agency-strip]")).toHaveText(
    "DHS • Department of Homeland Security • CBP",
  );
  await expect(preview.locator("[data-preview-topic-pill]")).toHaveText(
    "Law Enforcement",
  );
  await expect(preview.locator("[data-preview-high-impact-pill]")).toHaveCount(
    1,
  );
  await expect(
    preview.getByRole("link", { name: "Go to agency profile" }),
  ).toHaveCount(0);
  await expect(preview.getByRole("link", { name: "Open profile" })).toHaveCount(
    0,
  );
  await preview.getByRole("button", { name: "Close" }).click();
  await expect(preview).toBeHidden();
  await expect(previewTrigger).toBeFocused();

  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
  ).toBe(true);

  await page.getByRole("button", { name: "Back" }).click();
  await expect.poll(() => new URL(page.url()).pathname).toBe("/catalog");
  await expect.poll(() => new URL(page.url()).searchParams.get("q")).toBe(
    babelTitle,
  );
  await expect(
    page.getByRole("searchbox", {
      name: "Search federal AI use cases",
    }),
  ).toHaveValue(babelTitle);
  await page.goForward();
  await expect(page).toHaveURL(new URL(sourceHref, page.url()).toString());
  await expect(agencyHeading).toBeVisible();

  await page.goto(new URL(sourceHref, page.url()).toString());
  await page.reload();
  await expect(agencyHeading).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "breadcrumb" }).getByRole("link", {
      name: "CBP",
    }),
  ).toHaveAttribute("aria-current", "page");

  await page
    .getByRole("navigation", { name: "breadcrumb" })
    .getByRole("link", { name: "Home" })
    .click();
  await expect(page).toHaveURL(new URL(agencyHomeHref, page.url()).toString());
  const homeBreadcrumb = page.getByRole("navigation", { name: "breadcrumb" });
  await expect(
    homeBreadcrumb.getByRole("link", { name: "Home" }),
  ).toHaveAttribute("aria-current", "page");
  await expect(homeBreadcrumb).toHaveText("Home");
  await expect(
    homeBreadcrumb.getByRole("link", { name: "Home" }),
  ).toBeFocused();
  await expect(relatedCards).toHaveCount(30);
  await expect(
    related.locator(`[data-catalog-item="${excludedIceId}"]`),
  ).toHaveCount(1);
  await expect(agencyCatalogSummary).toBeVisible();
  await expect(
    agencyCatalogSummary.getByRole("button", { name: "All, 250 items" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    agencyCatalogSummary.getByRole("button", { name: "Pilot, 8 items" }),
  ).toBeVisible();
  await expect(agencyCatalogSummary.getByRole("status")).toHaveText(
    "250 results",
  );
  await expect(
    page
      .getByRole("navigation", { name: "Agency catalog filters" })
      .locator('[aria-current="page"]'),
  ).toHaveCount(0);
  const highImpactSwitch = agencyCatalogSummary.getByRole("switch", {
    name: "High-impact only",
  });
  await highImpactSwitch.click();
  await expect(
    agencyCatalogSummary.getByRole("button", { name: "All, 55 items" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(agencyCatalogSummary.getByRole("status")).toHaveText(
    "55 results",
  );

  const deployedFilter = agencyCatalogSummary.getByRole("button", {
    name: "Deployed, 38 items",
  });
  await deployedFilter.click();
  await expect(deployedFilter).toHaveAttribute("aria-pressed", "true");
  await expect(agencyCatalogSummary.getByRole("status")).toHaveText(
    "38 results",
  );

  const agencyFilters = page.locator(
    'nav[aria-label="Agency catalog filters"]',
  );
  const desktopProfile = usesDesktopProfileLayout(page);
  const cbpFilter = agencyFilters.getByRole("link", { name: /CBP/ });
  const profileSearch = page.getByRole("textbox", {
    name: "Search this profile",
  });
  if (desktopProfile) {
    await expect(agencyFilters).toBeVisible();
    await cbpFilter.click();
  } else {
    await expect(agencyFilters).toBeHidden();
    await profileSearch.fill("CBP");
    await expect(
      page.getByRole("region", { name: "Profile search results" }),
    ).toHaveCount(0);
    const searchCard = related.locator("[data-catalog-item]").first();
    await expect(searchCard).toBeVisible();
    await expect(searchCard.locator("[data-match-count]")).toContainText(
      "match",
    );
    await expect(searchCard.getByRole("listitem").first()).toBeVisible();
    const cbpResult = searchCard.locator("[data-catalog-service-link]");
    await expect(cbpResult).toHaveAttribute("href", sourceHref);
    await cbpResult.click();
  }
  await expect(page).toHaveURL(new URL(sourceHref, page.url()).toString());
  if (desktopProfile) await expect(cbpFilter).toBeFocused();
  else {
    await profileSearch.fill("");
    await expect(profileSearch).toBeFocused();
  }
  await expect(highImpactSwitch).toBeChecked();
  await expect(
    agencyCatalogSummary.getByRole("button", { name: /^Deployed, / }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(breadcrumb).toContainText(/Home\s*\/\s*CBP/);

  await page.goBack();
  await expect(page).toHaveURL(new URL(agencyHomeHref, page.url()).toString());
  await expect(highImpactSwitch).toBeChecked();
  await expect(deployedFilter).toHaveAttribute("aria-pressed", "true");
  await expect(agencyCatalogSummary.getByRole("status")).toHaveText(
    "38 results",
  );
  await page.goForward();
  await expect(page).toHaveURL(new URL(sourceHref, page.url()).toString());
  await expect(highImpactSwitch).toBeChecked();
  await expect(
    agencyCatalogSummary.getByRole("button", { name: /^Deployed, / }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("redirects an individual URL to its agency category preview and shows profile-search match cards", async ({
  page,
}) => {
  const itemId =
    "individual:department-of-health-and-human-services:generated:2zk2r2vd5r5sf";
  const legacyHref = `/profiles/${encodeURIComponent(itemId)}`;

  await page.goto(legacyHref);

  const preview = page.getByRole("dialog");
  await expect(preview).toBeVisible();
  const redirected = new URL(page.url());
  expect(decodeURIComponent(redirected.pathname)).toBe(
    "/profiles/agency:department-of-health-and-human-services",
  );
  expect(redirected.searchParams.get("preview")).toBe(itemId);
  const redirectedHash = new URLSearchParams(redirected.hash.slice(1));
  expect(redirectedHash.get("node")).toMatch(
    /^agency:department-of-health-and-human-services:node:individual:/,
  );
  expect(redirectedHash.get("article")).toMatch(
    /^agency:department-of-health-and-human-services:article:individual:/,
  );
  expect(redirectedHash.get("tab")).toBe("services");
  const title = (await preview.getByRole("heading").first().innerText()).trim();
  await preview.getByRole("button", { name: "Close" }).click();
  await expect(preview).toBeHidden();
  await expect.poll(() => new URL(page.url()).searchParams.get("preview")).toBeNull();
  await expect(
    page.getByRole("heading", {
      name: "Department of Health and Human Services",
      exact: true,
    }),
  ).toBeVisible();

  const profileSearch = page.getByRole("textbox", {
    name: "Search this profile",
  });
  await profileSearch.fill(title);
  await expect(
    page.getByRole("region", { name: "Profile search results" }),
  ).toHaveCount(0);
  const matchingCard = page.locator(`[data-catalog-item="${itemId}"]`);
  await expect(matchingCard).toBeVisible();
  await expect(matchingCard.locator("[data-match-count]")).toContainText(
    "match",
  );
  await expect(matchingCard.getByRole("listitem").first()).toBeVisible();
  await expect(
    matchingCard.locator("[data-catalog-service-link]"),
  ).toHaveAttribute("href", `${redirected.pathname}${redirected.hash}`);

  await matchingCard
    .locator('button[aria-label^="Preview Individual use case:"]')
    .click();
  await expect(preview).toBeVisible();
  await expect.poll(() => new URL(page.url()).searchParams.get("preview")).toBe(
    itemId,
  );
});

test("scopes a COTS product profile to its master agency and previews a related card", async ({
  page,
}) => {
  const title =
    "Generating first drafts of documents, briefing, or communication materials using AI";
  const itemId =
    "cots:department-of-housing-and-urban-development:mdkb0lbdadyj";
  const agencyHomeHref =
    "/profiles/agency%3Adepartment-of-housing-and-urban-development";
  const sourceHref =
    "/profiles/agency%3Adepartment-of-housing-and-urban-development#node=agency%3Adepartment-of-housing-and-urban-development%3Anode%3Acots%3A31ovfm2tygbkh&article=agency%3Adepartment-of-housing-and-urban-development%3Aarticle%3Acots%3A31ovfm2tygbkh&tab=services";
  const expectedRelatedIds = [
    "cots:department-of-housing-and-urban-development:2lm9wl4qy5660",
    itemId,
    "cots:department-of-housing-and-urban-development:i28hbprioi9o",
    "cots:department-of-housing-and-urban-development:2zznp88m6hmmn",
    "cots:department-of-housing-and-urban-development:1y601gc7r77gx",
    "cots:department-of-housing-and-urban-development:17udvprm2twz",
    "cots:department-of-housing-and-urban-development:2pu30syjfku0f",
  ];

  await page.goto("/catalog");
  await expectCatalogReady(page, "4,079 results", 30);
  await page
    .getByRole("searchbox", { name: "Search federal AI use cases" })
    .fill(title);
  await expectCatalogReady(page, "43 results", 30);

  const result = page.locator(`[data-catalog-item="${itemId}"]`);
  await expect(result).toHaveCount(1);
  const sourceLink = result.locator("[data-catalog-service-link]");
  await expect(sourceLink).toHaveAttribute(
    "aria-label",
    "Go to agency profile: Microsoft Copilot, Department of Housing and Urban Development",
  );
  await expect(sourceLink).toHaveAttribute("href", sourceHref);
  await expect(sourceLink.locator("p")).toHaveText([
    "Microsoft Copilot",
    "Department of Housing and Urban Development",
  ]);
  await sourceLink.click();

  await expect(page).toHaveURL(new URL(sourceHref, page.url()).toString());
  await expect(
    page.getByRole("heading", {
      name: "Department of Housing and Urban Development",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("heading", {
        name: "Department of Housing and Urban Development",
        exact: true,
      })
      .locator("xpath=following-sibling::p[1]"),
  ).toHaveText("HUD");

  const breadcrumb = page.getByRole("navigation", { name: "breadcrumb" });
  await expect(breadcrumb.getByRole("link", { name: "Home" })).toHaveAttribute(
    "href",
    agencyHomeHref,
  );
  await expect(
    breadcrumb.getByRole("link", { name: "Microsoft Copilot" }),
  ).toHaveAttribute("aria-current", "page");
  await expect(breadcrumb).toContainText(/Home\s*\/\s*Microsoft Copilot/);
  await expect(
    page.getByRole("textbox", { name: "Search this profile" }),
  ).toHaveAttribute("placeholder", "Search agency profile");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe(
    "2025-federal-ai-use-cases-microsoft-copilot.csv",
  );

  const related = page.locator("[data-agency-related-catalog]");
  const agencyCatalogSummary = page.locator("[data-agency-catalog-summary]");
  await expect(agencyCatalogSummary).toBeVisible();
  await expect(
    agencyCatalogSummary.getByRole("button", { name: "All, 7 items" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(agencyCatalogSummary.getByRole("status")).toHaveText(
    "7 results",
  );
  const highImpactSwitch = agencyCatalogSummary.getByRole("switch", {
    name: "High-impact only",
  });
  await expect(highImpactSwitch).toBeDisabled();
  await expect(highImpactSwitch).not.toBeChecked();
  await expect(highImpactSwitch.locator("xpath=ancestor::label")).toHaveClass(
    /text-muted-foreground/,
  );
  const relatedCards = related.locator("[data-catalog-item]");
  await expect(relatedCards).toHaveCount(7);
  expect(
    await relatedCards.evaluateAll((cards) =>
      cards.map((card) => card.getAttribute("data-catalog-item")),
    ),
  ).toEqual(expectedRelatedIds);
  await expect(related.locator("[data-catalog-service-link]")).toHaveCount(0);
  await expect(related.locator("[data-catalog-footer]")).toHaveCount(0);

  const relatedResult = related.locator(`[data-catalog-item="${itemId}"]`);
  await relatedResult
    .getByRole("button", {
      name: `Preview Consolidated COTS use: ${title}`,
    })
    .click();
  const preview = page.getByRole("dialog");
  await expect(
    preview.getByRole("heading", { name: title, exact: true }),
  ).toBeVisible();
  await expect(preview.locator("[data-preview-agency-strip]")).toHaveText(
    "HUD • Department of Housing and Urban Development",
  );
  await expect(preview.locator("[data-preview-topic-pill]")).toHaveText(
    "Emergency Mgmt",
  );
  await expect(
    preview.locator(
      '[data-preview-field-card][data-preview-field-label="Product or service"]',
    ),
  ).toContainText("Microsoft Copilot");
  await expect(
    preview.getByRole("link", { name: "Go to agency profile" }),
  ).toHaveCount(0);
  await expect(preview.getByRole("link", { name: "Open profile" })).toHaveCount(
    0,
  );

  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
  ).toBe(true);
});

test("matches the reference catalog controls and keeps both distribution panels in sync with filters", async ({
  page,
  isMobile,
}) => {
  await page.goto("/catalog");
  await expectCatalogReady(page, "4,079 results", 30);

  if (!isMobile) {
    const firstCard = catalogCards(page).first();
    await firstCard.locator('[aria-label^="Preview "]').hover();
    await expect(
      page.getByRole("tooltip").filter({ hasText: "View use case" }),
    ).toBeVisible();
    const footerTrigger = firstCard.locator("[data-catalog-service-link]");
    await footerTrigger.hover();
    const footerBox = await footerTrigger.boundingBox();
    if (!footerBox) throw new Error("Catalog footer geometry was unavailable");
    await page.mouse.move(footerBox.x + 12, footerBox.y + 12, { steps: 4 });
    await expect(
      page.getByRole("tooltip").filter({ hasText: "Go to agency profile" }),
    ).toBeVisible();
  }

  await expect(page.getByLabel("Prototype notice")).toContainText(
    "A prototype from the U.S. Strategy Data Project",
  );
  await expect(
    page.getByRole("searchbox", {
      name: "Search federal AI use cases",
    }),
  ).toBeVisible();
  for (const filterName of [
    "Agencies",
    "Topics",
    "Stages",
    "Impact designations",
    "Classifications",
  ]) {
    await expect(
      page.getByRole("button", { name: filterName, exact: true }),
    ).toBeVisible();
  }
  const initialAgencyFilterIconBox = await page
    .getByRole("button", { name: "Agencies", exact: true })
    .locator("[data-facet-filter-icon]")
    .boundingBox();
  if (!initialAgencyFilterIconBox) {
    throw new Error("Initial agency filter icon geometry was unavailable");
  }
  await expect(
    page.getByRole("button", { name: "All reporting types", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Download" })).toBeEnabled();
  await expect(
    page.getByRole("combobox", { name: "Sort catalog results" }),
  ).toHaveCount(0);

  const allTile = page.getByRole("button", {
    name: "All, 4,079 items",
  });
  await expect(allTile).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("button", { name: "Pilot, 440 items" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Pre-deployment, 1,479 items" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Deployed, 1,040 items" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Retired, 314 items" }),
  ).toBeVisible();

  const highImpactToggle = page.getByRole("switch", {
    name: "High-impact only",
  });
  await expect(highImpactToggle).not.toBeChecked();
  await expect(page.getByRole("radio", { name: "List" })).toHaveCount(0);
  await expect(page.getByRole("radio", { name: "Cards" })).toHaveCount(0);
  await expect(page.locator("[data-catalog-layout='cards']")).toBeVisible();

  const sidebar = page.getByRole("complementary", {
    name: "Catalog distributions",
  });
  const desktopSidebar = await page.evaluate(
    () => window.matchMedia("(min-width: 1280px)").matches,
  );
  if (desktopSidebar) {
    await expect(sidebar).toBeVisible();
    await expect(
      sidebar.getByRole("heading", { name: "Agencies", exact: true }),
    ).toBeVisible();
    await expect(
      sidebar.getByRole("heading", { name: "Classifications", exact: true }),
    ).toBeVisible();
    await expect(sidebar.locator("[data-agency-id]")).toHaveCount(52);
    await expect(sidebar.locator("[data-classification-id]")).toHaveCount(9);
  } else {
    await expect(sidebar).toBeHidden();
  }

  if (desktopSidebar) {
    await sidebar
      .getByRole("button", {
        name: "Filter catalog by Department of the Treasury",
      })
      .click();
  } else {
    await selectFacetOption(
      page,
      "Agencies",
      "Agency",
      "Department of the Treasury",
      /^Department of the Treasury, 145 results$/,
    );
  }
  await expectCatalogReady(page, "145 results", 30);
  if (desktopSidebar) {
    await expect(sidebar.locator("[data-agency-id]")).toHaveCount(1);
    await expect(sidebar.locator("[data-classification-id]")).toHaveCount(8);
  }

  const clearAgency = page.getByRole("button", {
    name: "Clear agencies",
    exact: true,
  });
  await expect(clearAgency).toBeVisible();
  const selectedAgencyFilterIconBox = await clearAgency
    .locator("xpath=..")
    .locator("[data-facet-filter-icon]")
    .boundingBox();
  if (!selectedAgencyFilterIconBox) {
    throw new Error("Selected agency filter icon geometry was unavailable");
  }
  expect(
    Math.abs(selectedAgencyFilterIconBox.x - initialAgencyFilterIconBox.x),
  ).toBeLessThanOrEqual(0.1);
  await clearAgency.click();
  await expectCatalogReady(page, "4,079 results", 30);
  const clearedAgencyFilterIconBox = await page
    .getByRole("button", { name: "Agencies", exact: true })
    .locator("[data-facet-filter-icon]")
    .boundingBox();
  if (!clearedAgencyFilterIconBox) {
    throw new Error("Cleared agency filter icon geometry was unavailable");
  }
  expect(
    Math.abs(clearedAgencyFilterIconBox.x - initialAgencyFilterIconBox.x),
  ).toBeLessThanOrEqual(0.1);
  if (desktopSidebar) {
    await expect(sidebar.locator("[data-agency-id]")).toHaveCount(52);
    await expect(sidebar.locator("[data-classification-id]")).toHaveCount(9);
  }

  if (desktopSidebar) {
    await sidebar
      .getByRole("button", { name: "Filter catalog by Generative AI" })
      .click();
  } else {
    await selectFacetOption(
      page,
      "Classifications",
      "AI classification",
      "Generative AI",
      /^Generative AI, 858 results$/,
    );
  }
  await expectCatalogReady(page, "858 results", 30);
  if (desktopSidebar) {
    await expect(sidebar.locator("[data-agency-id]")).toHaveCount(33);
    await expect(sidebar.locator("[data-classification-id]")).toHaveCount(1);
  }
  await page
    .getByRole("button", { name: "Clear classifications", exact: true })
    .click();
  await expectCatalogReady(page, "4,079 results", 30);
  if (desktopSidebar) {
    await expect(sidebar.locator("[data-agency-id]")).toHaveCount(52);
    await expect(sidebar.locator("[data-classification-id]")).toHaveCount(9);
  }

  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Page 2 of 136", { exact: true })).toBeVisible();
  await expectCatalogReady(page, "4,079 results", 30);

  await page.getByRole("button", { name: "Deployed, 1,040 items" }).click();
  await expectCatalogReady(page, "1,040 results", 30);
  await expect(page.getByText("Page 1 of 35", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Deployed, 1,040 items" }),
  ).toHaveAttribute("aria-pressed", "true");
  if (desktopSidebar) {
    await expect(sidebar.locator("[data-agency-id]")).toHaveCount(31);
    await expect(sidebar.locator("[data-classification-id]")).toHaveCount(8);
  }

  await highImpactToggle.click();
  await expectCatalogReady(page, "227 results", 30);
  await expect(page.getByText("Page 1 of 8", { exact: true })).toBeVisible();
  await expect(highImpactToggle).toBeChecked();
  await expect(
    page.getByRole("button", { name: "Deployed, 227 items" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    catalogCards(page).locator("[data-high-impact-pill]"),
  ).toHaveCount(30);
  if (desktopSidebar) {
    await expect(sidebar.locator("[data-agency-id]")).toHaveCount(12);
    await expect(sidebar.locator("[data-classification-id]")).toHaveCount(5);
  }

  await page.getByRole("button", { name: "All, 445 items" }).click();
  await expectCatalogReady(page, "445 results", 30);
  await expect(page.getByText("Page 1 of 15", { exact: true })).toBeVisible();
  await expect(highImpactToggle).toBeChecked();
  await expect(
    page.getByRole("button", { name: "All, 445 items" }),
  ).toHaveAttribute("aria-pressed", "true");
  if (desktopSidebar) {
    await expect(sidebar.locator("[data-agency-id]")).toHaveCount(14);
    await expect(sidebar.locator("[data-classification-id]")).toHaveCount(7);
  }

  await highImpactToggle.click();
  await expectCatalogReady(page, "4,079 results", 30);
  await expect(highImpactToggle).not.toBeChecked();
  await expect(
    page.getByRole("button", { name: "All, 4,079 items" }),
  ).toHaveAttribute("aria-pressed", "true");
  if (desktopSidebar) {
    await expect(sidebar.locator("[data-agency-id]")).toHaveCount(52);
    await expect(sidebar.locator("[data-classification-id]")).toHaveCount(9);
  }

  if (desktopSidebar) {
    await sidebar
      .getByRole("button", {
        name: "Filter catalog by Consolidated COTS (not applicable)",
      })
      .click();
  } else {
    await selectFacetOption(
      page,
      "Classifications",
      "AI classification",
      "Consolidated COTS",
      /^Consolidated COTS \(not applicable\), 468 results$/,
    );
  }
  await expectCatalogReady(page, "468 results", 30);
  await expect(page.getByText("Page 1 of 16", { exact: true })).toBeVisible();
  await expect(
    catalogCards(page).getByText("Emergency Mgmt", {
      exact: true,
    }),
  ).toHaveCount(30);
  if (desktopSidebar) {
    await expect(sidebar.locator("[data-agency-id]")).toHaveCount(45);
    await expect(sidebar.locator("[data-classification-id]")).toHaveCount(1);
  }

  if (desktopSidebar) {
    await sidebar
      .getByRole("button", {
        name: "Filter catalog by Department of the Treasury",
      })
      .click();
  } else {
    await selectFacetOption(
      page,
      "Agencies",
      "Agency",
      "Department of the Treasury",
      /^Department of the Treasury, 16 results$/,
    );
  }
  await expectCatalogReady(page, "16 results", 16);
  if (desktopSidebar) {
    await expect(sidebar.locator("[data-agency-id]")).toHaveCount(1);
    await expect(sidebar.locator("[data-classification-id]")).toHaveCount(1);
  }
  await expect(
    page.getByRole("button", {
      name: "Clear agencies",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page
      .locator("button")
      .filter({ hasText: "Department of the Treasury" })
      .first(),
  ).toBeVisible();

  const firstCotsCard = catalogCards(page).first();
  const cotsTitle = (await firstCotsCard.locator("h3").innerText()).trim();
  await firstCotsCard
    .getByRole("button", {
      name: `Preview Consolidated COTS use: ${cotsTitle}`,
    })
    .click();

  const preview = page.getByRole("dialog");
  await expect(
    preview.getByRole("heading", { name: cotsTitle, exact: true }),
  ).toBeVisible();
  await expect(preview.getByText("Use case", { exact: true })).toHaveCount(0);
  await expect(preview.locator("[data-preview-topic-pill]")).toHaveText(
    "Emergency Mgmt",
  );
  await expect(preview.locator("[data-preview-high-impact-pill]")).toHaveCount(
    0,
  );

  const agencyStrip = preview.locator("[data-preview-agency-strip]");
  await expect(agencyStrip).toHaveText("TREAS • Department of the Treasury");
  await preview.evaluate(async (dialog) => {
    await Promise.all(
      dialog
        .getAnimations({ subtree: true })
        .map((animation) => animation.finished.catch(() => undefined)),
    );
  });

  const dialogBox = await preview.boundingBox();
  const stripBox = await agencyStrip.boundingBox();
  expect(dialogBox).not.toBeNull();
  expect(stripBox).not.toBeNull();
  if (!dialogBox || !stripBox) {
    throw new Error("Preview dialog geometry was unavailable");
  }
  expect(Math.abs(stripBox.x - dialogBox.x)).toBeLessThanOrEqual(2);
  expect(
    Math.abs(stripBox.x + stripBox.width - (dialogBox.x + dialogBox.width)),
  ).toBeLessThanOrEqual(2);

  const fieldStack = preview.locator("[data-preview-field-stack]");
  const fieldCards = fieldStack.locator(":scope > [data-preview-field-card]");
  await expect(fieldCards).toHaveCount(4);
  await expect(fieldStack).toHaveCSS("row-gap", "0px");
  expect(
    await fieldCards.evaluateAll((cards) =>
      cards.map((card) => card.getAttribute("data-preview-field-label")),
    ),
  ).toEqual([
    "Reported task",
    "Agency use",
    "Product or service",
    "Estimated licenses or users",
  ]);
  await expect(
    fieldStack.locator('[data-preview-field-label="Agency"]'),
  ).toHaveCount(0);
  await expect(
    fieldStack.locator('[data-preview-field-label="Agency abbreviation"]'),
  ).toHaveCount(0);
  const fieldBoxes = await fieldCards.evaluateAll((cards) =>
    cards.map((card) => {
      const bounds = card.getBoundingClientRect();
      return {
        x: bounds.x,
        top: bounds.top,
        bottom: bounds.bottom,
        width: bounds.width,
      };
    }),
  );
  const fieldStyles = await fieldCards.evaluateAll((cards) =>
    cards.map((card) => {
      const style = getComputedStyle(card);
      return {
        borderTopWidth: style.borderTopWidth,
        borderTopColor: style.borderTopColor,
        borderTopLeftRadius: style.borderTopLeftRadius,
        borderTopRightRadius: style.borderTopRightRadius,
        borderBottomLeftRadius: style.borderBottomLeftRadius,
        borderBottomRightRadius: style.borderBottomRightRadius,
      };
    }),
  );
  const firstFieldBox = fieldBoxes[0];
  if (!firstFieldBox) throw new Error("Preview field cards were unavailable");
  const firstFieldStyle = fieldStyles[0];
  const lastFieldStyle = fieldStyles[fieldStyles.length - 1];
  if (!firstFieldStyle || !lastFieldStyle) {
    throw new Error("Preview field card styles were unavailable");
  }
  expect(firstFieldStyle.borderTopWidth).toBe("0px");
  expect(
    Number.parseFloat(firstFieldStyle.borderTopLeftRadius),
  ).toBeGreaterThan(0);
  expect(
    Number.parseFloat(firstFieldStyle.borderTopRightRadius),
  ).toBeGreaterThan(0);
  expect(firstFieldStyle.borderBottomLeftRadius).toBe("0px");
  expect(firstFieldStyle.borderBottomRightRadius).toBe("0px");
  expect(lastFieldStyle.borderTopLeftRadius).toBe("0px");
  expect(lastFieldStyle.borderTopRightRadius).toBe("0px");
  expect(
    Number.parseFloat(lastFieldStyle.borderBottomLeftRadius),
  ).toBeGreaterThan(0);
  expect(
    Number.parseFloat(lastFieldStyle.borderBottomRightRadius),
  ).toBeGreaterThan(0);
  fieldBoxes.forEach((fieldBox, index) => {
    expect(Math.abs(fieldBox.x - firstFieldBox.x)).toBeLessThanOrEqual(2);
    expect(Math.abs(fieldBox.width - firstFieldBox.width)).toBeLessThanOrEqual(
      2,
    );
    if (index > 0) {
      const previousFieldBox = fieldBoxes[index - 1];
      const fieldStyle = fieldStyles[index];
      if (!previousFieldBox) {
        throw new Error(`Preview field card ${index} was unavailable`);
      }
      if (!fieldStyle) {
        throw new Error(`Preview field card style ${index} was unavailable`);
      }
      expect(
        Math.abs(fieldBox.top - previousFieldBox.bottom),
      ).toBeLessThanOrEqual(1);
      expect(fieldStyle.borderTopWidth).toBe("1px");
      expect(fieldStyle.borderTopColor).not.toBe("transparent");
      expect(fieldStyle.borderTopColor).not.toBe("rgba(0, 0, 0, 0)");
      if (index < fieldBoxes.length - 1) {
        expect(fieldStyle.borderTopLeftRadius).toBe("0px");
        expect(fieldStyle.borderTopRightRadius).toBe("0px");
        expect(fieldStyle.borderBottomLeftRadius).toBe("0px");
        expect(fieldStyle.borderBottomRightRadius).toBe("0px");
      }
    }
  });
  await expect(
    preview.getByRole("link", { name: "Go to agency profile" }),
  ).toBeVisible();
  const previewScrollViewport = preview.locator(
    "[data-preview-scroll-viewport]",
  );
  await expect(preview).toHaveCSS("overflow", "hidden");
  await expect(previewScrollViewport).toHaveCSS("overflow-y", "auto");
  await expect(previewScrollViewport).toHaveCSS(
    "overscroll-behavior-y",
    "none",
  );
  await previewScrollViewport.evaluate((viewport) => {
    viewport.scrollTop = viewport.scrollHeight;
  });
  const viewportBox = await previewScrollViewport.boundingBox();
  if (!viewportBox) throw new Error("Preview scroll viewport was unavailable");
  await page.mouse.move(
    viewportBox.x + viewportBox.width / 2,
    viewportBox.y + viewportBox.height / 2,
  );
  await page.mouse.wheel(0, 2400);
  const sheetAfterOverscroll = await preview.boundingBox();
  const browserViewport = page.viewportSize();
  if (!sheetAfterOverscroll || !browserViewport) {
    throw new Error("Preview sheet geometry was unavailable after overscroll");
  }
  expect(
    Math.abs(
      sheetAfterOverscroll.y +
        sheetAfterOverscroll.height -
        browserViewport.height,
    ),
  ).toBeLessThanOrEqual(1);
  await preview.getByRole("button", { name: "Close" }).click();
  await expect(preview).toBeHidden();
});

test("supports sparse profiles, keyboard navigation, and direct profile hashes", async ({
  page,
}) => {
  const sparseTitle = "Anomaly Detection for Data Quality";
  const sparseId = "individual:commodity-futures-trading-commission:cftc-001";

  await page.goto("/catalog");
  await expectCatalogReady(page, "4,079 results", 30);
  await page
    .getByRole("searchbox", {
      name: "Search federal AI use cases",
    })
    .fill(sparseTitle);

  const sparseCard = catalogCards(page).filter({
    has: page.getByRole("heading", { name: sparseTitle, exact: true }),
  });
  await expect(sparseCard).toHaveCount(1);
  const sourceLink = sparseCard.getByRole("link", {
    name: "Go to agency profile: DOD, Commodity Futures Trading Commission",
  });
  const profileHref = await sourceLink.getAttribute("href");
  expect(profileHref).toBeTruthy();

  await sourceLink.click();
  await expect(page).toHaveURL(new URL(profileHref!, page.url()).toString());
  await expect(page.getByLabel("Prototype notice")).toBeVisible();
  const profileHeading = page.getByRole("heading", {
    name: "Commodity Futures Trading Commission",
    exact: true,
  });
  await expect(profileHeading).toBeVisible();
  await expect(profileHeading).toBeFocused();
  await expect(
    page
      .getByRole("navigation", { name: "breadcrumb" })
      .getByRole("link", { name: "DOD" }),
  ).toHaveAttribute("aria-current", "page");

  const related = page.locator("[data-agency-related-catalog]");
  const relatedSparse = related.locator(`[data-catalog-item="${sparseId}"]`);
  await expect(relatedSparse).toHaveCount(1);
  const previewTrigger = relatedSparse.getByRole("button", {
    name: `Preview Individual use case: ${sparseTitle}`,
  });
  await previewTrigger.click();
  const preview = page.getByRole("dialog");
  await expect(
    preview.getByRole("heading", { name: sparseTitle, exact: true }),
  ).toBeVisible();
  await expect(preview).not.toContainText("No information provided");
  await preview.getByRole("button", { name: "Close" }).click();
  await expect(preview).toBeHidden();
  await expect(previewTrigger).toBeFocused();

  const desktopProfile = usesDesktopProfileLayout(page);
  const outline = page.locator('nav[aria-label="Agency catalog filters"]');
  if (desktopProfile) await expect(outline).toBeVisible();
  else await expect(outline).toBeHidden();
  const outlineLinks = outline.locator("a");
  await expect.poll(() => outlineLinks.count()).toBeGreaterThan(1);
  const currentOutlineLinks = outline.locator('a[aria-current="page"]');
  await expect(currentOutlineLinks).toHaveCount(1);
  const selectedOutlineLink = currentOutlineLinks.first();
  const directHref = await selectedOutlineLink.getAttribute("href");
  expect(directHref).toBeTruthy();

  await page.goto(directHref!);
  await expect(page).toHaveURL((url) => url.hash.length > 0);
  await expect(outline.locator('a[aria-current="page"]')).toHaveAttribute(
    "aria-current",
    "page",
  );

  await page.reload();
  await expect(profileHeading).toBeVisible();
  await expect(outline.locator('a[aria-current="page"]')).toHaveAttribute(
    "aria-current",
    "page",
  );

  const directHashUrl = page.url();
  const skipLink = page.getByRole("button", {
    name: "Skip to profile content",
  });
  await skipLink.focus();
  await expect(skipLink).toBeFocused();
  await skipLink.press("Enter");
  await expect(page).toHaveURL(directHashUrl);
  await expect(page.getByRole("main")).toBeFocused();

  const secondOutlineLink = outline
    .locator('a:not([aria-current="page"])')
    .first();
  const secondHref = await secondOutlineLink.getAttribute("href");
  expect(secondHref).toBeTruthy();
  if (desktopProfile) {
    await secondOutlineLink.focus();
    await secondOutlineLink.press("Enter");
  } else {
    const secondLabel = (await secondOutlineLink.innerText()).trim();
    const profileSearch = page.getByRole("textbox", {
      name: "Search this profile",
    });
    await profileSearch.fill(secondLabel);
    await expect(
      page.getByRole("region", { name: "Profile search results" }),
    ).toHaveCount(0);
    const secondResult = related
      .locator("[data-catalog-service-link]")
      .filter({ hasText: secondLabel })
      .first();
    await expect(secondResult).toBeVisible();
    await expect(secondResult).toHaveAttribute("href", secondHref!);
    await secondResult.click();
  }
  await expect(page).toHaveURL(new URL(secondHref!, directHashUrl).toString());
  await expect(outline.locator('a[aria-current="page"]')).toHaveAttribute(
    "href",
    secondHref!,
  );
  if (desktopProfile) {
    await expect(outline.locator('a[aria-current="page"]')).toBeFocused();
  }
});
