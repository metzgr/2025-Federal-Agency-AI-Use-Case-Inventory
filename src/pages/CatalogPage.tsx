import { useCallback, useEffect, useMemo, useState } from "react";
import { DownloadIcon, LoaderCircleIcon, RotateCcwIcon } from "lucide-react";
import { useSearchParams } from "react-router-dom";

import { AgencyBubbleSidebar } from "@/components/catalog/AgencyBubbleSidebar";
import { CatalogCard } from "@/components/catalog/CatalogCard";
import {
  CatalogStatTiles,
  CatalogStatTilesSkeleton,
} from "@/components/catalog/CatalogStatTiles";
import { FacetCombobox } from "@/components/catalog/FacetCombobox";
import { PreviewSheet } from "@/components/catalog/PreviewSheet";
import { useCatalogPreview } from "@/components/catalog/useCatalogPreview";
import { AppNavigation } from "@/components/shell/AppNavigation";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { shellConfig } from "@/config";
import {
  exportFederalInventoryCatalogCsv,
  FEDERAL_INVENTORY_CSV_FILENAME,
  useShellCapabilities,
  useUiShellDataSource,
} from "@/data";
import {
  parseCatalogUrlState,
  setCatalogFilterParam,
  setCatalogPageParam,
  setCatalogPreviewParam,
  setCatalogQueryParam,
} from "@/lib/catalog-url-state";
import type {
  CatalogFilterValue,
  CatalogItem,
  CatalogPage,
  CatalogSort,
  CatalogStatFilter,
  DistributionGroup,
} from "@/types";

function filterHasValue(value: CatalogFilterValue, candidate: string): boolean {
  return Array.isArray(value) ? value.includes(candidate) : value === candidate;
}

const CLASSIFICATION_SHORT_LABELS: Record<string, string> = {
  "Agentic AI": "AGENTIC",
  "Classical ML": "ML",
  "Classification not reported": "N/R",
  "Computer Vision": "VISION",
  "Consolidated COTS (not applicable)": "COTS",
  "Generative AI": "GEN AI",
  NLP: "NLP",
  Other: "OTHER",
  "Reinforcement Learning": "RL",
};

