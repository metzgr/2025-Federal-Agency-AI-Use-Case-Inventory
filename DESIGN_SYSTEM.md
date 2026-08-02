# Design System

The shell preserves APEX's editorial catalog/profile language while keeping the
implementation backend-neutral. This document explains which details establish
that identity and where a new product can safely customize them.

## Design principles

- Use typography and spacing to establish hierarchy before adding color.
- Keep the page warm and quiet: taupe canvas, white reading surfaces, near-black
  type, hairline separators, and limited shadow.
- Make dense information scannable with condensed headings, small uppercase
  eyebrows, stable rails, and aligned metadata.
- Give long-form profile content room to read while keeping its outline close.
- Use animation to clarify entrance or selection, never to delay access.
- Preserve complete keyboard use, visible focus, semantic headings, contrast,
  and reduced-motion behavior.

## Color

Use semantic tokens in components whenever a role exists. Use a direct
`taupe-*` utility only for deliberate tonal nuance.

### Taupe ramp

| Token | Hex | Typical role |
| --- | --- | --- |
| `taupe-50` | `#fbfaf9` | near-white foreground or subtle surface |
| `taupe-100` | `#f3f1f1` | page canvas |
| `taupe-200` | `#e8e4e3` | muted surface and controls |
| `taupe-300` | `#d8d2d0` | borders and dividers |
| `taupe-400` | `#aba09c` | low-emphasis detail |
| `taupe-500` | `#7c6d67` | focus/ring and secondary marks |
| `taupe-600` | `#5b4f4b` | muted text |
| `taupe-700` | `#473c39` | strong secondary text |
| `taupe-800` | `#2b2422` | dark-mode muted surface |
| `taupe-900` | `#1d1816` | dark-mode card |
| `taupe-950` | `#0c0a09` | primary text and dark canvas |

### Light semantic roles

| Role | Value |
| --- | --- |
| background | `hsl(0 7.2% 94.9%)` (`taupe-100`) |
| foreground | `hsl(20 13.8% 4.1%)` (`taupe-950`) |
| card / popover | white |
| primary | `taupe-950` |
| primary foreground | `taupe-50` |
| secondary / muted | `taupe-200` |
| muted foreground | `taupe-600` |
| accent | `hsl(6 9% 92.5%)` |
| border / input | `taupe-300` |
| ring | `taupe-500` |
| selection highlight | `#d2bd7d` |

The destructive token is reserved for real destructive or failed states, not
general emphasis. Add product colors as named semantic roles and verify their
contrast; do not scatter one-off hex values through components.

The shell includes dark token counterparts for primitives, but the catalog and
profile experience is designed and tested primarily as a warm light interface.
Do not advertise a dark-mode capability unless the complete experience has
been reviewed in that mode.

## Typography

### Exact font setup

The application document loads Adobe Fonts kit `gmm6bgq`:

```html
<link rel="stylesheet" href="https://use.typekit.net/gmm6bgq.css" />
```

The stylesheet registers the separately licensed display face:

```css
@font-face {
  font-family: "Manuka";
  src: url("/fonts/manuka/manuka-bold.woff2") format("woff2");
  font-weight: 700;
  font-style: normal;
  font-display: swap;
}
```

Font roles:

| Role / utility | Stack | Use |
| --- | --- | --- |
| `font-manuka` | `Manuka`, sans-serif | mastheads, profile titles, large stats |
| `font-sans` | `franklin-gothic`, system-ui, sans-serif | body and interface copy |
| `font-display` | `franklin-gothic-condensed`, sans-serif | section/detail headings |
| `font-compressed` | `franklin-gothic-compressed`, sans-serif | compact uppercase eyebrows |
| `font-cond` | `franklin-gothic-condensed`, sans-serif | numeric and compact stat roles |
| `font-serif` | `century-old-style-std`, Georgia, serif | selective editorial prose |
| `font-schoolbook` | `century-schoolbook`, Century Schoolbook, Georgia, serif | optional system editorial accent |

Kit `gmm6bgq` provides Franklin Gothic at weights 400, 500, 600, and 700
(including italics); Franklin Gothic Condensed at 400, 500, and 600 (including
italics); Franklin Gothic Compressed at 400 and 600; and Century Old Style at
400 roman/italic and 700 roman. `century-schoolbook` is a local/system fallback
role, not a bundled font from this shell.

