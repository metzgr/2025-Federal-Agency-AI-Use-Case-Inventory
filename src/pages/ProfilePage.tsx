import {
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArrowLeftIcon,
  DownloadIcon,
  LayoutGridIcon,
  LinkIcon,
  LoaderCircleIcon,
  PlusIcon,
  RotateCcwIcon,
} from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";

import { CatalogCard } from "@/components/catalog/CatalogCard";
import { CatalogEmptyState } from "@/components/catalog/CatalogEmptyState";
import { CatalogStatTiles } from "@/components/catalog/CatalogStatTiles";
import { PreviewSheet } from "@/components/catalog/PreviewSheet";
import { useCatalogPreview } from "@/components/catalog/useCatalogPreview";
import { ArticleContent, ContentBlocks, SourceLinks } from "@/components/profile/ArticleContent";
import { ProfileOutline } from "@/components/profile/ProfileOutline";
import { DisplayFieldValue } from "@/components/shell/DisplayFieldValue";
import { SearchField } from "@/components/shell/SearchField";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { shellConfig, targetFromProfileHash } from "@/config";
import {
  useShellCapabilities,
  useUiShellDataSource,
} from "@/data/data-source-provider";
import { badgeToneClass, displayTitle, safeContentHref } from "@/lib/content-display";
import { targetHref } from "@/lib/routes";
import { cn } from "@/lib/utils";
import type {
  CatalogItem,
  CatalogPage,
  CatalogStatFilter,
  ContentProfile,
  ProfileArticle,
  ProfileNode,
  ProfileSearchPage,
  ProfileSearchResult,
  ProfileTab,
  UiShellDataSource,
} from "@/types";

function articleIdForNode(nodes: ProfileNode[], nodeId?: string): string | undefined {
  if (!nodeId) return undefined;
  for (const node of nodes) {
    if (node.id === nodeId) return node.articleId;
    const nested = articleIdForNode(node.children || [], nodeId);
    if (nested) return nested;
  }
  return undefined;
}

function nodeForId(nodes: ProfileNode[], nodeId?: string): ProfileNode | undefined {
  if (!nodeId) return undefined;
  for (const node of nodes) {
    if (node.id === nodeId) return node;
    const nested = nodeForId(node.children || [], nodeId);
    if (nested) return nested;
  }
  return undefined;
}

/**
 * Chromium can leave a hover-only WebKit scrollbar thumb in its previous
 * paint state. Toggling overflow for one frame repaints it without moving the
 * user's place in the profile rail.
 */
function repaintHoverScrollbar(event: ReactMouseEvent<HTMLElement>) {
  const pane = event.currentTarget;
  const { scrollTop } = pane;
  pane.style.overflowY = "hidden";
  pane.ownerDocument.defaultView?.requestAnimationFrame(() => {
    pane.style.overflowY = "";
    pane.scrollTop = scrollTop;
  });
}

const fallbackArticlesTab: ProfileTab = {
  id: "shell-content",
  label: "Content",
  kind: "articles",
};

function tabsForProfile(profile: ContentProfile): ProfileTab[] {
  if (profile.tabs.length > 0) return profile.tabs;
  return profile.articles.length > 0 ? [fallbackArticlesTab] : [];
}

function articlesTabFor(tabs: ProfileTab[], articleId?: string): ProfileTab | undefined {
  if (!articleId) return undefined;
  return tabs.find(
    (tab) => tab.kind === "articles" && (!tab.articleIds || tab.articleIds.includes(articleId)),
  );
}

function articleForSelection(
  profile: ContentProfile,
  tab: ProfileTab | undefined,
  articleId?: string,
): ProfileArticle | undefined {
  if (!tab || tab.kind !== "articles") return undefined;
  const allowed = tab.articleIds ? new Set(tab.articleIds) : null;
  const requested = profile.articles.find(
    (article) => article.id === articleId && (!allowed || allowed.has(article.id)),
  );
  if (requested) return requested;
  const fallback = profile.articles.find(
    (article) => article.id === profile.defaultArticleId && (!allowed || allowed.has(article.id)),
  );
  return fallback || profile.articles.find((article) => !allowed || allowed.has(article.id));
}

function uniqueSortedCatalogItems(items: CatalogItem[]): CatalogItem[] {
  const uniqueItems = new Map<string, CatalogItem>();
  for (const item of items) {
    if (!uniqueItems.has(item.id)) uniqueItems.set(item.id, item);
  }
  return [...uniqueItems.values()].sort(
    (left, right) =>
      left.title.localeCompare(right.title) || left.id.localeCompare(right.id),
  );
}

function allAgencyRelatedItems(profile: ContentProfile): CatalogItem[] {
  return uniqueSortedCatalogItems(
    profile.articles.flatMap((article) => article.relatedItems || []),
  );
}

const AGENCY_STAGE_STATS = [
  { id: "pilot", label: "Pilot" },
  { id: "pre-deployment", label: "Pre-deployment" },
  { id: "deployed", label: "Deployed" },
  { id: "retired", label: "Retired" },
] as const;

