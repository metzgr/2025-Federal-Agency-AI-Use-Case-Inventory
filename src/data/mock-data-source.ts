import { shellConfig } from "../config";
import type {
  CatalogFacet,
  CatalogFilterValue,
  CatalogItem,
  CatalogMatch,
  CatalogMatchPage,
  CatalogMatchRequest,
  CatalogPage,
  CatalogRequest,
  ContentBlock,
  ContentProfile,
  DistributionGroup,
  EntityTarget,
  ProfileArticle,
  ProfileNode,
  ProfilePreview,
  ProfileSearchPage,
  ProfileSearchRequest,
  ProfileSearchResult,
  UiShellDataSource,
} from "../types";
import {
  mockCatalogRecords,
  mockProfiles,
  type MockCatalogRecord,
} from "./fixtures";

const MAX_PAGE_SIZE = 100;

const TOPIC_LABELS: Record<string, string> = {
  cities: "Cities",
  craft: "Craft",
  food: "Food",
  nature: "Nature",
  sound: "Sound",
  walking: "Walking",
};

interface FacetDefinition {
  id: string;
  label: string;
  placeholder: string;
  selection: CatalogFacet["selection"];
  optionLabel: (record: MockCatalogRecord, valueId: string) => string;
}

const FACET_DEFINITIONS: FacetDefinition[] = [
  {
    id: "kind",
    label: "Type",
    placeholder: "All types",
    selection: "single",
    optionLabel: (record) => record.item.kindLabel,
  },
  {
    id: "topic",
    label: "Topic",
    placeholder: "All topics",
    selection: "multiple",
    optionLabel: (_record, valueId) => TOPIC_LABELS[valueId] ?? titleCase(valueId),
  },
  {
    id: "publisher",
    label: "Publisher",
    placeholder: "All publishers",
    selection: "single",
    optionLabel: (record) => record.item.sourceLabel,
  },
];

export class UiShellDataError extends Error {
  readonly code: "INVALID_REQUEST" | "NOT_FOUND";

  constructor(
    code: "INVALID_REQUEST" | "NOT_FOUND",
    message: string,
  ) {
    super(message);
    this.name = "UiShellDataError";
    this.code = code;
  }
}

export interface MockDataSourceOptions {
  /** Optional delay used to demonstrate loading and cancellation states. */
  latencyMs?: number;
}

/** Convert a host-system string or numeric key into the shell's ID format. */
export function normalizeSourceId(value: string | number): string {
  if (typeof value === "number" && !Number.isFinite(value)) {
    throw new UiShellDataError("INVALID_REQUEST", "A source ID must be finite.");
  }

  const normalized = String(value).trim();
  if (!normalized) {
    throw new UiShellDataError("INVALID_REQUEST", "A source ID cannot be empty.");
  }
  return normalized;
}

