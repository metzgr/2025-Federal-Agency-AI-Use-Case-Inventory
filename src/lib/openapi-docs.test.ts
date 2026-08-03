import { describe, expect, it } from "vitest";

import {
  endpointMatchesQuery,
  endpointRequestUrl,
  groupOpenApiEndpoints,
  openApiEndpoints,
  parseOpenApiDocument,
  type OpenApiDocument,
} from "./openapi-docs";

const document: OpenApiDocument = {
  openapi: "3.1.0",
  info: { title: "Inventory API", version: "1.0.0" },
  servers: [{ url: "/api/v1" }],
  tags: [
    { name: "Use cases", description: "Complete reported records." },
    { name: "Semantic" },
  ],
  paths: {
    "/use-cases": {
      get: {
        operationId: "listUseCases",
        tags: ["Use cases"],
        summary: "List use cases",
        parameters: [{ name: "agency", in: "query" }],
        responses: { "200": { description: "A page of use cases." } },
      },
    },
    "/api/v1/semantic/manifest": {
      get: {
        tags: ["Semantic"],
        summary: "Read the semantic manifest",
      },
    },
  },
};

describe("OpenAPI documentation helpers", () => {
  it("rejects malformed documents instead of inventing endpoint data", () => {
    expect(() => parseOpenApiDocument({ openapi: "3.1.0" })).toThrow(
      "missing required fields",
    );
  });

  it("derives declared endpoint groups and searchable operations", () => {
    const endpoints = openApiEndpoints(document);
    expect(endpoints).toHaveLength(2);
    expect(groupOpenApiEndpoints(document, endpoints).map((group) => group.name)).toEqual([
      "Use cases",
      "Semantic",
    ]);
    expect(endpointMatchesQuery(endpoints[0], "agency list")).toBe(true);
    expect(endpointMatchesQuery(endpoints[0], "semantic")).toBe(false);
  });

  it("combines relative server paths without duplicating full API paths", () => {
    const endpoints = openApiEndpoints(document);
    expect(endpointRequestUrl(document, endpoints[0], "https://example.gov")).toBe(
      "https://example.gov/api/v1/use-cases",
    );
    expect(endpointRequestUrl(document, endpoints[1], "https://example.gov")).toBe(
      "https://example.gov/api/v1/semantic/manifest",
    );
  });
});
