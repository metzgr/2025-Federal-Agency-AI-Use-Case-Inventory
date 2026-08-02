const NON_WORD = /[^a-z0-9]+/gi;

export function normalizedSearchText(value: string): string {
  return value.toLowerCase().replace(NON_WORD, " ").trim().replace(/\s+/g, " ");
}

export function includesSearchText(value: string, query: string): boolean {
  const needle = normalizedSearchText(query);
  return needle.length === 0 || normalizedSearchText(value).includes(needle);
}

export function escapedSearchPattern(query: string): RegExp | null {
  const needle = query.trim();
  if (!needle) return null;
  return new RegExp(`(${needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi");
}