export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase("en-US")
    .replace(/[\p{P}\p{S}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compactQuery(value = ""): string {
  return value.replace(/\s+/g, " ").trim();
}

function titleCase(value: string): string {
  return value
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(" ");
}

function normalizedFilterValues(value: CatalogFilterValue): string[] {
  if (value === undefined) return [];
  const values = Array.isArray(value) ? value : [value];
  return Array.from(
    new Set(values.map((candidate) => candidate.trim()).filter(Boolean)),
  );
}

function recordMatchesFilters(
  record: MockCatalogRecord,
  filters: CatalogRequest["filters"],
  omittedFacetId?: string,
): boolean {
  if (!filters) return true;

  return Object.entries(filters).every(([facetId, rawSelection]) => {
    if (facetId === omittedFacetId) return true;
    const selection = normalizedFilterValues(rawSelection);
    if (selection.length === 0) return true;
    const recordValues = record.filterValues[facetId] ?? [];
    return selection.some((selected) => recordValues.includes(selected));
  });
}

function searchableCatalogText(record: MockCatalogRecord): string {
  const item = record.item;
  return normalizeSearchText(
    [
      item.kindLabel,
      item.title,
      item.subtitle,
      item.description,
      item.eyebrow,
      item.sourceLabel,
      item.byline,
      ...(item.badges?.map((badge) => badge.label) ?? []),
      ...(item.metadata?.flatMap((field) => [field.label, field.value]) ?? []),
      ...record.matches.flatMap((match) => [
        match.label,
        match.title,
        match.excerpt,
        match.matchedField,
      ]),
    ]
      .filter(Boolean)
      .join(" "),
  );
}

function textIncludesQuery(text: string, normalizedQuery: string): boolean {
  if (!normalizedQuery) return true;
  const terms = normalizedQuery.split(" ");
  return terms.every((term) => text.includes(term));
}

function recordMatchesQuery(
  record: MockCatalogRecord,
  normalizedQuery: string,
): boolean {
  return textIncludesQuery(searchableCatalogText(record), normalizedQuery);
}

function catalogMatchText(match: CatalogMatch): string {
  return normalizeSearchText(
    [match.label, match.title, match.excerpt, match.matchedField]
      .filter(Boolean)
      .join(" "),
  );
}

/**
 * Preserve the first occurrence of a match while removing duplicate imports.
 * Both duplicate IDs and semantically identical evidence at the same target
 * collapse to one card.
 */
export function dedupeCatalogMatches(
  matches: CatalogMatch[],
): CatalogMatch[] {
  const seenIds = new Set<string>();
  const seenEvidence = new Set<string>();

  return matches.filter((match) => {
    const evidenceKey = [
      match.target.profileId,
      match.target.nodeId ?? "",
      match.target.articleId ?? "",
      normalizeSearchText(match.title ?? ""),
      normalizeSearchText(match.excerpt),
    ].join("\u0000");

    if (seenIds.has(match.id) || seenEvidence.has(evidenceKey)) return false;
    seenIds.add(match.id);
    seenEvidence.add(evidenceKey);
    return true;
  });
}

function matchesForQuery(
  record: MockCatalogRecord,
  normalizedQuery: string,
): CatalogMatch[] {
  if (!normalizedQuery) return [];
  return dedupeCatalogMatches(
    record.matches.filter((match) =>
      textIncludesQuery(catalogMatchText(match), normalizedQuery),
    ),
  );
}

function safePage(value?: number): number {
  if (value === undefined || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.floor(value));
}

function safePageSize(value: number | undefined, fallback: number): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(MAX_PAGE_SIZE, Math.max(1, Math.floor(value)));
}

function paginate<T>(items: T[], page: number, pageSize: number): T[] {
  const start = page * pageSize;
  return items.slice(start, start + pageSize);
}

function facetOptionLabels(
  definition: FacetDefinition,
): Map<string, string> {
  const labels = new Map<string, string>();
  for (const record of mockCatalogRecords) {
    for (const valueId of record.filterValues[definition.id] ?? []) {
      if (!labels.has(valueId)) {
        labels.set(valueId, definition.optionLabel(record, valueId));
      }
    }
  }
  return labels;
}

function buildFacets(
  queryRecords: MockCatalogRecord[],
  filters: CatalogRequest["filters"],
): CatalogFacet[] {
  return FACET_DEFINITIONS.map((definition) => {
    const candidates = queryRecords.filter((record) =>
      recordMatchesFilters(record, filters, definition.id),
    );
    const labels = facetOptionLabels(definition);
    const options = [...labels.entries()]
      .map(([id, label]) => ({
        id,
        label,
        count: candidates.filter((record) =>
          (record.filterValues[definition.id] ?? []).includes(id),
        ).length,
      }))
      .sort((left, right) => left.label.localeCompare(right.label));

    return {
      id: definition.id,
      label: definition.label,
      placeholder: definition.placeholder,
      selection: definition.selection,
      options,
    };
  });
}

function buildStats(
  queryRecords: MockCatalogRecord[],
  filters: CatalogRequest["filters"],
) {
  const candidates = queryRecords.filter((record) =>
    recordMatchesFilters(record, filters, "kind"),
  );
  const kindFacet = buildFacets(queryRecords, filters).find(
    (facet) => facet.id === "kind",
  );

  return [
    { id: "all", label: "All", count: candidates.length },
    ...(kindFacet?.options.map((option) => ({
      id: option.id,
      label: option.label,
      count: option.count,
      selection: { facetId: "kind", valueId: option.id },
    })) ?? []),
  ];
}

function buildDistributions(
  records: MockCatalogRecord[],
): DistributionGroup[] {
  const byPublisher = new Map<
    string,
    { label: string; count: number }
  >();

  for (const record of records) {
    const current = byPublisher.get(record.distributionId);
    byPublisher.set(record.distributionId, {
      label: record.item.sourceLabel,
      count: (current?.count ?? 0) + 1,
    });
  }

  return [...byPublisher.entries()]
    .map(([id, value]) => ({
      id,
      label: value.label,
      count: value.count,
      selection: { facetId: "publisher", valueId: id },
    }))
    .sort(
      (left, right) =>
        right.count - left.count || left.label.localeCompare(right.label),
    );
}

function sortRecords(
  records: MockCatalogRecord[],
  sort: CatalogRequest["sort"],
): MockCatalogRecord[] {
  if (!sort || sort === "relevance" || sort === "explore") return [...records];
  const direction = sort === "title-desc" ? -1 : 1;
  return [...records].sort(
    (left, right) =>
      left.item.title.localeCompare(right.item.title) * direction,
  );
}

function findNodeById(
  nodes: ProfileNode[],
  nodeId: string | undefined,
): ProfileNode | undefined {
  if (!nodeId) return undefined;
  for (const node of nodes) {
    if (node.id === nodeId) return node;
    const child = findNodeById(node.children ?? [], nodeId);
    if (child) return child;
  }
  return undefined;
}

function findNodeForArticle(
  nodes: ProfileNode[],
  articleId: string,
): ProfileNode | undefined {
  for (const node of nodes) {
    if (node.articleId === articleId) return node;
    const child = findNodeForArticle(node.children ?? [], articleId);
    if (child) return child;
  }
  return undefined;
}

function blockText(block: ContentBlock): string {
  switch (block.type) {
    case "prose":
      return [block.heading, ...block.paragraphs].filter(Boolean).join(" ");
    case "statement":
      return [block.label, block.statement, block.attribution]
        .filter(Boolean)
        .join(" ");
    case "list":
      return [
        block.heading,
        ...block.items.flatMap((item) => [item.title, item.text]),
      ]
        .filter(Boolean)
        .join(" ");
    case "definitions":
      return [
        block.heading,
        ...block.entries.flatMap((entry) => [entry.term, entry.definition]),
      ]
        .filter(Boolean)
        .join(" ");
    case "callout":
      return [block.heading, block.text].filter(Boolean).join(" ");
    case "links":
      return [
        block.heading,
        ...block.links.flatMap((link) => [link.label, link.description]),
      ]
        .filter(Boolean)
        .join(" ");
    case "stats":
      return [
        block.heading,
        ...block.stats.flatMap((stat) => [
          stat.label,
          String(stat.value),
          stat.detail,
        ]),
      ]
        .filter(Boolean)
        .join(" ");
  }
}

function articleText(article: ProfileArticle): string {
  return [
    article.eyebrow,
    article.title,
    article.summary,
    ...article.blocks.map(blockText),
  ]
    .filter(Boolean)
    .join(" ");
}

function excerptFor(text: string, query: string): string {
  const compact = text.replace(/\s+/g, " ").trim();
  const normalizedNeedle = compactQuery(query).toLocaleLowerCase("en-US");
  const matchIndex = compact.toLocaleLowerCase("en-US").indexOf(normalizedNeedle);
  const start = Math.max(0, matchIndex >= 0 ? matchIndex - 55 : 0);
  const end = Math.min(compact.length, start + 180);
  return `${start > 0 ? "…" : ""}${compact.slice(start, end).trim()}${
    end < compact.length ? "…" : ""
  }`;
}

function cloneValue<T>(value: T): T {
  return structuredClone(value);
}

function abortError(): DOMException {
  return new DOMException("The operation was aborted.", "AbortError");
}

function runWithSignal<T>(
  signal: AbortSignal,
  latencyMs: number,
  operation: () => T,
): Promise<T> {
  if (signal.aborted) return Promise.reject(abortError());

  if (latencyMs <= 0) {
    return Promise.resolve().then(() => {
      if (signal.aborted) throw abortError();
      return operation();
    });
  }

  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      globalThis.clearTimeout(timer);
      reject(abortError());
    };
    const timer = globalThis.setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      if (signal.aborted) {
        reject(abortError());
        return;
      }
      try {
        resolve(operation());
      } catch (error) {
        reject(error);
      }
    }, latencyMs);

    signal.addEventListener("abort", onAbort, { once: true });
  });
}

