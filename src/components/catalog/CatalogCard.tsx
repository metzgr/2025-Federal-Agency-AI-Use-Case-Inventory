import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { BookOpenIcon, LoaderCircleIcon } from "lucide-react";
import { Link } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { CursorTooltip } from "@/components/ui/cursor-tooltip";
import { displayTitle, displayTopicLabel } from "@/lib/content-display";
import { escapedSearchPattern } from "@/lib/search-text";
import { targetHref } from "@/lib/routes";
import { preloadProfilePage } from "@/lib/profile-page-loader";
import { cn } from "@/lib/utils";
import type { CatalogItem, CatalogMatch, UiShellDataSource } from "@/types";

function HighlightedText({ text, query }: { text: string; query: string }) {
  const pattern = escapedSearchPattern(query);
  if (!pattern) return <>{text}</>;
  const needle = query.trim().toLowerCase();
  return (
    <>
      {text.split(pattern).map((part, index) =>
        part.toLowerCase() === needle ? (
          <mark
            key={`${part}-${index}`}
            className="rounded-sm bg-highlight px-0.5 text-foreground"
          >
            {part}
          </mark>
        ) : (
          <Fragment key={`${part}-${index}`}>{part}</Fragment>
        ),
      )}
    </>
  );
}

function topicLabel(item: CatalogItem): string {
  const label =
    item.metadata?.find((field) => field.label === "Topic")?.value ||
    item.kindLabel;
  return displayTopicLabel(label);
}

function matchHeading(match: CatalogMatch): string {
  if (match.label?.trim().toLocaleLowerCase("en-US") === "identity") {
    return "Metadata";
  }
  return match.title || match.label || match.matchedField || "Match";
}

function MatchTicket({
  match,
  query,
  onOpenPreview,
}: {
  match: CatalogMatch;
  query: string;
  onOpenPreview?: (trigger: HTMLElement) => void;
}) {
  const content = (
    <>
      <p
        data-match-heading
        className="truncate font-cond text-[11px] font-semibold uppercase tracking-[0.02em] text-muted-foreground"
      >
        {matchHeading(match)}
      </p>
      <p className="mt-2 text-[13px] leading-5 text-foreground">
        <HighlightedText text={match.excerpt} query={query} />
      </p>
    </>
  );

  const className =
    "block w-full rounded-md bg-card px-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

  return (
    <CursorTooltip content="Go to excerpt" className="border-card">
      {(tooltipProps) =>
        onOpenPreview ? (
          <button
            {...tooltipProps}
            type="button"
            className={className}
            aria-label={`Preview match: ${match.title || match.label || match.matchedField || "Use case"}`}
            onClick={(event) => onOpenPreview(event.currentTarget)}
          >
            {content}
          </button>
        ) : (
          <Link
            {...tooltipProps}
            to={targetHref(match.target)}
            onMouseEnter={preloadProfilePage}
            onFocusCapture={preloadProfilePage}
            className={className}
            aria-label={`Go to excerpt: ${match.title || match.label || match.matchedField || "Use case"}`}
          >
            {content}
          </Link>
        )
      }
    </CursorTooltip>
  );
}