function normalizedFilterValue(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase("en-US")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function itemMetadataValue(item: CatalogItem, label: string): string | undefined {
  const normalizedLabel = label.toLocaleLowerCase("en-US");
  return item.metadata?.find(
    (field) => field.label.toLocaleLowerCase("en-US") === normalizedLabel,
  )?.value;
}

function agencyItemStage(item: CatalogItem): string | undefined {
  const facetStage = item.filterValues?.stage?.[0];
  if (facetStage) return facetStage;
  const stage = itemMetadataValue(item, "Development stage");
  return stage ? normalizedFilterValue(stage) : undefined;
}

function agencyItemIsHighImpact(item: CatalogItem): boolean {
  return (
    item.filterValues?.impact?.includes("high-impact") === true ||
    itemMetadataValue(item, "Impact designation") === "High-impact" ||
    item.badges?.some((badge) => badge.label === "High-impact") === true
  );
}

const DOWNLOAD_IDENTITY_LABELS = new Set([
  "agency",
  "agency abbreviation",
  "bureau or component",
  "product or service",
  "use case name",
]);

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function downloadFilename(serviceLabel: string): string {
  const token = serviceLabel
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("en-US")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "service";
  return `2025-federal-ai-use-cases-${token}.csv`;
}

function downloadRelatedUseCases(
  items: CatalogItem[],
  serviceLabel: string,
): void {
  const metadataLabels: string[] = [];
  const seenLabels = new Set<string>();
  for (const item of items) {
    for (const field of item.metadata || []) {
      const normalized = field.label.trim().toLocaleLowerCase("en-US");
      if (DOWNLOAD_IDENTITY_LABELS.has(normalized) || seenLabels.has(normalized)) {
        continue;
      }
      seenLabels.add(normalized);
      metadataLabels.push(field.label);
    }
  }

  const header = [
    "Catalog record ID",
    "Reporting type",
    "Use case name",
    "Agency",
    "Service",
    ...metadataLabels,
  ];
  const rows = items.map((item) => {
    const metadata = new Map(
      (item.metadata || []).map((field) => [
        field.label.trim().toLocaleLowerCase("en-US"),
        field.value,
      ]),
    );
    return [
      item.id,
      item.kindLabel,
      item.title,
      item.sourceLabel,
      item.byline || serviceLabel,
      ...metadataLabels.map(
        (label) => metadata.get(label.toLocaleLowerCase("en-US")) || "",
      ),
    ];
  });
  const csv = [header, ...rows]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n");
  const url = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8" }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = downloadFilename(serviceLabel);
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function ProfileSearch({
  profileId,
  query,
  onQueryChange,
  placeholder = "Search this profile",
  catalogMode = false,
}: {
  profileId: string;
  query: string;
  onQueryChange: (value: string) => void;
  placeholder?: string;
  catalogMode?: boolean;
}) {
  const dataSource = useUiShellDataSource();
  const inputRef = useRef<HTMLInputElement>(null);
  const [results, setResults] = useState<ProfileSearchResult[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const normalized = query.trim().replace(/\s+/g, " ");
  const searching =
    !catalogMode &&
    normalized.length >= shellConfig.catalog.minimumQueryLength;

  useEffect(() => {
    if (!searching || !dataSource.searchProfile) {
      setResults([]);
      setPage(0);
      setHasMore(false);
      setLoading(false);
      setError(null);
      return;
    }
    const controller = new AbortController();
    if (page === 0) {
      setResults([]);
      setHasMore(false);
    }
    setLoading(true);
    setError(null);
    const searchProfile = dataSource.searchProfile;
    const timer = window.setTimeout(() => {
      void searchProfile(
          { profileId, query: normalized, page, pageSize: 10 },
          controller.signal,
        )
        .then((response: ProfileSearchPage) => {
          setResults((current) => (page === 0 ? response.results : [...current, ...response.results]));
          setHasMore(response.hasMore);
        })
        .catch((requestError: unknown) => {
          if ((requestError as { name?: string }).name !== "AbortError") {
            setError("Search could not be completed.");
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, shellConfig.catalog.searchDebounceMs);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [dataSource, normalized, page, profileId, retryKey, searching]);

  return (
    <div
      data-profile-search-mode={catalogMode ? "catalog" : "content"}
      className="min-w-0 flex-1"
    >
      <SearchField
        inputRef={inputRef}
        value={query}
        onValueChange={(value) => {
          setResults([]);
          setHasMore(false);
          setError(null);
          onQueryChange(value);
          setPage(0);
        }}
        placeholder={placeholder}
        label="Search this profile"
      />
      {searching ? (
        <div
          data-profile-search-results=""
          role="region"
          aria-label="Profile search results"
          className="absolute inset-x-0 top-full z-30 max-h-[min(24rem,calc(100dvh-8rem))] overflow-y-auto overscroll-contain border-b bg-background shadow-sm [scrollbar-gutter:stable]"
        >
          <div className="mx-auto max-w-3xl px-6 py-4 sm:px-10">
            <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
              {loading
                ? "Searching this profile"
                : error
                  ? ""
                  : `${results.length.toLocaleString()} profile ${results.length === 1 ? "match" : "matches"} found`}
            </p>
            {loading && results.length === 0 ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <LoaderCircleIcon className="size-4 animate-spin" aria-hidden="true" />
                Searching
              </p>
            ) : error ? (
              <div className="flex items-center justify-between gap-3" role="alert">
                <p className="text-sm text-muted-foreground">{error}</p>
                <Button variant="ghost" size="sm" onClick={() => setRetryKey((value) => value + 1)}>
                  Retry
                </Button>
              </div>
            ) : results.length === 0 ? (
              <p className="text-sm text-muted-foreground">No profile matches found.</p>
            ) : (
              <div className="flex flex-col gap-2">
                <p className="font-cond text-xs font-semibold uppercase tracking-[0.02em] text-muted-foreground">
                  Profile matches
                </p>
                {results.map((result) => (
                  <Link
                    key={result.id}
                    to={targetHref(result.target)}
                    className="rounded-md px-3 py-2 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={() => {
                      onQueryChange("");
                      window.requestAnimationFrame(() => inputRef.current?.focus());
                    }}
                  >
                    <span className="block text-sm font-medium">{result.title}</span>
                    <span className="mt-0.5 line-clamp-2 block text-xs leading-5 text-muted-foreground">
                      {result.excerpt}
                    </span>
                  </Link>
                ))}
                {hasMore ? (
                  <Button variant="ghost" size="sm" disabled={loading} onClick={() => setPage((value) => value + 1)}>
                    More results
                  </Button>
                ) : null}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ProfileSidebar({
  profile,
  selectedNodeId,
  selectedTabId,
  agencyMode = false,
}: {
  profile: ContentProfile;
  selectedNodeId?: string;
  selectedTabId?: string;
  agencyMode?: boolean;
}) {
  const navigate = useNavigate();
  const imageSrc = safeContentHref(profile.imageUrl);
  return (
    <div className="flex flex-col gap-6 px-3 py-4 sm:p-6 xl:pr-4">
      <div className="flex items-center gap-2">
        <Button variant="outline" size="icon" asChild aria-label="Open catalog">
          <Link to={shellConfig.routes.catalog()}>
            <LayoutGridIcon />
          </Link>
        </Button>
        <Button variant="outline" onClick={() => navigate(-1)}>
          <ArrowLeftIcon data-icon="inline-start" />
          Back
        </Button>
      </div>

      <Card className="border-transparent bg-muted/60 shadow-none">
        {agencyMode ? (
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-2">
                <h1
                  data-profile-page-heading=""
                  tabIndex={-1}
                  className="font-manuka text-4xl font-bold leading-[1.1] tracking-normal outline-none"
                >
                  {displayTitle(profile.title)}
                </h1>
                {profile.subtitle ? (
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-cond text-xs font-semibold uppercase tracking-[0.02em] text-muted-foreground">
                    <span>{profile.subtitle}</span>
                  </p>
                ) : null}
              </div>
            </div>
          </CardHeader>
        ) : (
          <>
            <CardHeader className="gap-3">
              {profile.eyebrow ? (
                <p className="font-cond text-xs font-semibold uppercase tracking-[0.02em] text-muted-foreground">
                  {profile.eyebrow}
                </p>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline">{profile.kindLabel}</Badge>
                {(profile.badges || []).filter(
                  (badge) => badge.label.toLocaleLowerCase() !== profile.kindLabel.toLocaleLowerCase(),
                ).map((badge) => (
                  <Badge key={badge.id} variant="secondary" className={badgeToneClass(badge.tone)}>
                    {badge.label}
                  </Badge>
                ))}
              </div>
              <h1
                data-profile-page-heading=""
                tabIndex={-1}
                className="font-manuka text-4xl font-semibold leading-[1.05] tracking-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {displayTitle(profile.title)}
              </h1>
              {profile.subtitle ? <CardDescription className="text-sm leading-5">{profile.subtitle}</CardDescription> : null}
              {profile.sourceLabel || profile.byline ? (
                <p className="text-xs text-muted-foreground">
                  {[profile.sourceLabel, profile.byline].filter(Boolean).join(" · ")}
                </p>
              ) : null}
            </CardHeader>
            {imageSrc ? (
              <img
                src={imageSrc}
                alt={profile.imageAlt || ""}
                width={1200}
                height={800}
                loading="lazy"
                className="aspect-[3/2] w-full object-cover"
              />
            ) : null}
            <CardContent className="flex flex-col gap-5">
              {profile.description ? (
                <p className="font-serif text-base italic leading-7 text-foreground/75">{profile.description}</p>
              ) : null}
              {profile.stats?.length ? (
                <dl className="grid grid-cols-2 gap-4">
                  {profile.stats.map((stat) => (
                    <div key={stat.id}>
                      <dt className="font-cond text-[11px] font-semibold uppercase tracking-[0.02em] text-muted-foreground">
                        {stat.label}
                      </dt>
                      <dd className="mt-1 font-manuka text-3xl font-bold">{stat.value}</dd>
                      {stat.detail ? <dd className="mt-1 text-xs text-muted-foreground">{stat.detail}</dd> : null}
                    </div>
                  ))}
                </dl>
              ) : null}
              {profile.metadata?.length ? (
                <>
                  <Separator />
                  <dl className="flex flex-col gap-2">
                    {profile.metadata.map((field) => (
                      <div key={field.id} className="flex items-start justify-between gap-4 text-xs">
                        <dt className="text-muted-foreground">{field.label}</dt>
                        <dd className="text-right text-foreground">
                          <DisplayFieldValue field={field} />
                        </dd>
                      </div>
                    ))}
                  </dl>
                </>
              ) : null}
            </CardContent>
          </>
        )}
      </Card>

      <div
        data-profile-sidebar-details=""
        className="hidden flex-col gap-6 xl:flex"
      >
        <ProfileOutline
          nodes={profile.outline}
          profileId={profile.id}
          selectedNodeId={selectedNodeId}
          tabId={selectedTabId}
          ariaLabel={agencyMode ? "Agency catalog filters" : undefined}
          grouped={agencyMode}
        />
        <SourceLinks sources={profile.sources || []} />
      </div>
    </div>
  );
}

function ProfileContext({
  profile,
  selectedArticle,
  selectedNodeId,
  selectedTab,
  scrolled,
}: {
  profile: ContentProfile;
  selectedArticle?: ProfileArticle;
  selectedNodeId?: string;
  selectedTab?: ProfileTab;
  scrolled: boolean;
}) {
  const selectedNode = nodeForId(profile.outline, selectedNodeId);
  const contextLabel =
    selectedNode?.kindLabel || selectedArticle?.eyebrow || selectedTab?.label;
  const activeTitle = selectedArticle?.title || selectedNode?.label;

  if (!contextLabel && !activeTitle) return null;

  return (
    <nav
      data-profile-context=""
      aria-label="Current profile location"
      className="flex min-w-0 items-center gap-2 px-3 text-xs text-muted-foreground sm:px-6"
    >
      <span>{profile.kindLabel}</span>
      {contextLabel ? (
        <>
          <span aria-hidden="true">/</span>
          <span className="shrink-0 font-medium text-foreground">
            {contextLabel}
          </span>
        </>
      ) : null}
      {activeTitle ? (
        <span
          data-profile-context-title=""
          aria-hidden={!scrolled}
          className={cn(
            "min-w-0 truncate font-semibold text-foreground transition-opacity duration-300",
            scrolled ? "opacity-100" : "opacity-0",
          )}
        >
          {activeTitle}
        </span>
      ) : null}
    </nav>
  );
}

function RelatedUseCasesPanel({
  items,
  serviceLabel,
  controls,
  resetKey,
  emptyMessage = "No related use cases are available for this service.",
  dataSource,
  onOpenPreview,
  animateEntrance = false,
  query = "",
  searching = false,
  page,
  pageSize,
  total,
  hasMore: remoteHasMore = false,
  loading = false,
  error,
  onRetry,
  onPageChange,
}: {
  items: CatalogItem[];
  serviceLabel: string;
  controls?: ReactNode;
  resetKey: string;
  emptyMessage?: string;
  dataSource: UiShellDataSource;
  animateEntrance?: boolean;
  onOpenPreview?: (
    item: CatalogItem,
    trigger?: HTMLElement,
  ) => void;
  query?: string;
  searching?: boolean;
  page?: number;
  pageSize?: number;
  total?: number;
  hasMore?: boolean;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onPageChange?: (page: number) => void;
}) {
  const [pagination, setPagination] = useState({
    resetKey,
    visibleCount: shellConfig.catalog.pageSize,
  });
  const externallyPaginated =
    searching && page !== undefined && typeof onPageChange === "function";
  const visibleCount =
    pagination.resetKey === resetKey
      ? pagination.visibleCount
      : shellConfig.catalog.pageSize;
  const visibleItems = externallyPaginated
    ? items
    : items.slice(0, visibleCount);
  const hasMore = !externallyPaginated && visibleItems.length < items.length;
  const totalPages =
    externallyPaginated && total !== undefined && pageSize
      ? Math.max(1, Math.ceil(total / pageSize))
      : undefined;

  return (
    <div
      data-profile-content-focus=""
      data-agency-related-catalog=""
      tabIndex={-1}
      aria-busy={loading}
      className={cn(
        "mx-auto flex w-full max-w-[1500px] flex-col gap-6 px-6 py-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-10 sm:py-8",
        animateEntrance && "rise-in",
      )}
    >
      {controls}
      {loading && items.length === 0 ? (
        <div
          className="flex min-h-48 items-center justify-center gap-2 text-sm text-muted-foreground"
          role="status"
        >
          <LoaderCircleIcon className="size-4 animate-spin" aria-hidden="true" />
          Searching
        </div>
      ) : error && items.length === 0 ? (
        <div
          className="flex min-h-48 flex-col items-center justify-center gap-3 text-center"
          role="alert"
        >
          <p className="text-sm text-muted-foreground">{error}</p>
          {onRetry ? (
            <Button variant="outline" size="sm" onClick={onRetry}>
              {shellConfig.labels.retry}
            </Button>
          ) : null}
        </div>
      ) : items.length > 0 ? (
        <section
          aria-label={`Use cases related to ${serviceLabel}`}
          className={cn(
            searching
              ? "columns-1 gap-4 md:columns-2 2xl:columns-3 [&>*]:mb-6 [&>*]:break-inside-avoid"
              : "grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3",
          )}
        >
          {visibleItems.map((item) => (
            <CatalogCard
              key={item.id}
              item={item}
              query={query}
              searching={searching}
              layout="cards"
              dataSource={dataSource}
              matchPageSize={shellConfig.catalog.matchPageSize}
              onOpenPreview={onOpenPreview}
              footerAction={searching ? "profile" : "hidden"}
            />
          ))}
        </section>
      ) : (
        <CatalogEmptyState message={emptyMessage} />
      )}
      {error && items.length > 0 ? (
        <div
          className="flex items-center justify-center gap-3 text-sm text-muted-foreground"
          role="alert"
        >
          <span>{error}</span>
          {onRetry ? (
            <Button variant="ghost" size="sm" onClick={onRetry}>
              {shellConfig.labels.retry}
            </Button>
          ) : null}
        </div>
      ) : null}
      {hasMore ? (
        <div className="mt-2 flex justify-center">
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              setPagination({
                resetKey,
                visibleCount: visibleCount + shellConfig.catalog.pageSize,
              })
            }
          >
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            Show more
          </Button>
        </div>
      ) : null}
      {externallyPaginated &&
      page !== undefined &&
      (page > 0 || remoteHasMore || (totalPages !== undefined && totalPages > 1)) ? (
        <nav
          className="mt-2 flex items-center justify-center gap-3"
          aria-label="Profile search pages"
        >
          <Button
            variant="outline"
            size="sm"
            disabled={loading || page === 0}
            onClick={() => onPageChange?.(Math.max(0, page - 1))}
          >
            Previous
          </Button>
          <span className="min-w-24 text-center text-xs text-muted-foreground">
            Page {page + 1}
            {totalPages === undefined ? "" : ` of ${totalPages}`}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={loading || !remoteHasMore}
            onClick={() => onPageChange?.(page + 1)}
          >
            Next
          </Button>
        </nav>
      ) : null}
    </div>
  );
}

function AgencyCatalogControls({
  stats,
  activeId,
  total,
  highImpactOnly,
  highImpactAvailable,
  onSelectStat,
  onHighImpactChange,
  loading = false,
}: {
  stats: CatalogStatFilter[];
  activeId: string;
  total?: number;
  highImpactOnly: boolean;
  highImpactAvailable: boolean;
  onSelectStat: (stat: CatalogStatFilter) => void;
  onHighImpactChange: (checked: boolean) => void;
  loading?: boolean;
}) {
  return (
    <div data-agency-catalog-summary="" className="flex flex-col gap-6">
      <CatalogStatTiles
        stats={stats}
        activeId={activeId}
        onSelect={onSelectStat}
      />
      <div className="flex flex-col gap-2">
        <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <span
            className="text-xs font-normal text-muted-foreground"
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            {loading && total === undefined
              ? "Searching…"
              : `${(total ?? 0).toLocaleString()} ${total === 1 ? "result" : "results"}`}
          </span>
          <label
            data-disabled={!highImpactAvailable ? "" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-2 text-xs font-medium",
              highImpactAvailable
                ? "cursor-pointer text-foreground"
                : "cursor-not-allowed text-muted-foreground",
            )}
          >
            <span>High-impact</span>
            <Switch
              size="sm"
              checked={highImpactOnly}
              disabled={!highImpactAvailable}
              onCheckedChange={onHighImpactChange}
              aria-label="High-impact only"
            />
          </label>
        </header>
        <Separator className="h-[3px] bg-foreground" />
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const { profileId = "" } = useParams<{ profileId: string }>();
  const dataSource = useUiShellDataSource();
  const capabilities = useShellCapabilities();
  const location = useLocation();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<ContentProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [profileQuery, setProfileQuery] = useState("");
  const [profileCatalog, setProfileCatalog] = useState<CatalogPage | null>(null);
  const [profileCatalogPage, setProfileCatalogPage] = useState(0);
  const [profileCatalogLoading, setProfileCatalogLoading] = useState(false);
  const [profileCatalogError, setProfileCatalogError] = useState<string | null>(
    null,
  );
  const [profileCatalogRetryKey, setProfileCatalogRetryKey] = useState(0);
  const [agencyStageId, setAgencyStageId] = useState<string>();
  const [agencyHighImpactOnly, setAgencyHighImpactOnly] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [contentScrolled, setContentScrolled] = useState(false);
  const [profileEntrance, setProfileEntrance] = useState<{
    profileId: string;
    selectionKey: string;
    consumed: boolean;
  }>();
  const contentPaneRef = useRef<HTMLDivElement>(null);
  const focusedProfileIdRef = useRef<string>();
  const pendingPreviewIdRef = useRef<string>();
  const catalogPreview = useCatalogPreview(dataSource);
  const requestedPreviewId = useMemo(
    () =>
      new URLSearchParams(location.search).get("preview")?.trim() || undefined,
    [location.search],
  );
  const updateProfilePreviewUrl = useCallback(
    (previewId?: string, replace = false) => {
      const search = new URLSearchParams(location.search);
      if (previewId) search.set("preview", previewId);
      else search.delete("preview");
      const encodedSearch = search.toString();
      navigate(
        {
          pathname: location.pathname,
          search: encodedSearch ? `?${encodedSearch}` : "",
          hash: location.hash,
        },
        { replace },
      );
    },
    [location.hash, location.pathname, location.search, navigate],
  );
  const openProfilePreview = useCallback(
    (item: CatalogItem, trigger?: HTMLElement) => {
      pendingPreviewIdRef.current = item.id;
      catalogPreview.open(item, trigger);
      const sourceTarget = item.sourceTarget;
      const currentProfileId = profile?.id;
      if (currentProfileId && sourceTarget?.profileId === currentProfileId) {
        const currentTarget = targetFromProfileHash(
          currentProfileId,
          location.hash,
        );
        if (currentTarget.articleId === sourceTarget.articleId) {
          updateProfilePreviewUrl(item.id, true);
          return;
        }
        navigate(
          shellConfig.routes.profile({
            ...sourceTarget,
            previewId: item.id,
          }),
        );
        return;
      }
      updateProfilePreviewUrl(item.id);
    },
    [
      catalogPreview.open,
      location.hash,
      navigate,
      profile?.id,
      updateProfilePreviewUrl,
    ],
  );
  const closeProfilePreview = useCallback(() => {
    pendingPreviewIdRef.current = undefined;
    updateProfilePreviewUrl(undefined, true);
  }, [updateProfilePreviewUrl]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0 });
    setProfileQuery("");
    setProfileCatalog(null);
    setProfileCatalogPage(0);
    setProfileCatalogLoading(false);
    setProfileCatalogError(null);
    setAgencyStageId(undefined);
    setAgencyHighImpactOnly(false);
  }, [profileId]);

  useEffect(() => {
    document.title = profile
      ? `${displayTitle(profile.title)} · ${shellConfig.brand.name}`
      : `Profile · ${shellConfig.brand.name}`;
  }, [profile]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setProfile(null);
    setProfileEntrance(undefined);
    void dataSource
      .loadProfile(profileId, controller.signal)
      .then((nextProfile) => {
        if (nextProfile.redirectTarget) {
          navigate(shellConfig.routes.profile(nextProfile.redirectTarget), {
            replace: true,
          });
          return;
        }
        setProfile(nextProfile);
      })
      .catch((requestError: unknown) => {
        if ((requestError as { name?: string }).name !== "AbortError") setError(shellConfig.labels.profileError);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [dataSource, navigate, profileId, retryKey]);

  const hashTarget = targetFromProfileHash(profileId, location.hash);
  const nodeArticleId = profile ? articleIdForNode(profile.outline, hashTarget.nodeId) : undefined;
  const hashArticleId = profile?.articles.some(
    (article) => article.id === hashTarget.articleId,
  )
    ? hashTarget.articleId
    : undefined;
  const requestedArticleId = hashArticleId || nodeArticleId || hashTarget.articleId;
  const availableTabs = profile ? tabsForProfile(profile) : [];
  const isAgencyProfile = Boolean(
    profile?.articles.some((article) => article.relatedItems !== undefined),
  );
  const isAgencyHome = isAgencyProfile && !hashArticleId && !nodeArticleId;
  const selectedTab = profile
    ? availableTabs.find((tab) => tab.id === hashTarget.tabId) ||
      articlesTabFor(availableTabs, requestedArticleId) ||
      availableTabs.find((tab) => tab.id === profile.defaultTabId) ||
      availableTabs[0]
    : undefined;
  const resolvedArticle = profile
    ? articleForSelection(profile, selectedTab, requestedArticleId)
    : undefined;
  const selectedArticle = isAgencyHome ? undefined : resolvedArticle;
  const selectedNodeId = isAgencyProfile
    ? selectedArticle?.nodeId
    : selectedArticle?.nodeId || hashTarget.nodeId;
  const selectedNode = profile ? nodeForId(profile.outline, selectedNodeId) : undefined;
  const selectedServiceLabel = selectedNode?.label || selectedArticle?.title || "Use cases";
  const normalizedProfileQuery = profileQuery.trim().replace(/\s+/g, " ");
  const profileCatalogSearching = Boolean(
    isAgencyProfile &&
      capabilities.profileCatalogSearch &&
      normalizedProfileQuery.length >= shellConfig.catalog.minimumQueryLength,
  );
  const profileSearchAvailable = isAgencyProfile
    ? capabilities.profileCatalogSearch || capabilities.profileSearch
    : capabilities.profileSearch;
  const selectionKey = [
    selectedTab?.id || "",
    selectedArticle?.id || "",
    selectedNodeId || "",
  ].join(":");

  const changeProfileQuery = useCallback((value: string) => {
    setProfileQuery(value);
    setProfileCatalog(null);
    setProfileCatalogPage(0);
    setProfileCatalogError(null);
  }, []);

  useEffect(() => {
    setProfileCatalogPage(0);
  }, [profileId, selectedArticle?.id]);

  const animateSelectedContent = Boolean(
    profile &&
      !isAgencyProfile &&
      (profileEntrance?.profileId !== profile.id ||
        (!profileEntrance.consumed &&
          profileEntrance.selectionKey === selectionKey)),
  );

  useEffect(() => {
    if (!profile) return;
    setProfileEntrance((current) => {
      if (current?.profileId !== profile.id) {
        return { profileId: profile.id, selectionKey, consumed: false };
      }
      if (!current.consumed && current.selectionKey !== selectionKey) {
        return { ...current, consumed: true };
      }
      return current;
    });
  }, [profile, selectionKey]);

  const agencyHomeItems = useMemo<CatalogItem[]>(() => {
    if (!profile || !isAgencyProfile) return [];
    return allAgencyRelatedItems(profile);
  }, [isAgencyProfile, profile]);

  useEffect(() => {
    if (!profile || !isAgencyProfile) return;
    if (!requestedPreviewId) {
      if (pendingPreviewIdRef.current === catalogPreview.item?.id) return;
      if (catalogPreview.item) catalogPreview.close();
      return;
    }
    if (pendingPreviewIdRef.current === requestedPreviewId) {
      pendingPreviewIdRef.current = undefined;
    }
    if (catalogPreview.item?.id === requestedPreviewId) return;
    const requestedItem = agencyHomeItems.find(
      (item) => item.id === requestedPreviewId,
    );
    if (requestedItem) catalogPreview.open(requestedItem);
  }, [
    agencyHomeItems,
    catalogPreview.close,
    catalogPreview.item,
    catalogPreview.open,
    isAgencyProfile,
    profile,
    requestedPreviewId,
  ]);

  const agencyScopeItems = useMemo(() => {
    if (!isAgencyProfile) return [];
    if (isAgencyHome) return agencyHomeItems;
    return uniqueSortedCatalogItems(
      selectedArticle?.relatedItems || [],
    );
  }, [agencyHomeItems, isAgencyHome, isAgencyProfile, selectedArticle]);
  const agencyFilterScopeItems = profileCatalogSearching
    ? agencyHomeItems
    : agencyScopeItems;
  const highImpactAvailable = useMemo(
    () => agencyFilterScopeItems.some(agencyItemIsHighImpact),
    [agencyFilterScopeItems],
  );
  const effectiveHighImpactOnly =
    agencyHighImpactOnly && highImpactAvailable;
  const agencyStageCandidates = useMemo(
    () =>
      effectiveHighImpactOnly
        ? agencyFilterScopeItems.filter(agencyItemIsHighImpact)
        : agencyFilterScopeItems,
    [agencyFilterScopeItems, effectiveHighImpactOnly],
  );
  const agencyStats = useMemo<CatalogStatFilter[]>(
    () => [
      {
        id: "all",
        label: "All",
        count: agencyStageCandidates.length,
      },
      ...AGENCY_STAGE_STATS.map((stage) => ({
        id: stage.id,
        label: stage.label,
        count: agencyStageCandidates.filter(
          (item) => agencyItemStage(item) === stage.id,
        ).length,
        selection: { facetId: "stage", valueId: stage.id },
      })),
    ],
    [agencyStageCandidates],
  );
  const agencyItems = useMemo(
    () =>
      agencyStageId
        ? agencyStageCandidates.filter(
            (item) => agencyItemStage(item) === agencyStageId,
          )
        : agencyStageCandidates,
    [agencyStageCandidates, agencyStageId],
  );
  const selectAgencyStat = useCallback((stat: CatalogStatFilter) => {
    const valueId = stat.selection?.valueId;
    setAgencyStageId((current) =>
      valueId && current !== valueId ? valueId : undefined,
    );
    setProfileCatalogPage(0);
  }, []);
  const changeAgencyHighImpact = useCallback((checked: boolean) => {
    setAgencyHighImpactOnly(checked);
    setProfileCatalogPage(0);
  }, []);

  useEffect(() => {
    if (
      !profileCatalogSearching ||
      !profile ||
      !dataSource.searchProfileCatalog
    ) {
      setProfileCatalog(null);
      setProfileCatalogLoading(false);
      setProfileCatalogError(null);
      return;
    }

    const controller = new AbortController();
    const searchProfileCatalog = dataSource.searchProfileCatalog;
    setProfileCatalog(null);
    setProfileCatalogLoading(true);
    setProfileCatalogError(null);
    const timer = window.setTimeout(() => {
      void searchProfileCatalog(
        {
          profileId: profile.id,
          query: normalizedProfileQuery,
          page: profileCatalogPage,
          pageSize: shellConfig.catalog.pageSize,
          filters: {
            stage: agencyStageId,
            impact: effectiveHighImpactOnly ? "high-impact" : undefined,
          },
          sort: "title-asc",
        },
        controller.signal,
      )
        .then(setProfileCatalog)
        .catch((requestError: unknown) => {
          if ((requestError as { name?: string }).name !== "AbortError") {
            setProfileCatalogError("Search could not be completed.");
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setProfileCatalogLoading(false);
        });
    }, shellConfig.catalog.searchDebounceMs);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    agencyStageId,
    dataSource,
    effectiveHighImpactOnly,
    normalizedProfileQuery,
    profile,
    profileCatalogPage,
    profileCatalogRetryKey,
    profileCatalogSearching,
  ]);

  const displayedAgencyItems = profileCatalogSearching
    ? profileCatalog?.items ?? []
    : agencyItems;
  const displayedAgencyStats = profileCatalogSearching
    ? profileCatalog?.stats ?? []
    : agencyStats;
  const displayedAgencyTotal = profileCatalogSearching
    ? profileCatalog?.total
    : agencyItems.length;
  const agencySelectionKey = `${profile?.id || profileId}:${selectedArticle?.id || "overview"}:${agencyStageId || "all"}:${effectiveHighImpactOnly ? "high-impact" : "all-impact"}:${profileCatalogSearching ? `${normalizedProfileQuery}:${profileCatalogPage}` : "browse"}`;
  const agencyScopeLabel = isAgencyHome
    ? profile?.title || "Agency"
    : selectedServiceLabel;
  const displayedAgencyScopeLabel = profileCatalogSearching
    ? profile?.title || "Agency"
    : agencyScopeLabel;

  const articlePanel = useMemo(() => {
    if (!profile) return null;
    if (!selectedTab) {
      return (
        <p
          data-profile-content-focus=""
          tabIndex={-1}
          className="p-10 text-center text-sm text-muted-foreground"
        >
          No profile content is available.
        </p>
      );
    }
    if (selectedTab.kind === "blocks") {
      return (
        <div
          data-profile-content-focus=""
          tabIndex={-1}
          className={cn(
            "mx-auto w-full max-w-3xl px-6 py-8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-10 sm:py-12",
            animateSelectedContent && "rise-in",
          )}
        >
          <ContentBlocks blocks={selectedTab.blocks} />
        </div>
      );
    }
    if (isAgencyProfile) {
      return (
        <RelatedUseCasesPanel
          items={displayedAgencyItems}
          serviceLabel={displayedAgencyScopeLabel}
          resetKey={agencySelectionKey}
          emptyMessage="No use cases match"
          query={normalizedProfileQuery}
          searching={profileCatalogSearching}
          page={profileCatalogSearching ? profileCatalogPage : undefined}
          pageSize={profileCatalog?.pageSize}
          total={profileCatalog?.total}
          hasMore={profileCatalog?.hasMore}
          loading={profileCatalogLoading}
          error={profileCatalogError}
          onRetry={
            profileCatalogSearching
              ? () => setProfileCatalogRetryKey((value) => value + 1)
              : undefined
          }
          onPageChange={
            profileCatalogSearching ? setProfileCatalogPage : undefined
          }
          controls={
            <AgencyCatalogControls
              stats={displayedAgencyStats}
              activeId={agencyStageId || "all"}
              total={displayedAgencyTotal}
              highImpactOnly={effectiveHighImpactOnly}
              highImpactAvailable={highImpactAvailable}
              onSelectStat={selectAgencyStat}
              onHighImpactChange={changeAgencyHighImpact}
              loading={profileCatalogLoading}
            />
          }
          dataSource={dataSource}
          onOpenPreview={
            capabilities.catalogPreview ? openProfilePreview : undefined
          }
          animateEntrance={animateSelectedContent}
        />
      );
    }
    if (selectedArticle) {
      return (
        <ArticleContent
          article={selectedArticle}
          animateEntrance={animateSelectedContent}
        />
      );
    }
    return (
      <p
        data-profile-content-focus=""
        tabIndex={-1}
        className="p-10 text-center text-sm text-muted-foreground"
      >
        No article is available in this tab.
      </p>
    );
  }, [
    animateSelectedContent,
    capabilities.catalogPreview,
    changeAgencyHighImpact,
    dataSource,
    displayedAgencyItems,
    displayedAgencyStats,
    displayedAgencyTotal,
    effectiveHighImpactOnly,
    highImpactAvailable,
    agencySelectionKey,
    agencyScopeLabel,
    displayedAgencyScopeLabel,
    agencyStageId,
    isAgencyHome,
    isAgencyProfile,
    normalizedProfileQuery,
    openProfilePreview,
    profile,
    profileCatalog,
    profileCatalogError,
    profileCatalogLoading,
    profileCatalogPage,
    profileCatalogSearching,
    selectAgencyStat,
    selectedArticle,
    selectedServiceLabel,
    selectedTab,
  ]);

  useEffect(() => {
    if (!profile || !selectedTab) return;
    const isNewProfile = focusedProfileIdRef.current !== profile.id;
    const keepTabFocus = document.activeElement?.getAttribute("role") === "tab";
    focusedProfileIdRef.current = profile.id;
    setContentScrolled(false);
    const frame = window.requestAnimationFrame(() => {
      if (isNewProfile) {
        document.querySelector<HTMLElement>("[data-profile-page-heading]")?.focus({ preventScroll: true });
        return;
      }

      const contentPane = contentPaneRef.current;
      contentPane?.scrollTo({ top: 0, left: 0, behavior: "auto" });
      if (!window.matchMedia?.("(min-width: 1280px)").matches) {
        document.getElementById("profile-content")?.scrollIntoView?.({
          block: "start",
          behavior: "auto",
        });
      }
      if (!isAgencyProfile && !keepTabFocus) {
        contentPane
          ?.querySelector<HTMLElement>("[data-profile-content-focus]")
          ?.focus({ preventScroll: true });
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [isAgencyProfile, profile, selectedArticle?.id, selectedTab]);

  const shareProfile = async () => {
    const action = shellConfig.actions.onProfileShare;
    if (!action || !profile || sharing) return;
    setSharing(true);
    setShareError(null);
    try {
      await action(profile);
    } catch {
      setShareError("The profile could not be shared.");
    } finally {
      setSharing(false);
    }
  };

  if (loading) {
    return (
      <div
        className="flex min-h-[calc(100dvh-1.5rem)] items-center justify-center text-muted-foreground xl:min-h-full"
        role="status"
        aria-label="Loading"
      >
        <LoaderCircleIcon className="size-5 animate-spin" aria-hidden="true" />
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="flex min-h-[calc(100dvh-1.5rem)] flex-col items-center justify-center gap-3 px-6 text-center xl:min-h-full">
        <p className="text-sm text-muted-foreground" role="alert">
          {error || shellConfig.labels.profileError}
        </p>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link to={shellConfig.routes.catalog()}>Catalog</Link>
          </Button>
          <Button onClick={() => setRetryKey((value) => value + 1)}>
            <RotateCcwIcon data-icon="inline-start" />
            {shellConfig.labels.retry}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => document.getElementById("profile-content")?.focus()}
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Skip to profile content
      </button>
      <div
        data-agency-profile={isAgencyProfile ? "" : undefined}
        data-agency-id={isAgencyProfile ? profile.id : undefined}
        data-service-id={isAgencyProfile ? selectedNodeId : undefined}
        className="min-h-[calc(100dvh-1.5rem)] bg-background xl:grid xl:h-full xl:min-h-0 xl:grid-cols-[minmax(360px,520px)_minmax(0,1fr)] xl:overflow-hidden"
      >
        <aside
          data-agency-master={isAgencyProfile ? "" : undefined}
          data-plan-profile-scroll=""
          className="hover-scrollbar min-h-0 xl:overflow-y-auto"
          onMouseEnter={repaintHoverScrollbar}
          onMouseLeave={repaintHoverScrollbar}
        >
          <ProfileSidebar
            profile={profile}
            selectedNodeId={selectedNodeId}
            selectedTabId={isAgencyProfile ? selectedTab?.id : undefined}
            agencyMode={isAgencyProfile}
          />
        </aside>

        <main
          id="profile-content"
          tabIndex={-1}
          className="mx-3 mb-4 flex min-h-0 flex-col rounded-xl border bg-card sm:mx-6 xl:m-0 xl:overflow-hidden xl:rounded-none xl:border-y-0 xl:border-r-0 xl:bg-background"
        >
        <Tabs
          value={selectedTab?.id}
          onValueChange={(tabId) =>
            navigate(
              shellConfig.routes.profile({
                profileId: profile.id,
                nodeId: selectedNodeId,
                articleId: selectedArticle?.id,
                tabId,
              }),
            )
          }
          className="flex min-h-0 flex-1 flex-col"
        >
          {isAgencyProfile ? (
            <div className="relative sticky top-0 z-20 shrink-0 border-b bg-background pb-3 pt-4">
              <div className="flex flex-col items-stretch gap-3 px-6 sm:flex-row sm:items-center sm:px-10">
                {profileSearchAvailable ? (
                  <ProfileSearch
                    profileId={profile.id}
                    query={profileQuery}
                    onQueryChange={changeProfileQuery}
                    placeholder="Search agency profile"
                    catalogMode={capabilities.profileCatalogSearch}
                  />
                ) : (
                  <span className="flex-1" />
                )}
                <Button
                  type="button"
                  variant="outline"
                  className="w-full shrink-0 gap-2 sm:w-auto"
                  disabled={
                    profileCatalogSearching ||
                    agencyItems.length === 0 ||
                    profileCatalogLoading
                  }
                  onClick={() =>
                    downloadRelatedUseCases(
                      agencyItems,
                      agencyScopeLabel,
                    )
                  }
                >
                  <DownloadIcon data-icon="inline-start" />
                  Download
                </Button>
              </div>
              <div className="mt-4 px-6 sm:px-10">
                <Breadcrumb>
                  <BreadcrumbList className="min-w-0 max-w-full flex-wrap gap-2 text-xs text-muted-foreground sm:gap-2">
                    <BreadcrumbItem className="min-w-0 gap-2">
                      <BreadcrumbLink asChild className="rounded-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                        <Link
                          to={shellConfig.routes.profile({
                            profileId: profile.id,
                          })}
                          aria-current={isAgencyHome ? "page" : undefined}
                          className={isAgencyHome ? "font-medium text-foreground" : undefined}
                        >
                          Home
                        </Link>
                      </BreadcrumbLink>
                    </BreadcrumbItem>
                    {!isAgencyHome ? (
                      <>
                        <BreadcrumbSeparator className="gap-2">
                          /
                        </BreadcrumbSeparator>
                        <BreadcrumbItem className="min-w-0 gap-2">
                          <BreadcrumbPage className="min-w-0 truncate font-medium text-foreground">
                            {selectedServiceLabel}
                          </BreadcrumbPage>
                        </BreadcrumbItem>
                      </>
                    ) : null}
                  </BreadcrumbList>
                </Breadcrumb>
              </div>
            </div>
          ) : null}
          <div
            ref={contentPaneRef}
            data-plan-profile-scroll=""
            data-profile-content-scroll=""
            className="visible-scrollbar min-h-0 flex-1 xl:overflow-y-auto"
            onScroll={(event) =>
              setContentScrolled(event.currentTarget.scrollTop > 120)
            }
          >
            {!isAgencyProfile && availableTabs.length > 0 ? (
              <div className="max-w-full overflow-x-auto px-3 pt-2 sm:px-6">
                <TabsList variant="line" className="w-full justify-start">
                  {availableTabs.map((tab) => (
                    <TabsTrigger key={tab.id} value={tab.id} variant="line">
                      {tab.label}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </div>
            ) : null}

            {!isAgencyProfile ? (
              <div
                data-profile-sticky-toolbar=""
                className="sticky top-0 z-20 flex flex-col gap-3 border-b bg-background py-3"
              >
                <div className="relative flex flex-col gap-3 px-3 sm:px-6 md:flex-row md:items-center md:gap-4">
                  {capabilities.profileSearch ? (
                    <ProfileSearch
                      profileId={profile.id}
                      query={profileQuery}
                      onQueryChange={changeProfileQuery}
                    />
                  ) : (
                    <span className="flex-1" />
                  )}
                  {capabilities.profileShare ? (
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={sharing}
                        onClick={() => void shareProfile()}
                      >
                        <LinkIcon data-icon="inline-start" />
                        {sharing ? "Sharing…" : "Share"}
                      </Button>
                      {shareError ? (
                        <p className="text-xs text-destructive" role="alert">
                          {shareError}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </div>
                <ProfileContext
                  profile={profile}
                  selectedArticle={selectedArticle}
                  selectedNodeId={selectedNodeId}
                  selectedTab={selectedTab}
                  scrolled={contentScrolled}
                />
              </div>
            ) : null}

            {availableTabs.length > 0 ? availableTabs.map((tab) => (
              <TabsContent
                key={tab.id}
                value={tab.id}
                forceMount
                className="m-0 min-h-full data-[state=inactive]:hidden"
              >
                {selectedTab?.id === tab.id ? articlePanel : null}
              </TabsContent>
            )) : articlePanel}
            {profile.sources?.length ? (
              <div
                data-profile-mobile-sources=""
                className="px-6 pb-8 sm:px-10 xl:hidden"
              >
                <SourceLinks sources={profile.sources} />
              </div>
            ) : null}
          </div>
        </Tabs>
        </main>
      </div>
      <PreviewSheet
        item={catalogPreview.item}
        preview={catalogPreview.preview}
        loading={catalogPreview.loading}
        error={catalogPreview.error}
        onOpenChange={(open) => {
          if (!open) closeProfilePreview();
        }}
        onRetry={catalogPreview.retry}
        showProfileAction={!isAgencyProfile}
      />
    </>
  );
}
