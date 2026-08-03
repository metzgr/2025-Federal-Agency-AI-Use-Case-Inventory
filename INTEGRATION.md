# Data Integration Guide

This guide is the contract for replacing the generic fixtures with another
product's data. The shortest safe integration is one adapter plus configuration
changes; catalog and profile components should not know which backend supplies
them.

In this repository, the production implementation is the federal inventory
adapter. It parses the two published CSV datasets, includes all individually
reported records and only affirmative consolidated COTS uses, and is passed
explicitly to `UiShellDataProvider`. The mock adapter remains test-only and is
never a production fallback.

The production adapter imports the CSVs as emitted asset URLs and loads them
only when a data-source method is first called. Concurrent callers share one
load, each caller retains independent cancellation, failed loads remain
retryable, and only a successfully built dataset is cached. Keep this boundary:
using Vite `?raw` imports would serialize more than 3 MB of inventory text into
startup JavaScript and restore a long module-evaluation task before first paint.
Evidence-segment search text is normalized and cached on first matching query,
not for every record during startup. Agency-profile related cards are likewise
materialized only when that agency profile is loaded. Preserve those lazy
boundaries when adding fields; eagerly cloning every record into every profile
roughly doubles the retained browser heap.

## Architecture

```text
host API / SDK / local data
          |
          v
  UiShellDataSource adapter  <-- normalization, validation, error mapping
          |
          v
 generic catalog/profile types
          |
          v
 routes, pages, and components
```

There are two independent concerns:

- `src/config/shell.config.ts` owns product wording, route patterns and builders,
  query behavior, enabled capabilities, and optional action callbacks.
- A `UiShellDataSource` implementation owns I/O and converts host records to
  the generic types consumed by the UI.

Public shell modules are exported through the `@/types`, `@/data`, and
`@/config` aliases. The underlying contract remains in
`src/types/ui-shell.ts` so it is easy to inspect in a copied folder.

Keep those concerns separate. Labels do not belong in API responses, and host
response types do not belong in components.

### Public API is a separate contract

This repository also exposes a same-origin, public inventory API. It is not a
`UiShellDataSource` implementation and its DTOs are not shell types. The
boundaries are deliberately layered:

```text
published CSV files
        |
        v
canonical federal inventory domain  <-- parsing, normalization, opaque IDs
        |                         |
        v                         v
UiShellDataSource mapping      public API DTO mapping + OpenAPI schemas
        |                         |
        v                         v
catalog/profile components     external clients and retrieval systems
```

`src/data/federal-inventory-domain.ts` owns the shared, platform-neutral source
normalization. The browser adapter maps those canonical records to
`CatalogItem`, `ContentProfile`, and the other shell types described below.
The server repository maps the same canonical records to explicit, versioned
public DTOs in `server/api-contract.ts`. Neither layer may leak raw CSV rows or
the other layer's response types into components.

The public API is unauthenticated and read-only. It accepts `GET`, `HEAD`, and
`OPTIONS`, uses opaque string identities, returns structured JSON errors for
machine routes, and never substitutes fixtures or an empty success response
for a failed corpus load. A successful query with no matches remains a `200`
response with an empty `data` array. The interactive `/api` page describes this
contract, `/api/openapi.json` is authoritative for DTO schemas, and
`/api/agent-guide.md` provides a compact agent-oriented workflow.

The semantic feed is a downstream indexing surface, not an inference or
matching service. APEX can compare strategic-priority text with
`semantic_text`, but it must preserve node identity and provenance and load the
complete detail record before treating a match as evidence. Consumers should
check `/api/v1/semantic/manifest` and perform a complete paginated refresh of
`/api/v1/semantic/nodes` only when `dataset_version` changes; the source has no
incremental change feed or tombstones.

## Data-source contract

The shell uses an asynchronous, string-ID contract:

```ts
interface UiShellDataSource {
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
    profileId: string,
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
```

`searchCatalog` and `loadProfile` are required. `searchProfileCatalog` provides
catalog-card results, facets, statistics, pagination, and evidence excerpts
within a profile scope; `searchProfile` provides navigable content results for
reading profiles. A missing optional method means the capability is unsupported
and its control must not render. Do not provide an optional method that always
returns dummy data.

