// @vitest-environment node

import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it, vi } from "vitest";

import { createApiApp } from "./app";
import { createInventoryRepository } from "./inventory-repository";
import type {
  DomainDatasetLike,
  DomainRecordLike,
} from "./inventory-repository";

const DATASET_VERSION = `sha256:${"a".repeat(64)}`;

const individualReportedFields = {
  agency: "DOE",
  agency_name: "Department of Energy",
  id: "DOE-001",
  use_case_name: "Optimize grid operations",
  agency_bureau: "Office of Electricity",
  contact_email: "public.contact@example.gov",
  is_withheld: "No",
  development_stage: "Deployed",
  is_high_impact: "High-impact",
  hi_justification: null,
  topic_area: "Energy & Environment",
  classification: "Predictive AI",
  problem_solved: "Electricity demand forecasting",
  benefits: null,
  system_outputs: null,
  operational_date: null,
  contracting_usage: null,
  vendor_name: null,
  have_ato: null,
  system_name_ato: null,
  data_description: null,
  link_to_data: null,
  has_pii: null,
  pia_url: null,
  demographic_features: [],
  has_custom_code: null,
  code_url: null,
  hi_testing_conducted: null,
  hi_assessment_completed: null,
  hi_potential_impacts: null,
  hi_independent_review: null,
  hi_ongoing_monitoring: null,
  hi_training_established: null,
  hi_failsafe_presence: null,
  hi_appeal_process: null,
  hi_public_consultation: [],
};

function record(
  overrides: Partial<DomainRecordLike> = {},
): DomainRecordLike {
  return {
    id: "individual:energy:doe-001",
    reportingType: "individual",
    title: "Optimize grid operations",
    agency: {
      id: "department-of-energy",
      name: "Department of Energy",
      abbreviation: "DOE",
      code: "DOE",
      category: "cfo-act",
    },
    bureauOrComponent: "Office of Electricity",
    topic: "Energy & Environment",
    classification: "Predictive AI",
    developmentStage: "Deployed",
    highImpact: true,
    productOrService: null,
    reportedFields: individualReportedFields,
    searchText:
      "Optimize grid operations Department of Energy electricity demand forecasting",
    semanticText:
      "Title: Optimize grid operations\nAgency: Department of Energy\nProblem addressed: Electricity demand forecasting",
    ...overrides,
  };
}

function fixtureRepository() {
  const records = [
    record(),
    record({
      id: "cots:transportation:copilot",
      reportingType: "cots",
      title: "Draft routine correspondence",
      agency: {
        id: "department-of-transportation",
        name: "Department of Transportation",
        abbreviation: "DOT",
        code: null,
        category: "cfo-act",
      },
      bureauOrComponent: null,
      topic: null,
      classification: null,
      developmentStage: null,
      highImpact: false,
      productOrService: "Microsoft 365 Copilot GCC",
      reportedFields: {
        agency: "Department of Transportation",
        ai_use_case: "Draft routine correspondence",
        agency_use: true,
        product_or_service: "Microsoft 365 Copilot GCC",
        estimated_licenses_or_users: "1-100",
      },
      searchText:
        "Draft routine correspondence Department of Transportation Microsoft 365 Copilot GCC",
      semanticText:
        "Title: Draft routine correspondence\nAgency: Department of Transportation\nProduct or service: Microsoft 365 Copilot GCC",
    }),
  ];
  const dataset: DomainDatasetLike = {
    records,
    recordsById: new Map(records.map((item) => [item.id, item])),
  };
  return createInventoryRepository(dataset, DATASET_VERSION);
}

function app() {
  return createApiApp({
    repository: fixtureRepository(),
    serveSpa: false,
    logError: vi.fn(),
  });
}

