import { ArrowRightIcon, LoaderCircleIcon, RotateCcwIcon } from "lucide-react";
import { Link } from "react-router-dom";

import { DisplayFieldValue } from "@/components/shell/DisplayFieldValue";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  displayTitle,
  displayTopicLabel,
  safeContentHref,
} from "@/lib/content-display";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { targetHref } from "@/lib/routes";
import { preloadProfilePage } from "@/lib/profile-page-loader";
import type { CatalogItem, ProfilePreview } from "@/types";

const DETAIL_FIELD_PRIORITY = new Map([
  ["reported id", 0],
  ["problem addressed", 1],
  ["expected benefits", 2],
  ["system outputs", 3],
]);

function normalizedFieldLabel(label: string): string {
  return label.toLocaleLowerCase("en-US");
}

function fieldValue(
  fields: ProfilePreview["metadata"] | CatalogItem["metadata"],
  label: string,
): string | undefined {
  const normalizedLabel = normalizedFieldLabel(label);
  return fields?.find(
    (field) => normalizedFieldLabel(field.label) === normalizedLabel,
  )?.value;
}

export function PreviewSheet({
  item,
  preview,
  loading,
  error,
  onOpenChange,
  onRetry,
  showProfileAction = true,
}: {
  item: CatalogItem | null;
  preview: ProfilePreview | null;
  loading: boolean;
  error: string | null;
  onOpenChange: (open: boolean) => void;
  onRetry: () => void;
  showProfileAction?: boolean;
}) {
  const title = displayTitle(preview?.title || item?.title || "Preview");
  const sourceLabel = preview?.sourceLabel || item?.sourceLabel;
  const sourceShortLabel = preview?.sourceShortLabel || item?.sourceShortLabel;
  const metadata = preview?.metadata || item?.metadata || [];
  const bureauOrComponent =
    fieldValue(metadata, "Bureau or component") ||
    (preview?.kindLabel === "Individual use case"
      ? preview.byline
      : undefined) ||
    (item?.kindId === "individual" ? item.byline : undefined);
  const topic =
    fieldValue(preview?.metadata, "Topic") ||
    fieldValue(item?.metadata, "Topic") ||
    preview?.kindLabel ||
    item?.kindLabel ||
    "Use case";
  const topicLabel = displayTopicLabel(topic);
  const impactDesignation = fieldValue(metadata, "Impact designation");
  const highImpact = impactDesignation
    ? impactDesignation === "High-impact"
    : preview?.badges?.some((badge) => badge.label === "High-impact") ||
      item?.badges?.some((badge) => badge.label === "High-impact") ||
      false;
  const visibleMetadata = metadata
    .map((field, index) => ({ field, index }))
    .filter(({ field }) => {
      const label = normalizedFieldLabel(field.label);
      return (
        label !== "agency" &&
        label !== "agency abbreviation" &&
        label !== "bureau or component" &&
        label !== "use case name" &&
        label !== "topic" &&
        label !== "impact designation"
      );
    })
    .sort((left, right) => {
      const leftPriority =
        DETAIL_FIELD_PRIORITY.get(normalizedFieldLabel(left.field.label)) ?? 4;
      const rightPriority =
        DETAIL_FIELD_PRIORITY.get(normalizedFieldLabel(right.field.label)) ?? 4;
      return leftPriority - rightPriority || left.index - right.index;
    })
    .map(({ field }) => field);
  const stats = preview?.stats || item?.stats || [];
  const agencyTarget = item?.sourceTarget;
  const target = agencyTarget || preview?.target || item?.target;
  const imageSrc = safeContentHref(item?.imageUrl);

  return (
    <Sheet open={Boolean(item)} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex h-dvh max-h-dvh w-full flex-col gap-0 overflow-hidden overscroll-none p-0 sm:max-w-2xl"
      >
        <div
          data-preview-scroll-viewport
          className="visible-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-y-none"
        >
          <SheetHeader className="gap-0 p-6 pb-0 text-left">
            <SheetTitle className="pr-8 font-manuka text-5xl font-bold leading-[1.1] text-foreground">
              {title}
            </SheetTitle>
            <div className="mt-3 flex min-w-0 flex-wrap items-center gap-1.5">
              <Badge
                data-preview-topic-pill
                variant="outline"
                className="h-5 min-w-0 truncate rounded-full bg-background px-2 py-0 text-xs font-medium leading-5"
              >
                {topicLabel}
              </Badge>
              {highImpact ? (
                <Badge
                  data-preview-high-impact-pill
                  variant="highlight"
                  className="h-5 shrink-0 rounded-full px-2 py-0 text-xs font-medium leading-5"
                >
                  High-impact
                </Badge>
              ) : null}
            </div>
            <SheetDescription
              data-preview-agency-strip
              className="-mx-6 mt-4 border-y border-taupe-400/70 px-6 py-2.5 font-cond text-xs font-semibold uppercase tracking-[0.02em] text-muted-foreground"
            >
              {[
                sourceShortLabel,
                sourceLabel || "Federal agency",
                bureauOrComponent,
              ]
                .filter(Boolean)
                .join(" • ")}
            </SheetDescription>
          </SheetHeader>

          {imageSrc ? (
            <img
              src={imageSrc}
              alt={item?.imageAlt || ""}
              width={1200}
              height={800}
              loading="lazy"
              className="mt-6 aspect-[3/2] w-full object-cover"
            />
          ) : null}

          <div className="flex flex-col gap-6 px-6 pb-6 pt-5">
            {loading ? (
              <p
                className="flex min-h-40 items-center justify-center gap-2 text-sm text-muted-foreground"
                role="status"
              >
                <LoaderCircleIcon
                  className="size-4 animate-spin"
                  aria-hidden="true"
                />
                Loading preview
              </p>
            ) : error ? (
              <div
                className="flex min-h-40 flex-col items-center justify-center gap-3 text-center"
                role="alert"
              >
                <p className="text-sm text-muted-foreground">{error}</p>
                <Button variant="outline" onClick={onRetry}>
                  <RotateCcwIcon data-icon="inline-start" />
                  Retry
                </Button>
              </div>
            ) : (
              <>
                {visibleMetadata.length === 0 &&
                (preview?.description || item?.description) ? (
                  <p className="font-serif text-lg italic leading-8 text-foreground/75">
                    {preview?.description || item?.description}
                  </p>
                ) : null}
                {stats.length > 0 ? (
                  <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                    {stats.map((stat) => (
                      <div key={stat.id}>
                        <dt className="font-cond text-xs font-semibold uppercase tracking-[0.02em] text-muted-foreground">
                          {stat.label}
                        </dt>
                        <dd className="mt-1 font-manuka text-4xl font-bold">
                          {stat.value}
                        </dd>
                        {stat.detail ? (
                          <dd className="mt-1 text-xs text-muted-foreground">
                            {stat.detail}
                          </dd>
                        ) : null}
                      </div>
                    ))}
                  </dl>
                ) : null}
                {visibleMetadata.length > 0 ? (
                  <section
                    aria-label="Use case details"
                    data-preview-field-stack
                    className="flex flex-col gap-0"
                  >
                    {visibleMetadata.map((field) => (
                      <Card
                        key={field.id}
                        data-preview-field-card
                        data-preview-field-label={field.label}
                        className="rounded-none border-0 border-t border-border/70 bg-muted/60 shadow-none first:rounded-t-lg first:border-t-0 last:rounded-b-lg"
                      >
                        <CardHeader className="gap-0 p-3 pb-0">
                          <CardTitle className="font-cond text-sm font-semibold leading-5 tracking-normal">
                            {field.label}
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="p-3 pt-1.5 text-sm leading-5 text-muted-foreground">
                          <DisplayFieldValue
                            field={field}
                            className="whitespace-pre-wrap break-words"
                          />
                        </CardContent>
                      </Card>
                    ))}
                  </section>
                ) : null}
              </>
            )}
          </div>
        </div>

        {showProfileAction && target ? (
          <SheetFooter className="shrink-0 border-t bg-background p-4">
            <Button asChild className="w-full">
              <Link
                to={targetHref(target)}
                onMouseEnter={preloadProfilePage}
                onFocusCapture={preloadProfilePage}
              >
                {agencyTarget ? "Go to agency profile" : "Open profile"}
                <ArrowRightIcon data-icon="inline-end" />
              </Link>
            </Button>
          </SheetFooter>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