Consult `src/types/ui-shell.ts` for the authoritative exported field list.
The conceptual records are:

- `CatalogItem`: one discoverable item, its summary metadata, optional stats,
  and an `EntityTarget` used for navigation or preview. `sourceTarget` may
  identify a separate parent or source profile for secondary navigation.
- `CatalogFacet`: a filter definition and its options. Requests carry selected
  option values; the adapter owns translating them to backend query syntax.
- `CatalogPage`: results plus pagination and available facet information.
- `CatalogMatch`: a matching excerpt or nested entity associated with a
  catalog item; it must have its own stable ID and target.
- `EntityTarget`: a typed destination expressed as shell identity, not an API
  URL. It may include a `previewId` for a catalog record that should open in the
  destination profile. The app config turns it into a client route.
- `ContentProfile`: profile header data, metadata, optional stats and sources,
  outline nodes, articles, and optional tabs.
- `ProfileNode`: a stable, nested navigation entry that selects profile content.
- `ProfileArticle`: content associated with a node, represented by a sequence of
  supported `ContentBlock` values. It may also carry `relatedItems` as complete
  `CatalogItem` values when the selected profile scope groups catalog records.
- `ContentBlock`: a discriminated union for prose, statements, lists,
  definitions, callouts, links, and stat grids.

## Adapter implementation

### 1. Normalize identity at the boundary

Convert every backend identifier once. The demo adapter exports
`normalizeSourceId(string | number)` through `@/data`; use it as supplied or
apply the same validation at the host boundary:

```ts
function toShellId(value: string | number): string {
  const id = String(value).trim();
  if (!id) throw new Error("Received an empty record ID");
  return id;
}
```

Do not use array indexes, titles, or mutable slugs as identity. A profile ID,
node ID, article ID, match ID, and facet value should remain stable between
requests so selection and deep links survive refreshes.

### 2. Forward cancellation

Every adapter method receives an `AbortSignal`. Forward it to the underlying
request:

```ts
const response = await fetch(url, { signal });
```

If the host client cannot accept a signal, check `signal.aborted` before and
after its request and throw an abort error. Do not convert an abort into an
empty page or user-facing server error. The catalog uses cancellation to keep a
slower, older query from replacing a newer result.

### 3. Fail closed

Reject non-success responses, invalid required fields, and unsupported content
instead of manufacturing data. Preserve useful context without exposing
secrets:

```ts
if (!response.ok) {
  throw new Error(`Catalog request failed (${response.status})`);
}
```

Expected distinctions:

- a successful query with zero matches returns an empty `items` array;
- an optional field that is absent stays absent;
- an unknown profile rejects with the adapter's not-found error convention;
- a transport, authorization, parsing, or validation problem rejects;
- an aborted request remains an abort.

The demo expresses invalid requests and missing IDs as `UiShellDataError` with
`INVALID_REQUEST` and `NOT_FOUND` codes respectively. A host adapter may use its
own typed errors as long as it preserves the same behavioral distinctions and
does not mask `AbortError`.

Never fall back to the included fixtures in production. Mock data is selected
explicitly for development and tests only.

### 4. Keep pagination and filters deterministic

Treat page indexes, page sizes, sort choices, query text, selected facets, and
stat filters as request inputs. Return enough page metadata for the UI to render
accurate controls. Reset to the first page when the query or a filter changes.
Do not append duplicate matches when lazily loading additional results.

If the backend uses cursors, keep cursor bookkeeping inside the adapter and
present the shell's exported page shape. If exact total counts are unavailable,
use the contract's supported continuation fields rather than inventing a total.

`CatalogPage.total` may be omitted when only `hasMore` is known; the shell then
shows page-relative counts and Previous/Next controls without claiming a final
page. For nested matches, set `CatalogItem.nextMatchPage` when
`initialMatches` is a complete known page. If the initial matches are only an
arbitrary preview, omit `nextMatchPage`; the shell safely replays page zero and
deduplicates it before advancing, avoiding skipped evidence.

### 5. Build a coherent profile

