import type {
  CatalogPage,
  CatalogSort,
  ContentProfile,
  EntityTarget,
  UiShellDataSource,
} from "../types";

export interface ShellCapabilities {
  catalogMatches: boolean;
  catalogPreview: boolean;
  catalogDistributions: boolean;
  profileSearch: boolean;
}

export interface ResolvedShellCapabilities extends ShellCapabilities {
  catalogExport: boolean;
  profileShare: boolean;
  profileCatalogSearch: boolean;
}

export interface ShellActions {
  onCatalogExport?: (page: CatalogPage) => void | Promise<void>;
  onProfileShare?: (profile: ContentProfile) => void | Promise<void>;
}

export interface ShellConfig {
  brand: {
    name: string;
    shortName: string;
    catalogEyebrow: string;
    catalogTitle: string;
    catalogDescription: string;
  };
  navigation: Array<{
    id: string;
    label: string;
    href: string;
  }>;
  labels: {
    searchPlaceholder: string;
    noResultsTitle: string;
    noResultsDescription: string;
    catalogError: string;
    profileError: string;
    apiDocsError: string;
    retry: string;
  };
  catalog: {
    minimumQueryLength: number;
    searchDebounceMs: number;
    pageSize: number;
    matchPageSize: number;
    defaultSort: CatalogSort;
    sortOptions: Array<{
      value: CatalogSort;
      label: string;
    }>;
  };
  capabilities: ShellCapabilities;
  routes: {
    catalogPath: string;
    profilePath: string;
    apiDocsPath: string;
    catalog: () => string;
    profile: (target: EntityTarget) => string;
    apiDocs: () => string;
  };
  actions: ShellActions;
}

/**
 * Build a stable profile URL without asking a backend to know application
 * routes. Hash keys are emitted in a fixed order for predictable deep links.
 */
export function profileRoute(target: EntityTarget): string {
  const path = `/profiles/${encodeURIComponent(target.profileId)}`;
  const search = new URLSearchParams();
  const hash = new URLSearchParams();

  if (target.previewId) search.set("preview", target.previewId);
  if (target.nodeId) hash.set("node", target.nodeId);
  if (target.articleId) hash.set("article", target.articleId);
  if (target.tabId) hash.set("tab", target.tabId);

  const encodedSearch = search.toString();
  const encodedHash = hash.toString();
  return `${path}${encodedSearch ? `?${encodedSearch}` : ""}${
    encodedHash ? `#${encodedHash}` : ""
  }`;
}

/** Parse the optional selection state from a profile hash. */
export function targetFromProfileHash(
  profileId: string,
  hash: string,
): EntityTarget {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const nodeId = params.get("node") || undefined;
  const articleId = params.get("article") || undefined;
  const tabId = params.get("tab") || undefined;

  return { profileId, nodeId, articleId, tabId };
}

export const shellConfig: ShellConfig = {
  brand: {
    name: "Federal AI Use Case Inventory",
    shortName: "AI Inventory",
    catalogEyebrow: "2025 federal agency reporting",
    catalogTitle: "AI Use Case Catalog",
    catalogDescription:
      "Search 3,611 individually reported AI use cases and 468 affirmative consolidated COTS uses reported by federal agencies.",
  },
  navigation: [
    { id: "catalog", label: "Catalog", href: "/catalog" },
    { id: "api-docs", label: "API", href: "/api" },
  ],
  labels: {
    searchPlaceholder: "Search federal AI use cases",
    noResultsTitle: "No matching records",
    noResultsDescription: "Try a broader search or remove a filter.",
    catalogError: "The catalog could not be loaded.",
    profileError: "This profile could not be loaded.",
    apiDocsError: "The API documentation could not be loaded.",
    retry: "Try again",
  },
  catalog: {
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
  },
  capabilities: {
    catalogMatches: true,
    catalogPreview: true,
    catalogDistributions: true,
    profileSearch: true,
  },
  routes: {
    catalogPath: "/catalog",
    profilePath: "/profiles/:profileId",
    apiDocsPath: "/api",
    catalog: () => "/catalog",
    profile: profileRoute,
    apiDocs: () => "/api",
  },
  actions: {},
};

/**
 * A feature is available only when both product configuration and its adapter
 * method permit it. Actions follow the same rule: no callback means no button.
 */
export function resolveShellCapabilities(
  dataSource: UiShellDataSource,
  config: ShellConfig = shellConfig,
): ResolvedShellCapabilities {
  return {
    catalogMatches:
      config.capabilities.catalogMatches &&
      typeof dataSource.loadCatalogMatches === "function",
    catalogPreview:
      config.capabilities.catalogPreview &&
      typeof dataSource.loadPreview === "function",
    catalogDistributions: config.capabilities.catalogDistributions,
    profileSearch:
      config.capabilities.profileSearch &&
      typeof dataSource.searchProfile === "function",
    profileCatalogSearch:
      config.capabilities.profileSearch &&
      typeof dataSource.searchProfileCatalog === "function",
    catalogExport: typeof config.actions.onCatalogExport === "function",
    profileShare: typeof config.actions.onProfileShare === "function",
  };
}