export function CatalogCard({
  item,
  query,
  searching,
  layout,
  dataSource,
  matchPageSize,
  onOpenPreview,
  footerAction = "profile",
}: {
  item: CatalogItem;
  query: string;
  searching: boolean;
  layout: "cards" | "list";
  dataSource: UiShellDataSource;
  matchPageSize: number;
  onOpenPreview?: (item: CatalogItem, trigger?: HTMLElement) => void;
  footerAction?: "profile" | "preview" | "hidden";
}) {
  const [matches, setMatches] = useState(item.initialMatches);
  const [nextMatchPage, setNextMatchPage] = useState(item.nextMatchPage ?? 0);
  const [hasMoreMatches, setHasMoreMatches] = useState(
    item.initialMatches.length < item.matchCount,
  );
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const requestRef = useRef<AbortController | null>(null);

  useEffect(() => {
    requestRef.current?.abort();
    setMatches(item.initialMatches);
    setNextMatchPage(item.nextMatchPage ?? 0);
    setHasMoreMatches(item.initialMatches.length < item.matchCount);
    setLoadingMore(false);
    setLoadError(false);
    return () => requestRef.current?.abort();
  }, [
    item.id,
    item.initialMatches,
    item.matchCount,
    item.nextMatchPage,
    query,
  ]);

  const loadMore = useCallback(async () => {
    if (!dataSource.loadCatalogMatches || loadingMore || !hasMoreMatches)
      return;
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setLoadingMore(true);
    setLoadError(false);
    try {
      const next = await dataSource.loadCatalogMatches(
        {
          itemId: item.id,
          query,
          page: nextMatchPage,
          pageSize: matchPageSize,
        },
        controller.signal,
      );
      setMatches((current) => {
        const seen = new Set(current.map((match) => match.id));
        return [
          ...current,
          ...next.matches.filter((match) => !seen.has(match.id)),
        ];
      });
      setNextMatchPage(next.page + 1);
      setHasMoreMatches(next.hasMore);
    } catch (error) {
      if ((error as { name?: string }).name !== "AbortError")
        setLoadError(true);
    } finally {
      if (!controller.signal.aborted) setLoadingMore(false);
    }
  }, [
    dataSource,
    hasMoreMatches,
    item.id,
    loadingMore,
    matchPageSize,
    nextMatchPage,
    query,
  ]);

  const cardTarget = targetHref(item.target);
  const title = displayTitle(item.title);
  const highImpact = item.badges?.some(
    (badge) => badge.label === "High-impact",
  );
  const sourceTarget = item.sourceTarget ?? item.target;
  const mainActionClass = cn(
    "peer/main absolute focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
    footerAction === "hidden"
      ? "inset-0 rounded-lg"
      : "inset-x-0 top-0 h-[112px] rounded-t-lg",
  );

  return (
    <Card
      data-catalog-item={item.id}
      className={cn(
        "group/card relative flex min-w-0 flex-col overflow-hidden rounded-lg bg-transparent shadow-none transition-colors hover:border-taupe-400/70",
        searching
          ? "h-auto"
          : footerAction === "hidden"
            ? "h-[112px]"
            : layout === "list"
              ? "min-h-[172px]"
              : "h-[172px]",
      )}
    >
      <CursorTooltip content={onOpenPreview ? "View use case" : "Open profile"}>
        {(tooltipProps) =>
          onOpenPreview ? (
            <button
              {...tooltipProps}
              type="button"
              className={mainActionClass}
              aria-label={`Preview ${item.kindLabel}: ${title}`}
              onClick={(event) => onOpenPreview(item, event.currentTarget)}
            />
          ) : (
            <Link
              {...tooltipProps}
              to={cardTarget}
              onMouseEnter={preloadProfilePage}
              onFocusCapture={preloadProfilePage}
              className={mainActionClass}
              aria-label={`Open ${item.kindLabel}: ${title}`}
            />
          )
        }
      </CursorTooltip>

      <CardHeader className="pointer-events-none h-[112px] shrink-0 gap-3 space-y-0 p-4 peer-hover/main:[&_[data-card-title]]:underline">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-1.5">
            <Badge
              data-pill
              variant="outline"
              className="h-5 min-w-0 truncate rounded-full bg-background px-2 py-0 text-xs font-medium leading-5 transition-colors"
            >
              {topicLabel(item)}
            </Badge>
            {highImpact ? (
              <Badge
                data-high-impact-pill
                variant="highlight"
                className="h-5 shrink-0 rounded-full px-2 py-0 text-xs font-medium leading-5"
              >
                High-impact
              </Badge>
            ) : null}
          </div>
          {searching ? (
            <span
              data-match-count
              className="inline-flex h-5 items-center text-xs font-medium leading-5 text-muted-foreground"
            >
              {item.matchCount.toLocaleString()}{" "}
              {item.matchCount === 1 ? "match" : "matches"}
            </span>
          ) : null}
        </div>
        <CardTitle
          data-card-title
          className="line-clamp-2 shrink-0 text-left font-cond text-lg font-semibold leading-6 decoration-1 underline-offset-4"
        >
          {title}
        </CardTitle>
        {layout === "list" && item.subtitle ? (
          <CardDescription className="line-clamp-1">
            {item.subtitle}
          </CardDescription>
        ) : null}
      </CardHeader>

      {footerAction !== "hidden" ? (
        <div data-catalog-footer="" className="relative z-10 mt-auto shrink-0">
          <Separator className="transition-colors group-hover/card:bg-taupe-400/70" />
          {footerAction === "preview" && onOpenPreview ? (
            <CursorTooltip content="View use case">
              {(tooltipProps) => (
                <button
                  {...tooltipProps}
                  type="button"
                  className="group/footer flex w-full items-center justify-between gap-3 px-4 pb-3 pt-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  aria-label={`Preview use case: ${title}`}
                  onClick={(event) => onOpenPreview(item, event.currentTarget)}
                >
                  <div className="min-w-0">
                    <p className="truncate font-sans text-[13px] font-medium leading-[18px] decoration-1 underline-offset-4 group-hover/footer:underline">
                      {item.byline ?? item.sourceLabel}
                    </p>
                    {item.byline ? (
                      <p className="truncate text-[11px] leading-4 text-muted-foreground">
                        {item.sourceLabel}
                      </p>
                    ) : null}
                  </div>
                  <span
                    className="flex size-7 shrink-0 items-center justify-center rounded-full border bg-transparent transition-colors group-hover/footer:border-card group-hover/footer:bg-card"
                    aria-hidden="true"
                  >
                    <BookOpenIcon className="size-3.5 text-muted-foreground transition-colors group-hover/footer:text-foreground" />
                  </span>
                </button>
              )}
            </CursorTooltip>
          ) : (
            <CursorTooltip
              content={
                item.sourceTarget ? "Go to agency profile" : "Open profile"
              }
            >
              {(tooltipProps) => (
                <Link
                  {...tooltipProps}
                  to={targetHref(sourceTarget)}
                  onMouseEnter={preloadProfilePage}
                  onFocusCapture={preloadProfilePage}
                  data-catalog-service-link={item.sourceTarget ? "" : undefined}
                  className="group/footer block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  aria-label={
                    item.sourceTarget
                      ? `Go to agency profile: ${item.byline ? `${item.byline}, ` : ""}${item.sourceLabel}`
                      : `Open full record: ${title}`
                  }
                >
                  <CardFooter className="justify-between gap-3 px-4 pb-3 pt-2.5">
                    <div className="min-w-0">
                      <p className="truncate font-sans text-[13px] font-medium leading-[18px] decoration-1 underline-offset-4 group-hover/footer:underline">
                        {item.byline ?? item.sourceLabel}
                      </p>
                      {item.byline ? (
                        <p className="truncate text-[11px] leading-4 text-muted-foreground">
                          {item.sourceLabel}
                        </p>
                      ) : null}
                    </div>
                    <span
                      className="flex size-7 shrink-0 items-center justify-center rounded-full border bg-transparent transition-colors group-hover/footer:border-card group-hover/footer:bg-card"
                      aria-hidden="true"
                    >
                      <BookOpenIcon className="size-3.5 text-muted-foreground transition-colors group-hover/footer:text-foreground" />
                    </span>
                  </CardFooter>
                </Link>
              )}
            </CursorTooltip>
          )}
          {searching ? (
            <Separator className="transition-colors group-hover/card:bg-taupe-400/70" />
          ) : null}
        </div>
      ) : null}

      {searching ? (
        <CardContent className="px-4 pb-4 pt-4">
          <div
            className="flex flex-col gap-2"
            role="list"
            aria-label={`Matches for ${query}`}
          >
            {matches.map((match) => (
              <div key={match.id} role="listitem">
                <MatchTicket
                  match={match}
                  query={query}
                  onOpenPreview={
                    onOpenPreview
                      ? (trigger) => onOpenPreview(item, trigger)
                      : undefined
                  }
                />
              </div>
            ))}
          </div>
          {loadingMore ? (
            <p
              className="flex items-center justify-center gap-2 py-3 text-xs text-muted-foreground"
              role="status"
            >
              <LoaderCircleIcon
                className="size-3.5 animate-spin"
                aria-hidden="true"
              />
              Loading matches
            </p>
          ) : hasMoreMatches && dataSource.loadCatalogMatches ? (
            <Button
              variant="ghost"
              size="sm"
              className="mt-2 w-full"
              onClick={() => void loadMore()}
            >
              More matches
            </Button>
          ) : null}
          {loadError ? (
            <div
              className="mt-2 flex items-center justify-between gap-3 text-xs text-muted-foreground"
              role="alert"
            >
              <span>Could not load more matches.</span>
              <Button variant="ghost" size="sm" onClick={() => void loadMore()}>
                Retry
              </Button>
            </div>
          ) : null}
        </CardContent>
      ) : null}
    </Card>
  );
}
