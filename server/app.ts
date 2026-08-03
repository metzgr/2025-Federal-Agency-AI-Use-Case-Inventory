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
    500: {
      description: "The source corpus or API runtime is unavailable.",
      content: jsonContent(ApiErrorSchema),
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
    500: {
      description: "The use-case page could not be produced.",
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
    400: {
      description: "The opaque use-case identifier is malformed.",
      content: jsonContent(ApiErrorSchema),
    },
    404: {
      description: "No record has the supplied opaque identifier.",
      content: jsonContent(ApiErrorSchema),
    },
    500: {
      description: "The use-case record could not be retrieved.",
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
    500: {
      description: "The facet summary could not be produced.",
      content: jsonContent(ApiErrorSchema),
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
    500: {
      description: "The semantic manifest could not be produced.",
      content: jsonContent(ApiErrorSchema),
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
    500: {
      description: "The semantic node page could not be produced.",
      content: jsonContent(ApiErrorSchema),
    },
  },
});

export interface CreateApiAppOptions {
  repository: InventoryRepository;
  staticRoot?: string;
  serveSpa?: boolean;
  publicOrigin?: string;
  logError?: (error: unknown) => void;
}

function normalizedOrigin(value: string, source: string): string {
  const url = new URL(value);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(`${source} must use http: or https:.`);
  }
  return url.origin;
}

function firstForwardedValue(value: string | undefined): string | undefined {
  const first = value?.split(",", 1)[0]?.trim();
  return first || undefined;
}

function resolvePublicOrigin(
  requestUrl: string,
  configuredOrigin: string | undefined,
  forwardedProto: string | undefined,
  forwardedHost: string | undefined,
  host: string | undefined,
): string {
  if (configuredOrigin) {
    return normalizedOrigin(configuredOrigin, "PUBLIC_ORIGIN");
  }

  const protocol = firstForwardedValue(forwardedProto);
  const publicHost = firstForwardedValue(forwardedHost) ?? host?.trim();
  if ((protocol === "http" || protocol === "https") && publicHost) {
    return normalizedOrigin(
      `${protocol}://${publicHost}`,
      "Forwarded request origin",
    );
  }

  return new URL(requestUrl).origin;
}

export function createApiApp({
  repository,
  staticRoot = "./dist",
  serveSpa = true,
  publicOrigin,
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
  app.use("/api/*", async (c, next) => {
    await next();
    if (c.res.status >= 400) {
      c.header("Cache-Control", "no-store");
      c.res.headers.delete("ETag");
    } else if (c.req.path === "/api/health") {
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
  app.use("/api/*", etag());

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
    return c.body(
      buildAgentGuide(
        repository,
        resolvePublicOrigin(
          c.req.url,
          publicOrigin,
          c.req.header("x-forwarded-proto"),
          c.req.header("x-forwarded-host"),
          c.req.header("host"),
        ),
      ),
    );
  });

  app.doc31("/api/openapi.json", {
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

  app.on(["GET", "HEAD"], "/api/", (c) => c.redirect("/api", 308));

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
    return c.text("Not Found", 404);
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
    const staticFiles = serveStatic({ root: staticRoot });
    const spaIndex = serveStatic({ root: staticRoot, path: "index.html" });

    app.use("/*", async (c, next) => {
      if (c.req.method !== "GET" && c.req.method !== "HEAD") {
        await next();
        return;
      }
      return staticFiles(c, next);
    });
    app.on(["GET", "HEAD"], "*", async (c, next) => {
      const path = c.req.path;
      const isKnownClientRoute =
        path === "/" ||
        path === "/catalog" ||
        path === "/api" ||
        path.startsWith("/profiles/");
      const acceptsHtml = c.req.header("Accept")?.includes("text/html") ?? false;
      const looksLikeFile = /\/[^/]+\.[^/]+$/.test(path);

      if (looksLikeFile || (!isKnownClientRoute && !acceptsHtml)) {
        await next();
        return;
      }
      return spaIndex(c, next);
    });
  }

  return app;
}
