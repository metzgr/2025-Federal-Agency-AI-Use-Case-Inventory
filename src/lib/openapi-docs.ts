const HTTP_METHODS = [
  "get",
  "post",
  "put",
  "patch",
  "delete",
  "options",
  "head",
] as const;

export type OpenApiHttpMethod = (typeof HTTP_METHODS)[number];

export interface OpenApiParameter {
  name?: string;
  in?: string;
  description?: string;
  required?: boolean;
  schema?: OpenApiSchemaProperty & {
    default?: unknown;
    maximum?: number;
    minimum?: number;
  };
}

export interface OpenApiResponse {
  description?: string;
}

export interface OpenApiOperation {
  tags?: string[];
  summary?: string;
  description?: string;
  operationId?: string;
  parameters?: OpenApiParameter[];
  responses?: Record<string, OpenApiResponse>;
}

export interface OpenApiSchemaProperty {
  type?: string | string[];
  format?: string;
  description?: string;
  nullable?: boolean;
  enum?: unknown[];
  anyOf?: OpenApiSchemaProperty[];
  oneOf?: OpenApiSchemaProperty[];
  allOf?: OpenApiSchemaProperty[];
  items?: {
    type?: string;
    $ref?: string;
  };
  $ref?: string;
}

export interface OpenApiSchema extends OpenApiSchemaProperty {
  required?: string[];
  properties?: Record<string, OpenApiSchemaProperty>;
  additionalProperties?: boolean | OpenApiSchemaProperty;
}

export interface OpenApiDocument {
  openapi: string;
  info: {
    title: string;
    version: string;
    description?: string;
  };
  servers?: Array<{
    url: string;
    description?: string;
  }>;
  tags?: Array<{
    name: string;
    description?: string;
  }>;
  paths: Record<string, Partial<Record<OpenApiHttpMethod, OpenApiOperation>>>;
  components?: {
    schemas?: Record<string, OpenApiSchema>;
  };
}

export interface OpenApiEndpoint extends OpenApiOperation {
  id: string;
  method: OpenApiHttpMethod;
  path: string;
  tag: string;
}

export interface OpenApiEndpointGroup {
  name: string;
  description?: string;
  endpoints: OpenApiEndpoint[];
}

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function parseOpenApiDocument(value: unknown): OpenApiDocument {
  if (!isObject(value)) {
    throw new Error("The OpenAPI response was not an object.");
  }

  const info = value.info;
  const paths = value.paths;
  if (
    typeof value.openapi !== "string" ||
    !value.openapi.startsWith("3.") ||
    !isObject(info) ||
    typeof info.title !== "string" ||
    typeof info.version !== "string" ||
    !isObject(paths)
  ) {
    throw new Error("The OpenAPI response is missing required fields.");
  }

  return value as unknown as OpenApiDocument;
}

export function openApiEndpoints(
  document: OpenApiDocument,
): OpenApiEndpoint[] {
  return Object.entries(document.paths).flatMap(([path, pathItem]) =>
    HTTP_METHODS.flatMap((method) => {
      const rawOperation = pathItem[method] as unknown;
      if (!isObject(rawOperation)) return [];
      const operation = rawOperation as unknown as OpenApiOperation;
      const tag = operation.tags?.find(Boolean) || "Other";
      return [
        {
          ...operation,
          id: operation.operationId || `${method}:${path}`,
          method,
          path,
          tag,
        },
      ];
    }),
  );
}

export function groupOpenApiEndpoints(
  document: OpenApiDocument,
  endpoints = openApiEndpoints(document),
): OpenApiEndpointGroup[] {
  const descriptions = new Map(
    document.tags?.map((tag) => [tag.name, tag.description]) ?? [],
  );
  const groups = new Map<string, OpenApiEndpoint[]>();

  for (const endpoint of endpoints) {
    groups.set(endpoint.tag, [...(groups.get(endpoint.tag) ?? []), endpoint]);
  }

  const declaredOrder = document.tags?.map((tag) => tag.name) ?? [];
  const names = [
    ...declaredOrder.filter((name) => groups.has(name)),
    ...[...groups.keys()]
      .filter((name) => !declaredOrder.includes(name))
      .sort((left, right) => left.localeCompare(right)),
  ];

  return names.map((name) => ({
    name,
    description: descriptions.get(name),
    endpoints: groups.get(name) ?? [],
  }));
}

export function endpointMatchesQuery(
  endpoint: OpenApiEndpoint,
  query: string,
): boolean {
  const terms = query
    .trim()
    .toLocaleLowerCase("en-US")
    .split(/\s+/)
    .filter(Boolean);
  if (terms.length === 0) return true;

  const text = [
    endpoint.method,
    endpoint.path,
    endpoint.tag,
    endpoint.summary,
    endpoint.description,
    endpoint.operationId,
    ...(endpoint.parameters?.flatMap((parameter) => [
      parameter.name,
      parameter.description,
    ]) ?? []),
  ]
    .filter(Boolean)
    .join(" ")
    .toLocaleLowerCase("en-US");

  return terms.every((term) => text.includes(term));
}

export function openApiServerPath(document: OpenApiDocument): string {
  return document.servers?.find((server) => server.url.trim())?.url.trim() || "/api/v1";
}

export function endpointRequestUrl(
  document: OpenApiDocument,
  endpoint: OpenApiEndpoint,
  origin: string,
): string {
  const serverPath = openApiServerPath(document);
  const serverUrl = new URL(
    serverPath.endsWith("/") ? serverPath : `${serverPath}/`,
    `${origin}/`,
  );
  const endpointPath = endpoint.path.startsWith("/")
    ? endpoint.path
    : `/${endpoint.path}`;
  const serverPathname = serverUrl.pathname.replace(/\/$/, "");

  if (
    endpointPath === serverPathname ||
    endpointPath.startsWith(`${serverPathname}/`)
  ) {
    return new URL(endpointPath, `${origin}/`).toString();
  }

  return new URL(endpointPath.replace(/^\//, ""), serverUrl).toString();
}

export function openApiPropertyType(property: OpenApiSchemaProperty): string {
  if (property.$ref) {
    const parts = property.$ref.split("/");
    return parts[parts.length - 1] || "object";
  }
  const variants = property.anyOf ?? property.oneOf ?? property.allOf;
  if (variants && variants.length > 0) {
    return Array.from(new Set(variants.map(openApiPropertyType))).join(" | ");
  }
  if (property.type === "array") {
    const itemReferenceParts = property.items?.$ref?.split("/");
    const itemType = itemReferenceParts
      ? itemReferenceParts[itemReferenceParts.length - 1]
      : property.items?.type;
    return `${itemType || "value"}[]`;
  }
  const type = Array.isArray(property.type)
    ? property.type.join(" | ")
    : property.type;
  return [type || "value", property.format]
    .filter(Boolean)
    .join(" · ");
}