Each selectable outline node must resolve to an article or another documented
destination. Keep hierarchy in `ProfileNode` children and content in
`ProfileArticle`; do not infer structure from display punctuation in titles.

For URL hashes:

- use the node's stable ID as the source of deep-link identity;
- ensure duplicate labels still have distinct IDs;
- handle an absent or unknown hash with the shell's configured default node;
- keep profile search results targeted to a real node or article so selection
  is navigable.

Profiles may legitimately omit stats, sources, preview content, and search, and
may return an empty tabs array. Return absent optional values instead of empty
decorative objects. The included sparse fixture is the reference for graceful
degradation.

When a retained profile ID is only an alias, return its canonical
`redirectTarget`. The shell replaces the alias URL after a successful profile
load. Do not infer this target from an ID prefix in a page component. A record
that is canonically represented by a slideout can target its parent profile,
node/article category, tab, and its own opaque `previewId`.

A catalog record may preview one entity while its secondary source link opens a
different, scoped profile. Keep the preview destination in `CatalogItem.target`
and the parent destination in `CatalogItem.sourceTarget`; do not reconstruct a
parent route from labels in a component. When an article represents that
parent scope, `ProfileArticle.relatedItems` contains ordinary catalog items so
they preserve the same preview identity and metadata as catalog results.

The federal inventory uses this pattern for agency directories. One stable
profile represents the canonical agency, and node/article targets select an
exact reported bureau/component or COTS product/service. The source files do
not provide service IDs, so the adapter fingerprints the normalized reported
scope with its reporting kind and uses explicit not-reported sentinels for
blank values. It does not use array positions or fuzzy-merge differently
reported service names.

### 6. Map content explicitly

Prefer the narrowest supported block:

| Host content | Shell block |
| --- | --- |
| Paragraph or editorial text | prose |
| Short emphasized declaration | statement |
| Ordered or unordered items | list |
| Term/value pairs | definitions |
| Important bounded note | callout |
| Curated related resource | links |
| Small labeled metrics | stat grid |

Do not pass raw HTML into the shell. If a destination needs tables, media,
citations, or another structure, extend the `ContentBlock` union with a
discriminant, add an accessible renderer, and test unknown/malformed input.

## Configuration

Use `src/config/shell.config.ts` for product-level choices:

- product name, catalog title, helper text, and interface labels;
- top-level navigation, route patterns, and route builders;
- catalog page size, search threshold, debounce delay, and layout defaults;
- capability flags that correspond to implemented optional adapter methods;
- optional callbacks for host-owned actions.

The included defaults are a two-character minimum query, 250ms debounce,
30-item catalog pages, and 10-item match pages. Change these centrally to match
the host service rather than scattering request constants across components.

Keep UI behavior honest:

- An export button exists only when an export callback is configured.
- Preview is enabled only when `loadPreview` is implemented.
- Match expansion is enabled only when `loadCatalogMatches` is implemented.
- Profile search is enabled only when `searchProfile` is implemented.
- Catalog-card profile search is enabled only when `searchProfileCatalog` is
  implemented.
- Distribution controls require the distribution capability and non-empty
  `CatalogPage.distributions` data.
- Source controls render only for profiles/articles with usable source links.

If a capability flag and adapter method disagree, disable the capability and
fix the configuration; do not allow a control to fail only after interaction.
Components should consume the included `useShellCapabilities` result instead
of repeating their own method/flag checks.

## Routing and hosting

The standalone route contract is:

- `/` redirects to `/catalog`;
- `/catalog` contains discovery state;
- `/profiles/:profileId` loads one profile;
- `/api` renders the public API documentation page;
- `/api/openapi.json`, `/api/agent-guide.md`, `/api/health`, and `/api/v1/*`
  are owned by the public API runtime;
- a profile node, article, or tab may be addressed in the profile hash as
  `#node=...&article=...&tab=...`.
- a profile-scoped catalog preview may be addressed with the `preview` query
  parameter before that hash.

Use route builders from configuration for all internal navigation. The adapter
returns identity, never a hard-coded pathname. `BrowserRouter` reads Vite's
`BASE_URL`, so when embedding under a subpath, configure Vite's `base` and
verify a direct page load through the host server's SPA fallback.

