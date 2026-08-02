import type { CatalogFilterValue } from "@/types";

export const CATALOG_FILTER_PARAM_IDS = [
  "agency",
  "topic",
  "stage",
  "impact",
  "classification",
] as const;

const MULTIPLE_FILTER_PARAM_IDS = new Set<string>(["topic", "classification"]);

export interface CatalogUrlState {
  query: string;
  filters: Record<string, CatalogFilterValue>;
  page: number;
  previewId?: string;
}

export function parseCatalogUrlState(params: URLSearchParams): CatalogUrlState {
  const filters: Record<string, CatalogFilterValue> = {};
  for (const facetId of CATALOG_FILTER_PARAM_IDS) {
    const values = params
      .getAll(facetId)
      .map((value) => value.trim())
      .filter(Boolean);
    if (values.length === 1) {
      filters[facetId] = MULTIPLE_FILTER_PARAM_IDS.has(facetId)
        ? values
        : values[0];
    } else if (values.length > 1) filters[facetId] = [...new Set(values)];
  }

  const rawPage = Number.parseInt(params.get("page") || "1", 10);
  const previewId = params.get("preview")?.trim() || undefined;

  return {
    query: params.get("q") || "",
    filters,
    page: Number.isFinite(rawPage) && rawPage > 0 ? rawPage - 1 : 0,
    previewId,
  };
}

export function setCatalogQueryParam(
  params: URLSearchParams,
  query: string,
): void {
  if (query.trim()) params.set("q", query);
  else params.delete("q");
  params.delete("page");
}

export function setCatalogFilterParam(
  params: URLSearchParams,
  facetId: string,
  value: CatalogFilterValue,
): void {
  params.delete(facetId);
  const values = Array.isArray(value) ? value : value ? [value] : [];
  for (const valueId of values) {
    const normalizedValue = valueId.trim();
    if (normalizedValue) params.append(facetId, normalizedValue);
  }
  params.delete("page");
}

export function setCatalogPageParam(
  params: URLSearchParams,
  zeroBasedPage: number,
): void {
  if (zeroBasedPage > 0) params.set("page", String(zeroBasedPage + 1));
  else params.delete("page");
}

export function setCatalogPreviewParam(
  params: URLSearchParams,
  itemId?: string,
): void {
  if (itemId) params.set("preview", itemId);
  else params.delete("preview");
}