function profileById(profileId: string): ContentProfile {
  const profile = mockProfiles.find((candidate) => candidate.id === profileId);
  if (!profile) {
    throw new UiShellDataError(
      "NOT_FOUND",
      `No mock profile exists for ID "${profileId}".`,
    );
  }
  return profile;
}

function catalogPageFor(request: CatalogRequest): CatalogPage {
  const query = compactQuery(request.query);
  const normalizedQuery = normalizeSearchText(query);
  const queryRecords = mockCatalogRecords.filter((record) =>
    recordMatchesQuery(record, normalizedQuery),
  );
  const filteredRecords = queryRecords.filter((record) =>
    recordMatchesFilters(record, request.filters),
  );
  const sortedRecords = sortRecords(filteredRecords, request.sort);
  const page = safePage(request.page);
  const pageSize = safePageSize(
    request.pageSize,
    shellConfig.catalog.pageSize,
  );
  const matchPageSize = shellConfig.catalog.matchPageSize;
  const recordsOnPage = paginate(sortedRecords, page, pageSize);
  const items: CatalogItem[] = recordsOnPage.map((record) => {
    const matches = matchesForQuery(record, normalizedQuery);
    return {
      ...cloneValue(record.item),
      matchCount: matches.length,
      initialMatches: cloneValue(matches.slice(0, matchPageSize)),
      nextMatchPage: matches.length > 0 ? 1 : 0,
    };
  });

  return {
    query,
    items,
    total: sortedRecords.length,
    page,
    pageSize,
    hasMore: (page + 1) * pageSize < sortedRecords.length,
    facets: buildFacets(queryRecords, request.filters),
    stats: buildStats(queryRecords, request.filters),
    distributions: buildDistributions(filteredRecords),
  };
}