If the host changes the catalog or profile paths, update `catalogPath` and
`profilePath` together with their corresponding builders and navigation links.
The profile pattern must retain a `:profileId` parameter.

Do not place access tokens or private service credentials in Vite environment
variables: browser bundles are public. Call a same-origin backend or another
properly authenticated public endpoint.

In this application, Node 22 is the production route owner. It serves the Vite
assets and SPA fallback for browser routes while handling `/api/*` before that
fallback. Unknown machine routes must return a JSON `404`, never `index.html`.
The exact `/api` path remains a browser route for the documentation page. Vite
only proxies the implemented machine endpoints during local development;
`pnpm dev` starts both processes, while `pnpm dev:web --port <port>` can run
Vite on an alternate port alongside `pnpm dev:server`.

Keep public API route construction and transport policy in the server layer,
not in `src/config/shell.config.ts` or a UI adapter. The server owns CORS,
caching and ETags, request validation, error envelopes, method restrictions,
OpenAPI generation, static-asset serving, and shutdown behavior. The shell
configuration continues to own only browser navigation and entity routes.
Review the Node 22 Cloud Foundry artifact and route-safety checks in
[DEPLOYMENT.md](./DEPLOYMENT.md) before any deployment is authorized.

## Suggested host adapter shape

For an adapter at `src/data/host-data-source.ts`:

```ts
import type {
  CatalogPage,
  CatalogRequest,
  ContentProfile,
  UiShellDataSource,
} from "@/types";

export class HostDataSource implements UiShellDataSource {
  async searchCatalog(
    request: CatalogRequest,
    signal: AbortSignal,
  ): Promise<CatalogPage> {
    const payload = await hostClient.search(mapCatalogRequest(request), signal);
    return mapCatalogPage(payload);
  }

  async loadProfile(
    profileId: string,
    signal: AbortSignal,
  ): Promise<ContentProfile> {
    const payload = await hostClient.profile(profileId, signal);
    return mapProfile(payload);
  }
}

export const hostDataSource = new HostDataSource();
```

Keep `mapCatalogRequest`, `mapCatalogPage`, `mapProfile`, and validation helpers
pure wherever possible. That makes the product-specific work easy to unit-test
without rendering the application.

At the application root, pass the instance through the included provider:

```tsx
import { UiShellDataProvider } from "@/data";
import { hostDataSource } from "@/data/host-data-source";

<UiShellDataProvider dataSource={hostDataSource}>
  <App />
</UiShellDataProvider>
```

Without an explicit `dataSource`, the provider deliberately uses
`mockDataSource` so the extracted shell remains runnable. Production entrypoints
must pass the host adapter explicitly; do not make runtime failures fall back to
the mock implementation.

For local development, `mockDataSource` is the ready-made instance and
`createMockDataSource({ latencyMs })` can make loading and cancellation visible.
The fixtures export a rich profile, a sparse profile, additional moderate
profiles, catalog items, and underlying catalog records. Keep these fixtures in
tests after a host adapter is added; they are useful contract examples, not a
production fallback.

## Acceptance checklist

An integration is ready when all of these are true:

- The shell builds with no import from the APEX frontend or backend.
- Full and sparse host records map without fixture-specific conditionals.
- Numeric, UUID, and slug-like source IDs remain stable string identities.
- Search and filters send the expected request and reset pagination correctly.
- A slower obsolete request cannot overwrite a newer result.
- Empty catalog, missing optional profile data, 404, server failure, malformed
  response, and abort all produce their intended distinct behavior.
- Every catalog target opens the correct preview or profile.
- Direct profile and profile-hash URLs work after a hard refresh.
- Optional controls are absent when their capability is not configured.
- No failed request displays fixture or fabricated content.
- Keyboard, focus, reduced-motion, mobile, test, typecheck, and production-build
  checks pass.

For this repository, the complete quality gate is:

```bash
pnpm test
pnpm test:e2e
pnpm typecheck
pnpm build
pnpm build:cf
```

The final command assembles the reviewable same-origin Node artifact; it does
not deploy or map a route.
