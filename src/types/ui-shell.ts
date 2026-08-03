/**
 * Public, backend-neutral contracts for the UI shell.
 *
 * IDs deliberately remain strings at this boundary. An adapter may accept
 * numeric IDs from its source system, but it must normalize them before
 * returning data to the shell.
 */

export type UiShellId = string;

export type CatalogFilterValue = string | string[] | undefined;

export type CatalogSort =
  | "relevance"
  | "explore"
  | "title-asc"
  | "title-desc"
  | "agency-asc"
  | "impact-first"
  | "stage-order";

export interface EntityTarget {
  profileId: UiShellId;
  nodeId?: UiShellId;
  articleId?: UiShellId;
  tabId?: UiShellId;
  /** Optional catalog record to open in the destination profile's preview. */
  previewId?: UiShellId;
}

export interface DisplayBadge {
  id: UiShellId;
  label: string;
  tone?: "neutral" | "accent";
}

export interface DisplayField {
  id: UiShellId;
  label: string;
  value: string;
  href?: string;
}

export interface DisplayStat {
  id: UiShellId;
  label: string;
  value: string | number;
  detail?: string;
}

export interface SourceLink {
  id: UiShellId;
  label: string;
  href: string;
  byline?: string;
  note?: string;
}

export interface CatalogRequest {
  query?: string;
  /** Zero-based page index. */
  page?: number;
  pageSize?: number;
  filters?: Record<string, CatalogFilterValue>;
  sort?: CatalogSort;
}

export interface CatalogFacetOption {
  id: UiShellId;
  label: string;
  count: number;
}

export interface CatalogFacet {
  id: UiShellId;
  label: string;
  placeholder?: string;
  selection: "single" | "multiple";
  options: CatalogFacetOption[];
}

export interface CatalogStatFilter {
  id: UiShellId;
  label: string;
  count: number;
  /** Omit selection for an unfiltered/all-items tile. */
  selection?: {
    facetId: UiShellId;
    valueId: UiShellId;
  };
}

export interface CatalogMatch {
  id: UiShellId;
  itemId: UiShellId;
  label?: string;
  title?: string;
  excerpt: string;
  matchedField?: string;
  target: EntityTarget;
}

export interface CatalogItem {
  id: UiShellId;
  kindId: UiShellId;
  kindLabel: string;
  title: string;
  subtitle?: string;
  description?: string;
  eyebrow?: string;
  sourceLabel: string;
  /** Compact source identity used where the full source label is also shown. */
  sourceShortLabel?: string;
  byline?: string;
  imageUrl?: string;
  imageAlt?: string;
  badges?: DisplayBadge[];
  metadata?: DisplayField[];
  stats?: DisplayStat[];
  /** Stable facet values used for scoped catalog controls such as stage filters. */
  filterValues?: Record<UiShellId, UiShellId[]>;
  /** Optional parent/source profile used by secondary catalog navigation. */
  sourceTarget?: EntityTarget;
  target: EntityTarget;
  matchCount: number;
  initialMatches: CatalogMatch[];
  /** Page to request after initialMatches. Omit to safely replay page zero. */
  nextMatchPage?: number;
}

export interface DistributionGroup {
  id: UiShellId;
  label: string;
  count: number;
  /** Optional parent category used to visually group related distributions. */
  categoryId?: UiShellId;
  /** Compact label for dense visualizations such as agency bubbles. */
  shortLabel?: string;
  /** Truthful component counts that make up this distribution. */
  breakdown?: Array<{
    id: UiShellId;
    label: string;
    count: number;
  }>;
  /** The filter selection represented by this distribution group. */
  selection?: {
    facetId: UiShellId;
    valueId: UiShellId;
  };
}

export interface CatalogPage {
  query: string;
  items: CatalogItem[];
  /** Omit when the backend can provide continuation but not an exact count. */
  total?: number;
  /** Zero-based page index. */
  page: number;
  pageSize: number;
  hasMore: boolean;
  facets: CatalogFacet[];
  stats: CatalogStatFilter[];
  distributions?: DistributionGroup[];
}

export interface CatalogMatchRequest {
  itemId: UiShellId;
  query: string;
  /** Zero-based page index. */
  page?: number;
  pageSize?: number;
}

