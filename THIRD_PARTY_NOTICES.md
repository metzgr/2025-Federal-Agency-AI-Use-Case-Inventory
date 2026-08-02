# Third-Party and Asset Notices

This file separates the shell's MIT-licensed code from assets and services that
have their own terms. It is informational and is not a substitute for reviewing
the applicable licenses or obtaining legal advice.

## Shell source code

The source code brought into this repository from the portable UI shell is
provided under the MIT License in `licenses/ui-shell/LICENSE`. That scoped
license does not state or imply a license for the federal inventory data,
reporting instructions, validation materials, or other upstream repository
content.

## Mānuka Bold

`public/fonts/manuka/manuka-bold.woff2` is Mānuka Bold by Klim Type Foundry.
It is proprietary font software, licensed separately to the existing license
holder, and is **not** granted under the shell's MIT License.

Its presence in this private handoff does not transfer a font license. Before
copying, deploying, redistributing, or publishing the shell, confirm that the
recipient, product, usage, traffic, and deployment arrangement are permitted by
the applicable Klim license. If they are not, remove the file and replace the
`font-manuka` role with a properly licensed face.

Do not upload this font file to a public template repository or package registry
solely because the surrounding source is MIT-licensed.

## Adobe Fonts / Typekit

The application references Adobe Fonts web project/kit `gmm6bgq` through:

```text
https://use.typekit.net/gmm6bgq.css
```

The kit supplies these CSS families used by the shell:

- `franklin-gothic`
- `franklin-gothic-condensed`
- `franklin-gothic-compressed`
- `century-old-style-std`

Those fonts are not bundled in this folder. Their delivery and use are governed
by Adobe's terms and by the web project's account and allowed-domain settings.
The license holder must verify that every destination domain is covered. A new
owner should create and configure their own Adobe Fonts web project if the
existing kit cannot lawfully or operationally cover their deployment.

## Trial and unrelated font files

No Copernicus trial, GT America trial, Neue Montreal, or other trial/unrelated
font files from the APEX frontend are included in this shell. Do not copy them
into the shell as a fallback. Use system fonts or appropriately licensed webfont
files instead.

## Tailwind Plus design reference

APEX's taupe palette was originally adapted from the Tailwind Plus “Oatmeal”
design reference. This shell contains only its own runtime color tokens and
independently maintained React components. It does **not** contain or require
the Tailwind Plus reference project, template source, or licensed component
files.

Do not add Tailwind Plus source files to a redistributable version of this
folder unless the proposed distribution is independently permitted by the
relevant Tailwind Plus license.

## Open-source packages

The shell's package manifest is the authoritative list of installed packages
and versions. It includes open-source work from the React, Vite, TypeScript,
Tailwind CSS, Radix UI, shadcn/ui ecosystem, Lucide, and related utility and
testing projects. These dependencies remain subject to their own licenses; the
MIT License for this shell does not replace those terms.

`pnpm-lock.yaml` records the resolved dependency graph. For a distribution that
requires an exhaustive notices bundle or software bill of materials, generate
it from that lockfile with the destination organization's approved license
scanner and review the result before release.

## Redistribution checklist

- Preserve `licenses/ui-shell/LICENSE` and this notice file.
- Verify Mānuka rights for the recipient and intended use, or remove/replace it.
- Verify Adobe Fonts account and domain coverage, or configure a new kit.
- Confirm that no trial fonts or Tailwind Plus source were added during
  adaptation.
- Review current dependency licenses from the lockfile.
- Exclude `node_modules`, build output, caches, test reports, and generated
  archives from the source handoff.