Mānuka is intentionally narrow in use. Applying it to paragraphs or ordinary
controls weakens hierarchy and readability. Franklin Gothic is the workhorse.
Century Old Style should signal a curated narrative passage, not all content.

The included system fallbacks keep the interface usable when Adobe Fonts is
blocked, but line breaks and density can change. Test important layouts both
with and without the hosted kit.

### Font licensing

The Mānuka file is not MIT-licensed and may only travel to products covered by
the owner's license. The Adobe kit remains a hosted service governed by its own
account, web-project, and domain settings. See `THIRD_PARTY_NOTICES.md` before
deploying or sharing the shell.

No Copernicus, Neue Montreal, GT America trial, or other trial font files are
part of this shell.

## Type hierarchy

- Use a large Mānuka title as the page's visual anchor.
- Pair it with a compressed uppercase eyebrow when the content needs category
  or context.
- Use condensed headings for profile sections and selected detail titles.
- Keep interface labels short and sans-serif; reserve all-caps for small
  metadata, not long prose.
- Use tabular alignment or the condensed role for comparable statistics.
- Maintain readable prose width and line height in profile articles.

Responsive type should use `clamp()` or breakpoint steps so long titles wrap
without clipping. Preserve the small bottom allowance used by Mānuka glyphs;
aggressive overflow clipping can cut off its baseline.

## Surfaces, borders, and shape

- The page background is `taupe-100`; primary reading cards are white.
- The default radius is `0.5rem`; medium and small radii subtract two and four
  pixels respectively.
- Prefer one-pixel `taupe-300` borders and rules over stacked shadows.
- Reserve elevation for transient overlays such as dialogs, sheets, and
  popovers.
- Keep selected states visible through tone, border, and typography rather than
  color alone.

## Layout

The catalog is a discovery surface: query and facet controls precede results,
the layout toggle does not change result meaning, and pagination remains stable
as cards switch between grid and list.

The profile is a reading surface: a masthead and summary lead into a two-pane
desktop layout with a navigable outline and an article pane. On small screens,
the same hierarchy collapses into a single flow without losing node selection
or deep linking. Optional sections disappear cleanly; empty frames are not
placeholders for absent data.

Use consistent content gutters and align rules, labels, card edges, and article
text to a small number of shared axes. The visual character depends more on
that alignment and negative space than on decoration.

## Motion

Three entrance roles share an expo-out easing curve
`cubic-bezier(0.16, 1, 0.3, 1)`:

- `rise-in`: supporting content fades while rising 12px over about 550ms;
- `title-reveal`: a primary title rises from behind a masked baseline over about
  900ms;
- `rule-draw`: a structural hairline scales left-to-right over about 500ms.

Stagger only the first meaningful view. Search, filtering, pagination, and
outline navigation should respond promptly and should not replay theatrical
entrances. Under `prefers-reduced-motion: reduce`, remove these animations and
avoid motion-dependent communication.

## Interaction and accessibility

- Use Radix/shadcn-style primitives for dialogs, sheets, tabs, labels, and
  popovers so focus management and keyboard behavior remain consistent.
- Use Lucide icons and pair ambiguous icon-only actions with an accessible name
  and tooltip where useful.
- Do not remove focus outlines without supplying an equally visible semantic
  ring.
- Keep touch targets practical even when the visual control is compact.
- Announce asynchronous status appropriately and restore useful focus after
  overlays close.
- A content preview must never be the only route to the full profile.
- Scrollbars may be visually quiet, but scrollable regions must remain usable
  with keyboard, touch, trackpad, and mouse.

## Safe customization order

1. Change product copy and navigation in `src/config/shell.config.ts`; map
   entity kind labels in the adapter.
2. Change semantic tokens and validate contrast.
3. Adjust type roles while keeping their hierarchy and licensed-source rules.
4. Adjust spacing, radius, and density tokens.
5. Change composed page layout only after verifying full and sparse fixtures at
   mobile and desktop widths.

Avoid replacing primitives or introducing new component libraries for a simple
rebrand. Do not paste Tailwind Plus source components into the shell; no such
source is required to use or maintain the included design tokens.