function catalogMatchPageFor(
  request: CatalogMatchRequest,
): CatalogMatchPage {
  const record = mockCatalogRecords.find(
    (candidate) => candidate.item.id === request.itemId,
  );
  if (!record) {
    throw new UiShellDataError(
      "NOT_FOUND",
      `No mock catalog item exists for ID "${request.itemId}".`,
    );
  }

  const query = compactQuery(request.query);
  const page = safePage(request.page);
  const pageSize = safePageSize(
    request.pageSize,
    shellConfig.catalog.matchPageSize,
  );
  const matches = matchesForQuery(record, normalizeSearchText(query));

  return {
    itemId: request.itemId,
    query,
    matches: cloneValue(paginate(matches, page, pageSize)),
    total: matches.length,
    page,
    pageSize,
    hasMore: (page + 1) * pageSize < matches.length,
  };
}

function previewFor(target: EntityTarget): ProfilePreview {
  const profile = profileById(target.profileId);
  const node = findNodeById(profile.outline, target.nodeId);
  const articleId = target.articleId ?? node?.articleId;
  const article = articleId
    ? profile.articles.find((candidate) => candidate.id === articleId)
    : undefined;

  return {
    target: cloneValue(target),
    kindLabel: article?.eyebrow ?? node?.kindLabel ?? profile.kindLabel,
    title: article?.title ?? node?.title ?? node?.label ?? profile.title,
    description:
      article?.summary ??
      (article ? excerptFor(articleText(article), "") : profile.description),
    sourceLabel: profile.sourceLabel,
    byline: profile.byline,
    badges: cloneValue(profile.badges),
    metadata: cloneValue(profile.metadata),
    stats: cloneValue(profile.stats),
  };
}