export interface CatalogMatchPage {
  itemId: UiShellId;
  query: string;
  matches: CatalogMatch[];
  total?: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface ProfilePreview {
  target: EntityTarget;
  kindLabel?: string;
  title: string;
  description?: string;
  sourceLabel?: string;
  /** Compact source identity used where the full source label is also shown. */
  sourceShortLabel?: string;
  byline?: string;
  badges?: DisplayBadge[];
  metadata?: DisplayField[];
  stats?: DisplayStat[];
}

export interface ProfileNode {
  id: UiShellId;
  label: string;
  title?: string;
  kindLabel?: string;
  articleId?: UiShellId;
  children?: ProfileNode[];
}

export interface ProseBlock {
  id: UiShellId;
  type: "prose";
  heading?: string;
  paragraphs: string[];
}

export interface StatementBlock {
  id: UiShellId;
  type: "statement";
  label?: string;
  statement: string;
  attribution?: string;
}

export interface ListBlockItem {
  id: UiShellId;
  title?: string;
  text: string;
  target?: EntityTarget;
}

export interface ListBlock {
  id: UiShellId;
  type: "list";
  heading?: string;
  style?: "bullet" | "number";
  items: ListBlockItem[];
}

export interface DefinitionEntry {
  id: UiShellId;
  term: string;
  definition: string;
}

export interface DefinitionsBlock {
  id: UiShellId;
  type: "definitions";
  heading?: string;
  entries: DefinitionEntry[];
}

export interface CalloutBlock {
  id: UiShellId;
  type: "callout";
  heading?: string;
  text: string;
  tone?: "neutral" | "accent";
}

export interface LinkItem {
  id: UiShellId;
  label: string;
  href: string;
  description?: string;
}

export interface LinksBlock {
  id: UiShellId;
  type: "links";
  heading?: string;
  links: LinkItem[];
}

export interface StatsBlock {
  id: UiShellId;
  type: "stats";
  heading?: string;
  stats: DisplayStat[];
}

export type ContentBlock =
  | ProseBlock
  | StatementBlock
  | ListBlock
  | DefinitionsBlock
  | CalloutBlock
  | LinksBlock
  | StatsBlock;

export interface ProfileArticle {
  id: UiShellId;
  nodeId?: UiShellId;
  title: string;
  eyebrow?: string;
  summary?: string;
  blocks: ContentBlock[];
  sources?: SourceLink[];
  /** Catalog records related to this article's selected scope. */
  relatedItems?: CatalogItem[];
}

export type ProfileTab =
  | {
      id: UiShellId;
      label: string;
      kind: "articles";
      /** Omit to make every profile article available in this tab. */
      articleIds?: UiShellId[];
    }
  | {
      id: UiShellId;
      label: string;
      kind: "blocks";
      blocks: ContentBlock[];
    };

export interface ContentProfile {
  id: UiShellId;
  /** Canonical destination when this profile ID is retained only as an alias. */
  redirectTarget?: EntityTarget;
  kindLabel: string;
  title: string;
  subtitle?: string;
  description?: string;
  eyebrow?: string;
  sourceLabel?: string;
  byline?: string;
  imageUrl?: string;
  imageAlt?: string;
  badges?: DisplayBadge[];
  metadata?: DisplayField[];
  stats?: DisplayStat[];
  sources?: SourceLink[];
  outline: ProfileNode[];
  articles: ProfileArticle[];
  tabs: ProfileTab[];
  defaultTabId?: UiShellId;
  defaultArticleId?: UiShellId;
}

export interface ProfileSearchRequest {
  profileId: UiShellId;
  query: string;
  /** Zero-based page index. */
  page?: number;
  pageSize?: number;
}

export interface ProfileSearchResult {
  id: UiShellId;
  profileId: UiShellId;
  articleId?: UiShellId;
  nodeId?: UiShellId;
  title: string;
  excerpt: string;
  matchedField?: string;
  target: EntityTarget;
}

export interface ProfileSearchPage {
  profileId: UiShellId;
  query: string;
  results: ProfileSearchResult[];
  total?: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

/** Catalog-card search scoped to one profile and, optionally, one article. */
export interface ProfileCatalogRequest extends CatalogRequest {
  profileId: UiShellId;
  articleId?: UiShellId;
}

export interface UiShellDataSource {
  searchCatalog(
    request: CatalogRequest,
    signal: AbortSignal,
  ): Promise<CatalogPage>;
  loadCatalogMatches?(
    request: CatalogMatchRequest,
    signal: AbortSignal,
  ): Promise<CatalogMatchPage>;
  loadPreview?(
    target: EntityTarget,
    signal: AbortSignal,
  ): Promise<ProfilePreview>;
  loadProfile(
    profileId: UiShellId,
    signal: AbortSignal,
  ): Promise<ContentProfile>;
  searchProfileCatalog?(
    request: ProfileCatalogRequest,
    signal: AbortSignal,
  ): Promise<CatalogPage>;
  searchProfile?(
    request: ProfileSearchRequest,
    signal: AbortSignal,
  ): Promise<ProfileSearchPage>;
}
