import { OpenAPIHono, createRoute } from "@hono/zod-openapi";
import { serveStatic } from "@hono/node-server/serve-static";
import { cors } from "hono/cors";
import { etag } from "hono/etag";
import type { ZodType } from "zod";

import {
  ApiErrorSchema,
  DetailPathSchema,
  FacetsResponseSchema,
  HealthResponseSchema,
  ListQuerySchema,
  SemanticManifestSchema,
  SemanticNodePageSchema,
  UseCasePageSchema,
  UseCaseSchema,
} from "./api-contract";
import { buildAgentGuide } from "./agent-guide";
import type { InventoryRepository } from "./inventory-repository";

const JSON_CONTENT = "application/json";
const MARKDOWN_CONTENT = "text/markdown; charset=utf-8";
const API_ALLOW = "GET, HEAD, OPTIONS";

function jsonContent(schema: ZodType) {
  return {
    [JSON_CONTENT]: { schema },
  };
}

const healthRoute = createRoute({
  method: "get",
  path: "/api/health",
  tags: ["Platform"],
  operationId: "getApiHealth",
  summary: "Readiness check",
  responses: {
    200: {
      description: "The API and source corpus are ready.",
      content: jsonContent(HealthResponseSchema),
    },
  },
});

const listUseCasesRoute = createRoute({
  method: "get",
  path: "/api/v1/use-cases",
  tags: ["Use cases"],
  operationId: "listUseCases",
  summary: "List and filter complete use-case records",
  request: { query: ListQuerySchema },
  responses: {
    200: {
      description: "A stable limit/offset page of use cases.",
      content: jsonContent(UseCasePageSchema),
    },
    400: {
      description: "The query parameters are invalid.",
      content: jsonContent(ApiErrorSchema),
    },
  },
});

const getUseCaseRoute = createRoute({
  method: "get",
  path: "/api/v1/use-cases/{useCaseId}",
  tags: ["Use cases"],
  operationId: "getUseCase",
  summary: "Get one complete use-case record",
  request: { params: DetailPathSchema },
  responses: {
    200: {
      description: "The complete normalized source record.",
      content: jsonContent(UseCaseSchema),
    },
    404: {
      description: "No record has the supplied opaque identifier.",
      content: jsonContent(ApiErrorSchema),
    },
  },
});

const facetsRoute = createRoute({
  method: "get",
  path: "/api/v1/facets",
  tags: ["Use cases"],
  operationId: "listUseCaseFacets",
  summary: "List supported filter values and corpus counts",
  responses: {
    200: {
      description: "Filter values derived from the complete corpus.",
      content: jsonContent(FacetsResponseSchema),
    },
  },
});

const semanticManifestRoute = createRoute({
  method: "get",
  path: "/api/v1/semantic/manifest",
  tags: ["Semantic integration"],
  operationId: "getSemanticManifest",
  summary: "Inspect the semantic corpus version and synchronization policy",
  responses: {
    200: {
      description: "A deterministic manifest for downstream indexing.",
      content: jsonContent(SemanticManifestSchema),
    },
  },
});

const semanticNodesRoute = createRoute({
  method: "get",
  path: "/api/v1/semantic/nodes",
  tags: ["Semantic integration"],
  operationId: "listSemanticNodes",
  summary: "List AI-agent-ready semantic use-case nodes",
  request: { query: ListQuerySchema },
  responses: {
    200: {
      description: "Canonical text nodes for embedding or reranking.",
      content: jsonContent(SemanticNodePageSchema),
    },
    400: {
      description: "The query parameters are invalid.",
      content: jsonContent(ApiErrorSchema),
    },
  },
});

export interface CreateApiAppOptions {
  repository: InventoryRepository;
  staticRoot?: string;
  serveSpa?: boolean;
  logError?: (error: unknown) => void;
}