describe("Federal AI Use Case Inventory API", () => {
  it("reports readiness without allowing the response to be cached", async () => {
    const response = await app().request("/api/health", {
      headers: { Origin: "https://example.gov" },
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(response.headers.get("etag")).toMatch(/^"[a-f0-9]+"$/);
    await expect(response.json()).resolves.toEqual({
      status: "ok",
      dataset_version: DATASET_VERSION,
      record_count: 2,
    });
  });

  it("lists stable pages and combines supported filters", async () => {
    const response = await app().request(
      "/api/v1/use-cases?agency=department-of-energy&high_impact=true&limit=1",
    );

    expect(response.status).toBe(200);
    const payload = await response.json();
    expect(payload).toMatchObject({
      total: 1,
      limit: 1,
      offset: 0,
      dataset_version: DATASET_VERSION,
    });
    expect(payload.data).toHaveLength(1);
    expect(payload.data[0]).toMatchObject({
      id: "individual:energy:doe-001",
      reporting_type: "individual",
      source_dataset: "2025_individually_reported_AI_use_cases.csv",
      high_impact: true,
      agency: { id: "department-of-energy" },
      reported_fields: {
        contact_email: "public.contact@example.gov",
      },
    });
  });

  it("marks consolidated COTS impact as inapplicable without inventing an agency code", async () => {
    const response = await app().request(
      "/api/v1/use-cases?reporting_type=cots",
    );
    const payload = await response.json();
    expect(payload.data[0]).toMatchObject({
      reporting_type: "cots",
      source_dataset: "2025_consolidated_COTS_AI_use_cases.csv",
      high_impact: null,
      agency: { code: null },
      reported_fields: { agency_use: true },
    });
  });

  it("returns an empty successful page instead of inventing matches", async () => {
    const response = await app().request("/api/v1/use-cases?q=does-not-exist");

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      data: [],
      total: 0,
      limit: 200,
      offset: 0,
    });
  });

  it("reports invalid pagination as a structured client error", async () => {
    const response = await app().request("/api/v1/use-cases?limit=1001");

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: {
        code: "invalid_request",
        details: { limit: expect.any(Array) },
      },
    });
  });

  it("rejects unknown filters instead of silently broadening an analysis", async () => {
    const response = await app().request(
      "/api/v1/use-cases?agency_id=department-of-energy",
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: {
        code: "invalid_request",
        details: { request: expect.any(Array) },
      },
    });
  });

  it("retrieves opaque IDs and distinguishes missing records", async () => {
    const found = await app().request(
      "/api/v1/use-cases/individual%3Aenergy%3Adoe-001",
    );
    expect(found.status).toBe(200);
    await expect(found.json()).resolves.toMatchObject({
      id: "individual:energy:doe-001",
    });

    const missing = await app().request("/api/v1/use-cases/unknown");
    expect(missing.status).toBe(404);
    await expect(missing.json()).resolves.toMatchObject({
      error: { code: "not_found" },
    });

    const malformed = await app().request(
      `/api/v1/use-cases/${"a".repeat(1_001)}`,
    );
    expect(malformed.status).toBe(400);
  });

  it("publishes truthful facets including inapplicable COTS impact", async () => {
    const response = await app().request("/api/v1/facets");
    expect(response.status).toBe(200);
    const payload = await response.json();
    expect(payload.data.agencies).toEqual([
      {
        value: "department-of-energy",
        label: "Department of Energy",
        count: 1,
      },
      {
        value: "department-of-transportation",
        label: "Department of Transportation",
        count: 1,
      },
    ]);
    expect(payload.data.high_impact).toEqual([
      { value: "true", label: "High-impact", count: 1 },
      { value: "false", label: "Not high-impact", count: 0 },
    ]);
  });

  it("publishes deterministic semantic nodes without contact email", async () => {
    const first = await app().request(
      "/api/v1/semantic/nodes?reporting_type=individual",
    );
    const second = await app().request(
      "/api/v1/semantic/nodes?reporting_type=individual",
    );
    const firstPayload = await first.json();
    const secondPayload = await second.json();

    expect(firstPayload.data[0].content_hash).toMatch(
      /^sha256:[a-f0-9]{64}$/,
    );
    expect(firstPayload.data[0].content_hash).toBe(
      secondPayload.data[0].content_hash,
    );
    expect(firstPayload.data[0]).toMatchObject({
      node_id: "individual:energy:doe-001",
      node_type: "ai_use_case",
      entity_id: "individual:energy:doe-001",
    });
    expect(firstPayload.data[0].semantic_text).not.toContain(
      "public.contact@example.gov",
    );
    expect(firstPayload.data[0].provenance).toMatchObject({
      dataset_version: DATASET_VERSION,
      detail_path:
        "/api/v1/use-cases/individual%3Aenergy%3Adoe-001",
    });
  });

  it("advertises a full-refresh synchronization contract", async () => {
    const response = await app().request("/api/v1/semantic/manifest");
    await expect(response.json()).resolves.toMatchObject({
      schema_version: "1.0.0",
      dataset_version: DATASET_VERSION,
      record_count: 2,
      synchronization: {
        strategy: "full-refresh-on-version-change",
        incremental_changes: false,
        tombstones: false,
      },
      pagination: { default_limit: 200, maximum_limit: 1000 },
    });
  });

  it("serves an OpenAPI 3.1 contract and an agent-first plain-text guide", async () => {
    const specResponse = await app().request("/api/openapi.json");
    const specification = await specResponse.json();
    expect(specification.openapi).toBe("3.1.0");
    expect(specification.paths).toHaveProperty("/api/v1/use-cases");
    expect(specification.paths).toHaveProperty("/api/v1/semantic/nodes");
    expect(
      specification.paths["/api/v1/use-cases/{useCaseId}"].get.responses,
    ).toHaveProperty("400");
    const listParameters =
      specification.paths["/api/v1/use-cases"].get.parameters;
    expect(
      listParameters.find(
        (parameter: { name?: string }) => parameter.name === "limit",
      )?.schema,
    ).toMatchObject({ type: "integer", default: 200 });
    expect(
      listParameters.find(
        (parameter: { name?: string }) => parameter.name === "offset",
      )?.schema,
    ).toMatchObject({ type: "integer", default: 0 });
    expect(
      specification.components.schemas.IndividualReportedFields.properties
        .contact_email,
    ).toMatchObject({ type: ["string", "null"] });
    expect(
      specification.components.schemas.ConsolidatedCotsUseCase.properties
        .high_impact,
    ).toMatchObject({ type: "null" });

    const guideResponse = await app().request("/api/agent-guide.md");
    expect(guideResponse.headers.get("content-type")).toContain("text/markdown");
    const guide = await guideResponse.text();
    expect(guide).toContain("Fast path for an AI agent");
    expect(guide).toContain("http://localhost/api/v1/semantic/nodes");
  });

  it("uses the public HTTPS origin supplied by a terminating proxy", async () => {
    const response = await app().request("/api/agent-guide.md", {
      headers: {
        host: "ai-inventory.app.cloud.gov",
        "x-forwarded-proto": "https",
      },
    });

    expect(response.status).toBe(200);
    expect(await response.text()).toContain(
      "https://ai-inventory.app.cloud.gov/api/v1/semantic/nodes",
    );
  });

  it("never permits a transient API failure to be cached", async () => {
    const logError = vi.fn();
    const apiApp = createApiApp({
      repository: {
        ...fixtureRepository(),
        list() {
          throw new Error("temporary repository failure");
        },
      },
      serveSpa: false,
      logError,
    });

    const response = await apiApp.request("/api/v1/use-cases");
    expect(response.status).toBe(500);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("etag")).toBeNull();
    expect(logError).toHaveBeenCalledOnce();
  });

  it("returns JSON 404 and 405 responses without falling through to the SPA", async () => {
    const unknown = await app().request("/api/v1/not-real");
    expect(unknown.status).toBe(404);
    expect(unknown.headers.get("content-type")).toContain("application/json");

    const write = await app().request("/api/v1/use-cases", {
      method: "POST",
    });
    expect(write.status).toBe(405);
    expect(write.headers.get("allow")).toBe("GET, HEAD, OPTIONS");
    await expect(write.json()).resolves.toMatchObject({
      error: { code: "method_not_allowed" },
    });
  });

  it("serves the exact docs client route while shielding unknown API paths", async () => {
    const staticRoot = await mkdtemp(join(tmpdir(), "federal-ai-api-"));
    await writeFile(
      join(staticRoot, "index.html"),
      "<!doctype html><title>API Docs</title>",
    );
    try {
      const apiApp = createApiApp({
        repository: fixtureRepository(),
        staticRoot,
        logError: vi.fn(),
      });
      const docs = await apiApp.request("/api");
      expect(docs.status).toBe(200);
      expect(docs.headers.get("content-type")).toContain("text/html");
      expect(await docs.text()).toContain("<title>API Docs</title>");

      const clientRoute = await apiApp.request("/catalog");
      expect(clientRoute.status).toBe(200);
      expect(await clientRoute.text()).toContain("<title>API Docs</title>");

      const trailingDocs = await apiApp.request("/api/");
      expect(trailingDocs.status).toBe(308);
      expect(trailingDocs.headers.get("location")).toBe("/api");

      const unknownApi = await apiApp.request("/api/not-real");
      expect(unknownApi.status).toBe(404);
      expect(unknownApi.headers.get("content-type")).toContain(
        "application/json",
      );

      const missingAsset = await apiApp.request("/assets/missing.js", {
        headers: { Accept: "text/html" },
      });
      expect(missingAsset.status).toBe(404);
      expect(missingAsset.headers.get("content-type")).not.toContain(
        "text/html",
      );

      const writeToClientRoute = await apiApp.request("/catalog", {
        method: "POST",
      });
      expect(writeToClientRoute.status).toBe(404);
    } finally {
      await rm(staticRoot, { recursive: true, force: true });
    }
  });

  it("supports conditional requests, HEAD, and CORS preflight", async () => {
    const initial = await app().request("/api/v1/facets");
    const tag = initial.headers.get("etag");
    expect(tag).toBeTruthy();

    const conditional = await app().request("/api/v1/facets", {
      headers: { "If-None-Match": tag! },
    });
    expect(conditional.status).toBe(304);

    const head = await app().request("/api/v1/facets", { method: "HEAD" });
    expect(head.status).toBe(200);
    expect(await head.text()).toBe("");

    const options = await app().request("/api/v1/facets", {
      method: "OPTIONS",
      headers: {
        Origin: "https://example.gov",
        "Access-Control-Request-Method": "GET",
      },
    });
    expect(options.status).toBe(204);
    expect(options.headers.get("access-control-allow-origin")).toBe("*");
  });
});