function profileSearchPageFor(
  request: ProfileSearchRequest,
): ProfileSearchPage {
  const profile = profileById(request.profileId);
  const query = compactQuery(request.query);
  const normalizedQuery = normalizeSearchText(query);
  const page = safePage(request.page);
  const pageSize = safePageSize(request.pageSize, 20);
  const results: ProfileSearchResult[] = [];

  if (normalizedQuery) {
    const profileText = normalizeSearchText(
      [
        profile.kindLabel,
        profile.title,
        profile.subtitle,
        profile.description,
        profile.sourceLabel,
        profile.byline,
      ]
        .filter(Boolean)
        .join(" "),
    );
    if (textIncludesQuery(profileText, normalizedQuery)) {
      results.push({
        id: `${profile.id}:profile`,
        profileId: profile.id,
        title: profile.title,
        excerpt: excerptFor(
          [profile.subtitle, profile.description].filter(Boolean).join(" "),
          query,
        ),
        matchedField: "Profile",
        target: { profileId: profile.id },
      });
    }

    for (const article of profile.articles) {
      const text = articleText(article);
      if (!textIncludesQuery(normalizeSearchText(text), normalizedQuery)) continue;
      const node = article.nodeId
        ? findNodeById(profile.outline, article.nodeId)
        : findNodeForArticle(profile.outline, article.id);
      results.push({
        id: `${profile.id}:${article.id}`,
        profileId: profile.id,
        articleId: article.id,
        nodeId: node?.id,
        title: article.title,
        excerpt: excerptFor(text, query),
        matchedField: "Article",
        target: {
          profileId: profile.id,
          nodeId: node?.id,
          articleId: article.id,
        },
      });
    }

    for (const tab of profile.tabs) {
      if (tab.kind !== "blocks") continue;
      const text = [tab.label, ...tab.blocks.map(blockText)].join(" ");
      if (!textIncludesQuery(normalizeSearchText(text), normalizedQuery)) continue;
      results.push({
        id: `${profile.id}:tab:${tab.id}`,
        profileId: profile.id,
        title: tab.label,
        excerpt: excerptFor(text, query),
        matchedField: "Tab",
        target: { profileId: profile.id, tabId: tab.id },
      });
    }
  }

  const dedupedResults = results.filter(
    (result, index, all) =>
      all.findIndex((candidate) => candidate.id === result.id) === index,
  );

  return {
    profileId: profile.id,
    query,
    results: cloneValue(paginate(dedupedResults, page, pageSize)),
    total: dedupedResults.length,
    page,
    pageSize,
    hasMore: (page + 1) * pageSize < dedupedResults.length,
  };
}

export function createMockDataSource(
  options: MockDataSourceOptions = {},
): UiShellDataSource {
  const latencyMs = Math.max(0, options.latencyMs ?? 0);

  return {
    searchCatalog: (request, signal) =>
      runWithSignal(signal, latencyMs, () => catalogPageFor(request)),
    loadCatalogMatches: (request, signal) =>
      runWithSignal(signal, latencyMs, () => catalogMatchPageFor(request)),
    loadPreview: (target, signal) =>
      runWithSignal(signal, latencyMs, () => previewFor(target)),
    loadProfile: (profileId, signal) =>
      runWithSignal(signal, latencyMs, () =>
        cloneValue(profileById(normalizeSourceId(profileId))),
      ),
    searchProfile: (request, signal) =>
      runWithSignal(signal, latencyMs, () => profileSearchPageFor(request)),
  };
}

export const mockDataSource: UiShellDataSource = createMockDataSource();