export default function CatalogPage() {
  const dataSource = useUiShellDataSource();
  const capabilities = useShellCapabilities();
  const [searchParams, setSearchParams] = useSearchParams();
  const searchParamString = searchParams.toString();
  const urlState = useMemo(
    () => parseCatalogUrlState(new URLSearchParams(searchParamString)),
    [searchParamString],
  );
  const { query, filters, page, previewId } = urlState;
  const [sort] = useState<CatalogSort>(shellConfig.catalog.defaultSort);
  const [catalog, setCatalog] = useState<CatalogPage | null>(null);
  const [resolvedCriteria, setResolvedCriteria] = useState<{
    key: string;
    filters: Record<string, CatalogFilterValue>;
  }>({ key: "", filters: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const catalogPreview = useCatalogPreview(dataSource);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const normalizedQuery = query.trim().replace(/\s+/g, " ");
  const searching =
    normalizedQuery.length >= shellConfig.catalog.minimumQueryLength;
  const requestedCriteriaKey = `${searching ? normalizedQuery : ""}|${JSON.stringify(filters)}|${sort}`;

  useEffect(() => {
    document.title = `${shellConfig.brand.catalogTitle} · ${shellConfig.brand.name}`;
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    const timer = window.setTimeout(
      () => {
        void dataSource
          .searchCatalog(
            {
              query: searching ? normalizedQuery : undefined,
              filters,
              page,
              pageSize: shellConfig.catalog.pageSize,
              sort,
            },
            controller.signal,
          )
          .then((response) => {
            setCatalog(response);
            setResolvedCriteria({ key: requestedCriteriaKey, filters });
          })
          .catch((requestError: unknown) => {
            if ((requestError as { name?: string }).name !== "AbortError") {
              setError(shellConfig.labels.catalogError);
            }
          })
          .finally(() => {
            if (!controller.signal.aborted) setLoading(false);
          });
      },
      searching ? shellConfig.catalog.searchDebounceMs : 0,
    );

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    dataSource,
    filters,
    normalizedQuery,
    page,
    requestedCriteriaKey,
    retryKey,
    searching,
    sort,
  ]);

  const updateUrl = useCallback(
    (mutate: (next: URLSearchParams) => void, replace = false) => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          mutate(next);
          return next;
        },
        { replace },
      );
    },
    [setSearchParams],
  );

  const activeStatId = useMemo(() => {
    const selected = catalog?.stats.find(
      (stat) =>
        stat.selection &&
        filterHasValue(filters[stat.selection.facetId], stat.selection.valueId),
    );
    return (
      selected?.id || catalog?.stats.find((stat) => !stat.selection)?.id || ""
    );
  }, [catalog?.stats, filters]);

  const updateFilter = (facetId: string, value: CatalogFilterValue) => {
    updateUrl((next) => {
      setCatalogFilterParam(next, facetId, value);
    });
  };

  const selectStat = (stat: CatalogStatFilter) => {
    if (stat.selection) {
      updateFilter(
        stat.selection.facetId,
        filterHasValue(filters[stat.selection.facetId], stat.selection.valueId)
          ? undefined
          : stat.selection.valueId,
      );
      return;
    }
    const statFacetIds = new Set(
      (catalog?.stats || []).flatMap((candidate) =>
        candidate.selection ? [candidate.selection.facetId] : [],
      ),
    );
    updateUrl((next) => {
      for (const facetId of statFacetIds) {
        setCatalogFilterParam(next, facetId, undefined);
      }
    });
  };

  const selectDistribution = (group: DistributionGroup) => {
    if (!group.selection) return;
    const current = filters[group.selection.facetId];
    const facet = catalog?.facets.find(
      (candidate) => candidate.id === group.selection?.facetId,
    );
    if (facet?.selection === "multiple") {
      const selected = Array.isArray(current)
        ? current
        : current
          ? [current]
          : [];
      const next = selected.includes(group.selection.valueId)
        ? selected.filter((valueId) => valueId !== group.selection?.valueId)
        : [...selected, group.selection.valueId];
      updateFilter(group.selection.facetId, next.length > 0 ? next : undefined);
      return;
    }
    updateFilter(
      group.selection.facetId,
      filterHasValue(current, group.selection.valueId)
        ? undefined
        : group.selection.valueId,
    );
  };

  const exportCatalog = async () => {
    if (!catalog || exporting) return;
    setExporting(true);
    setExportError(null);
    try {
      const csv = exportFederalInventoryCatalogCsv({
        query: searching ? normalizedQuery : undefined,
        filters,
        sort,
      });
      const url = URL.createObjectURL(
        new Blob([csv], { type: "text/csv;charset=utf-8" }),
      );
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = FEDERAL_INVENTORY_CSV_FILENAME;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch {
      setExportError("The catalog could not be downloaded.");
    } finally {
      setExporting(false);
    }
  };

  const totalPages =
    catalog && catalog.total !== undefined
      ? Math.max(1, Math.ceil(catalog.total / catalog.pageSize))
      : undefined;
  const groups = catalog?.items || [];
  const visibleFacets = ["agency", "topic", "stage", "impact", "classification"]
    .map((facetId) => catalog?.facets.find((facet) => facet.id === facetId))
    .filter((facet): facet is NonNullable<typeof facet> => Boolean(facet));
  const classificationGroups = useMemo<DistributionGroup[]>(() => {
    const facet = catalog?.facets.find(
      (candidate) => candidate.id === "classification",
    );
    const selected = resolvedCriteria.filters.classification;
    const selectedIds = new Set(
      Array.isArray(selected) ? selected : selected ? [selected] : [],
    );
    return (facet?.options ?? [])
      .filter(
        (option) =>
          option.count > 0 &&
          (selectedIds.size === 0 || selectedIds.has(option.id)),
      )
      .map((option) => ({
        id: `classification:${option.id}`,
        label: option.label,
        shortLabel: CLASSIFICATION_SHORT_LABELS[option.label],
        categoryId: "classification",
        count: option.count,
        selection: { facetId: "classification", valueId: option.id },
      }));
  }, [catalog?.facets, resolvedCriteria.filters.classification]);
  const showInitialLoading = loading && !catalog;
  const showEmpty = !loading && !error && catalog && catalog.items.length === 0;
  const showMatches = searching && capabilities.catalogMatches;
  const masonry = showMatches;
  const highImpactOnly = filterHasValue(filters.impact, "high-impact");
  const animationKey = resolvedCriteria.key;
  const showDistributionRail =
    capabilities.catalogDistributions &&
    (showInitialLoading ||
      (catalog?.distributions ?? []).some((group) => group.count > 0) ||
      classificationGroups.some((group) => group.count > 0));

  const openCatalogPreview = useCallback(
    (item: CatalogItem, trigger?: HTMLElement) => {
      catalogPreview.open(item, trigger);
      updateUrl((next) => setCatalogPreviewParam(next, item.id));
    },
    [catalogPreview.open, updateUrl],
  );

  const closeCatalogPreview = useCallback(() => {
    catalogPreview.close();
    updateUrl((next) => setCatalogPreviewParam(next, undefined), true);
  }, [catalogPreview.close, updateUrl]);

  useEffect(() => {
    if (!previewId) {
      if (catalogPreview.item) catalogPreview.close();
      return;
    }
    if (
      loading ||
      !catalog ||
      resolvedCriteria.key !== requestedCriteriaKey ||
      catalogPreview.item?.id === previewId
    ) {
      return;
    }
    const requestedItem = catalog.items.find((item) => item.id === previewId);
    if (requestedItem) catalogPreview.open(requestedItem);
  }, [
    catalog,
    catalogPreview.close,
    catalogPreview.item,
    catalogPreview.open,
    loading,
    previewId,
    requestedCriteriaKey,
    resolvedCriteria.key,
  ]);

  return (
    <>
      <button
        type="button"
        onClick={() => document.getElementById("catalog-content")?.focus()}
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-8 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Skip to catalog content
      </button>

      <div className="grid min-h-[calc(100dvh-1.5rem)] grid-cols-1 bg-background xl:grid-cols-[minmax(0,1fr)_minmax(360px,520px)]">
        <main
          id="catalog-content"
          tabIndex={-1}
          className="flex min-w-0 flex-col focus:outline-none"
        >
          <h1 className="sr-only">{shellConfig.brand.catalogTitle}</h1>

          <div className="border-b bg-background pb-4 pt-4">
            <div className="flex flex-col items-stretch gap-3 px-6 sm:flex-row sm:items-center sm:px-10">
              <div className="flex min-w-0 flex-1 gap-3">
                <AppNavigation />
                <SearchInput
                  className="min-w-0 flex-1"
                  value={query}
                  onValueChange={(value) => {
                    updateUrl(
                      (next) => setCatalogQueryParam(next, value),
                      true,
                    );
                  }}
                  placeholder={shellConfig.labels.searchPlaceholder}
                  ariaLabel={shellConfig.labels.searchPlaceholder}
                />
              </div>
              <Button
                type="button"
                variant="outline"
                className="w-full shrink-0 gap-2 sm:w-auto"
                disabled={!catalog || exporting}
                onClick={() => void exportCatalog()}
              >
                <DownloadIcon className="size-4" aria-hidden="true" />
                {exporting ? "Downloading…" : "Download"}
              </Button>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 px-6 sm:grid-cols-2 sm:px-10 lg:grid-cols-3 xl:grid-cols-5">
              {showInitialLoading
                ? Array.from({ length: 5 }, (_, index) => (
                    <span
                      key={index}
                      aria-hidden="true"
                      data-catalog-facets-loading=""
                      className="h-7 animate-pulse rounded-md border bg-muted-foreground/10 motion-reduce:animate-none"
                    />
                  ))
                : null}
              {visibleFacets.map((facet) => (
                <FacetCombobox
                  key={facet.id}
                  facet={facet}
                  value={filters[facet.id]}
                  onChange={(value) => updateFilter(facet.id, value)}
                  searchPlaceholder={`Search ${facet.placeholder?.replace(/^All /, "") || facet.label.toLowerCase()}…`}
                  triggerClassName="w-full min-w-0"
                />
              ))}
            </div>

            {exportError ? (
              <p
                className="mt-2 px-6 text-xs text-destructive sm:px-10"
                role="alert"
              >
                {exportError}
              </p>
            ) : null}
            {normalizedQuery.length > 0 && !searching ? (
              <p className="mt-2 px-6 text-xs text-muted-foreground sm:px-10">
                Enter at least {shellConfig.catalog.minimumQueryLength}{" "}
                characters to search.
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-6 px-6 py-6 sm:px-10">
            {catalog?.stats.length ? (
              <CatalogStatTiles
                stats={catalog.stats}
                activeId={activeStatId}
                onSelect={selectStat}
              />
            ) : showInitialLoading ? (
              <CatalogStatTilesSkeleton />
            ) : null}

            <div className="flex flex-col gap-2">
              <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <span
                  className="text-xs font-normal text-muted-foreground"
                  role="status"
                  aria-live="polite"
                  aria-atomic="true"
                >
                  {catalog
                    ? catalog.total === undefined
                      ? `${catalog.items.length.toLocaleString()} results`
                      : `${catalog.total.toLocaleString()} ${catalog.total === 1 ? "result" : "results"}`
                    : "… results"}
                </span>
                <label className="flex shrink-0 cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
                  <span>High-impact</span>
                  <Switch
                    size="sm"
                    checked={highImpactOnly}
                    onCheckedChange={(checked) =>
                      updateFilter(
                        "impact",
                        checked ? "high-impact" : undefined,
                      )
                    }
                    aria-label="High-impact only"
                  />
                </label>
              </header>
              <Separator className="h-[3px] bg-foreground" />
            </div>

            {showInitialLoading ? (
              <p
                className="flex min-h-64 items-center justify-center gap-2 text-sm text-muted-foreground"
                role="status"
              >
                <LoaderCircleIcon
                  className="size-5 animate-spin"
                  aria-hidden="true"
                />
                Loading catalog
              </p>
            ) : error && !catalog ? (
              <div
                className="flex min-h-64 flex-col items-center justify-center gap-3 text-center"
                role="alert"
              >
                <p className="text-sm text-muted-foreground">{error}</p>
                <Button
                  variant="outline"
                  onClick={() => setRetryKey((value) => value + 1)}
                >
                  <RotateCcwIcon data-icon="inline-start" />
                  {shellConfig.labels.retry}
                </Button>
              </div>
            ) : showEmpty ? (
              <div
                className="flex min-h-64 flex-col items-center justify-center gap-2 text-center"
                role="status"
              >
                <h2 className="font-cond text-xl font-semibold">
                  {shellConfig.labels.noResultsTitle}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {shellConfig.labels.noResultsDescription}
                </p>
              </div>
            ) : (
              <section aria-busy={loading}>
                <h2 className="sr-only">Catalog results</h2>
                <div
                  data-catalog-layout={masonry ? "masonry" : "cards"}
                  className={
                    masonry
                      ? "columns-1 gap-4 md:columns-2 xl:columns-3 min-[1920px]:columns-4 [&>*]:mb-6 [&>*]:break-inside-avoid"
                      : "grid grid-cols-1 gap-x-4 gap-y-6 md:grid-cols-2 xl:grid-cols-3 min-[1920px]:grid-cols-4"
                  }
                >
                  {groups.map((item) => (
                    <CatalogCard
                      key={item.id}
                      item={item}
                      query={normalizedQuery}
                      searching={showMatches}
                      layout="cards"
                      dataSource={dataSource}
                      matchPageSize={shellConfig.catalog.matchPageSize}
                      onOpenPreview={
                        capabilities.catalogPreview
                          ? openCatalogPreview
                          : undefined
                      }
                    />
                  ))}
                </div>

                {error ? (
                  <div
                    className="mt-6 flex items-center justify-center gap-3 text-sm text-muted-foreground"
                    role="alert"
                  >
                    <span>{error}</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setRetryKey((value) => value + 1)}
                    >
                      {shellConfig.labels.retry}
                    </Button>
                  </div>
                ) : null}

                {catalog &&
                (page > 0 ||
                  catalog.hasMore ||
                  (totalPages !== undefined && totalPages > 1)) ? (
                  <nav
                    className="mt-8 flex items-center justify-center gap-3"
                    aria-label="Catalog pages"
                  >
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={loading || page === 0}
                      onClick={() =>
                        updateUrl((next) =>
                          setCatalogPageParam(next, Math.max(0, page - 1)),
                        )
                      }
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
                      disabled={loading || !catalog?.hasMore}
                      onClick={() =>
                        updateUrl((next) => setCatalogPageParam(next, page + 1))
                      }
                    >
                      Next
                    </Button>
                  </nav>
                ) : null}
              </section>
            )}
          </div>
        </main>

        {showDistributionRail ? (
          <AgencyBubbleSidebar
            agencyGroups={catalog?.distributions ?? []}
            classificationGroups={classificationGroups}
            filters={resolvedCriteria.filters}
            loading={loading}
            animationKey={animationKey}
            onSelect={selectDistribution}
          />
        ) : null}

        <PreviewSheet
          item={catalogPreview.item}
          preview={catalogPreview.preview}
          loading={catalogPreview.loading}
          error={catalogPreview.error}
          onOpenChange={(open) => {
            if (!open) closeCatalogPreview();
          }}
          onRetry={catalogPreview.retry}
        />
      </div>
    </>
  );
}