describe("semantic content hashes", () => {
  function hashFor(
    item: DomainRecordLike,
    version = DATASET_VERSION,
  ): string {
    const dataset = {
      records: [item],
      recordsById: new Map([[item.id, item]]),
    };
    return createInventoryRepository(dataset, version).semanticNodes({
      limit: 200,
      offset: 0,
    }).data[0].content_hash;
  }

  it("is stable across field ordering and contact-only changes", () => {
    const source = record();
    const reorderedFields = Object.fromEntries(
      Object.entries(source.reportedFields).reverse(),
    );
    const contactChanged = {
      ...source,
      reportedFields: {
        ...source.reportedFields,
        contact_email: "another.public.contact@example.gov",
      },
    };

    expect(hashFor({ ...source, reportedFields: reorderedFields })).toBe(
      hashFor(source),
    );
    expect(hashFor(contactChanged)).toBe(hashFor(source));
  });

  it("changes with substantive semantic text but not a corpus-only refresh", () => {
    const source = record();
    expect(
      hashFor({
        ...source,
        semanticText: `${source.semanticText}\nExpected benefits: Lower outages`,
      }),
    ).not.toBe(hashFor(source));
    expect(hashFor(source, `sha256:${"b".repeat(64)}`)).toBe(
      hashFor(source),
    );
  });
});
