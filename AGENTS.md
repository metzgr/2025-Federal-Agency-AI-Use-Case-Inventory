# UI Shell Agent Guidance

## Mission

Adapt this shell to a new product while preserving a clear boundary between
host data and reusable UI. Optimize for truthful states, stable navigation,
accessibility, and a small integration surface. Do not assume the destination
product resembles APEX or uses numeric IDs.

## Read before changing anything

1. Read `README.md` for the runnable demo and license boundary.
2. Read `INTEGRATION.md` for the data contract and acceptance cases.
3. Read `DESIGN_SYSTEM.md` before changing tokens, fonts, layout, or motion.
4. Inspect `src/config/shell.config.ts`, `src/types/ui-shell.ts`, the mock
   adapter at `src/data/mock-data-source.ts`, its provider, and both full and
   sparse fixtures.
5. Run the current demo and its tests before replacing data.

## Non-negotiable integration rules

- Map the host product only inside a module that implements
  `UiShellDataSource`. Pages and shared components consume shell types, never
  raw API, ORM, generated-client, or database types.
- Normalize source identifiers to stable, non-empty strings in the adapter.
  The shell exports `normalizeSourceId` as a reference helper. IDs are opaque:
  do not parse them as numbers or derive meaning from them.
- Honor every supplied `AbortSignal`. Pass it to `fetch` or the host client and
  stop downstream work when it is aborted.
- Reject unavailable or malformed data with a real error. Never replace a
  failed response with fixtures, placeholder prose, invented metrics, or an
  empty success result.
- Preserve the distinction between loading, no results, missing optional data,
  not found, and request failure.
- Enable optional UI only when its adapter method and required data are both
  present. Hidden is more truthful than a control that cannot complete.
- Keep route construction in `src/config/shell.config.ts`. Adapter results provide
  `EntityTarget` values and stable IDs, not backend-generated application URLs.
- Treat source links as untrusted external inputs. Supply valid `http:` or
  `https:` URLs and retain safe link attributes in the renderer.
- Render only supported `ContentBlock` variants. If the host has richer
  content, add and test an explicit block type instead of injecting arbitrary
  HTML.

## Recommended adaptation sequence

1. Rename product-facing brand copy, navigation, and routes in
   `src/config/shell.config.ts` without changing mock behavior. Map entity kind
   labels in the adapter.
2. Write mapping functions from host responses to shell types and unit-test
   them with realistic full, sparse, malformed, and empty examples.
3. Implement the required catalog and profile methods. Add optional methods one
   capability at a time.
4. Pass the host adapter to the root `UiShellDataProvider` in place of the
   default mock implementation.
5. Verify direct URLs, browser history, node hashes, pagination, cancellation,
   retries, and small screens.
6. Only then extend content blocks, slots, or styling.

## Product and UI boundaries

The reusable core covers catalog discovery and one profile's structured
content. Product-specific dashboards, analytics, editors, exports,
authentication, maps, charts, and provenance-review tools are out of scope
unless the destination explicitly needs them. Add such experiences through a
typed profile tab, renderer extension, or host-owned route; do not couple them
to the base catalog contract.

Preserve these visual traits unless rebranding is intentional:

- semantic taupe surfaces and restrained color use;
- Mānuka for high-impact display text only;
- Franklin Gothic for interface and body copy;
- Century Old Style for selective editorial prose;
- compact uppercase eyebrow labels;
- hairline borders, generous negative space, and limited elevation;
- motion that explains hierarchy and is disabled by reduced-motion settings.

Use the included primitives and Lucide icons. Do not copy Tailwind Plus source
components into this folder. Do not add trial font files or assume that the
bundled font license transfers to a new owner.

## Quality gate

Run all of the following from the repository root:

```bash
pnpm test
pnpm test:e2e
pnpm typecheck
pnpm build
```

Then manually verify:

- catalog browse, search, filters, layout switch, pagination, and no-results;
- preview and match UI only when those capabilities are enabled;
- a complete profile and the sparse fixture;
- profile node selection, direct hash links, tabs, and profile search;
- slow requests, fast successive searches, aborts, errors, and retry;
- keyboard-only use, visible focus, landmarks, headings, and labels;
- reduced motion and representative mobile and desktop widths;
- every visible action completes, navigates, or is deliberately absent.

Do not solve failing tests by weakening trust behavior, skipping error states,
or hard-coding fixture-specific answers.

## Handoff discipline

- Keep the root application independently installable and buildable.
- Keep the lockfile and documentation synchronized with runtime behavior.
- Do not include `node_modules`, `dist`, caches, screenshots, test reports, or
  generated zip archives in a handoff.
- Preserve `licenses/ui-shell/LICENSE` and `THIRD_PARTY_NOTICES.md` in every
  copy of the migrated shell source.
- Before external distribution, have the license holder verify Mānuka and Adobe
  Fonts rights for the destination product and deployment domains.