export function createApiApp({
  repository,
  staticRoot = "./dist",
  serveSpa = true,
  logError = console.error,
}: CreateApiAppOptions): OpenAPIHono {
  const app = new OpenAPIHono({
    defaultHook(result, c) {
      if (result.success) return;
      const details: Record<string, string[]> = {};
      for (const issue of result.error.issues) {
        const key = issue.path.join(".") || "request";
        (details[key] ??= []).push(issue.message);
      }
      return c.json(
        {
          error: {
            code: "invalid_request" as const,
            message: "The request parameters are invalid.",
            details,
          },
        },
        400,
      );
    },
  });

  app.use(
    "/api/*",
    cors({
      origin: "*",
      allowMethods: ["GET", "HEAD", "OPTIONS"],
      allowHeaders: ["Accept", "If-None-Match"],
      exposeHeaders: ["Cache-Control", "ETag"],
      maxAge: 86_400,
    }),
  );
  app.use("/api/*", etag());
  app.use("/api/*", async (c, next) => {
    await next();
    if (c.req.path === "/api/health") {
      c.header("Cache-Control", "no-store");
    } else if (
      c.req.path === "/api/openapi.json" ||
      c.req.path === "/api/agent-guide.md" ||
      c.req.path === "/api/v1/semantic/manifest"
    ) {
      c.header(
        "Cache-Control",
        "public, max-age=3600, stale-while-revalidate=86400",
      );
    } else {
      c.header(
        "Cache-Control",
        "public, max-age=300, stale-while-revalidate=86400",
      );
    }
  });

  app.openapi(healthRoute, (c) =>
    c.json({
      status: "ok" as const,
      dataset_version: repository.datasetVersion,
      record_count: repository.recordCount,
    }),
  );

  app.openapi(listUseCasesRoute, (c) =>
    c.json(repository.list(c.req.valid("query"))),
  );

  app.openapi(getUseCaseRoute, (c) => {
    const record = repository.get(c.req.valid("param").useCaseId);
    if (record) return c.json(record, 200);
    return c.json(
      {
        error: {
          code: "not_found" as const,
          message: "No use case has the supplied identifier.",
        },
      },
      404,
    );
  });

  app.openapi(facetsRoute, (c) =>
    c.json({
      data: repository.facets(),
      dataset_version: repository.datasetVersion,
    }),
  );

  app.openapi(semanticManifestRoute, (c) =>
    c.json(repository.semanticManifest()),
  );

  app.openapi(semanticNodesRoute, (c) =>
    c.json(repository.semanticNodes(c.req.valid("query"))),
  );

  app.get("/api/agent-guide.md", (c) => {
    c.header("Content-Type", MARKDOWN_CONTENT);
    return c.body(buildAgentGuide(repository));
  });

  app.doc("/api/openapi.json", {
    openapi: "3.1.0",
    info: {
      title: "Federal AI Use Case Inventory API",
      version: "1.0.0",
      description:
        "Public, unauthenticated, read-only access to the 2025 Federal AI Use Case Inventory, including an AI-agent-ready semantic feed.",
    },
    servers: [{ url: "/", description: "Current origin" }],
    tags: [
      { name: "Platform", description: "API readiness and metadata." },
      {
        name: "Use cases",
        description: "Complete normalized public source records.",
      },
      {
        name: "Semantic integration",
        description:
          "Deterministic text nodes and synchronization metadata for retrieval systems and AI agents.",
      },
    ],
  });

  // This route must remain ahead of the SPA wildcard. Unknown API resources
  // are machine-facing errors and must never resolve to index.html.
  app.all("/api/*", async (c, next) => {
    if (
      c.req.path === "/api" &&
      ["GET", "HEAD", "OPTIONS"].includes(c.req.method)
    ) {
      await next();
      return;
    }
    if (!["GET", "HEAD", "OPTIONS"].includes(c.req.method)) {
      c.header("Allow", API_ALLOW);
      return c.json(
        {
          error: {
            code: "method_not_allowed" as const,
            message: "This API is read-only. Use GET, HEAD, or OPTIONS.",
          },
        },
        405,
      );
    }
    return c.json(
      {
        error: {
          code: "not_found" as const,
          message: "The requested API resource does not exist.",
        },
      },
      404,
    );
  });

  app.notFound((c) => {
    if (c.req.path === "/api") {
      if (!["GET", "HEAD", "OPTIONS"].includes(c.req.method)) {
        c.header("Allow", API_ALLOW);
        return c.json(
          {
            error: {
              code: "method_not_allowed" as const,
              message: "This API is read-only. Use GET, HEAD, or OPTIONS.",
            },
          },
          405,
        );
      }
      if (!serveSpa) {
        return c.json(
          {
            error: {
              code: "not_found" as const,
              message: "The API documentation page is unavailable.",
            },
          },
          404,
        );
      }
    }
    return c.notFound();
  });

  app.onError((error, c) => {
    logError(error);
    return c.json(
      {
        error: {
          code: "internal_error" as const,
          message: "The request could not be completed.",
        },
      },
      500,
    );
  });

  if (serveSpa) {
    app.use("/*", serveStatic({ root: staticRoot }));
    app.get("*", serveStatic({ root: staticRoot, path: "index.html" }));
  }

  return app;
}
