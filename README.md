# 2025-Federal-Agency-AI-Use-Case-Inventory
This 2025 Federal Agency Artificial Intelligence (AI) Use Case Inventory repository consolidates AI use case inventories from across U.S. Federal agencies, consistent with Section 5 of Executive Order (EO) 13960, “Promoting the Use of Trustworthy Artificial Intelligence in the Federal Government,” and pursuant to the Advancing American AI Act and OMB Memorandum M-25-21, “Accelerating Federal Use of AI through Innovation, Governance, and Public Trust.” This repository demonstrates American leadership in AI and provides transparency into how Federal agencies are using AI technology to improve their services to the public.

## Overview
Federal agencies, with limited exceptions, are required to conduct annual inventories of their AI use cases and make this information publicly available. Federal agencies are to post a machine-readable CSV of all publicly releasable use cases on their agency’s website. For more information, please review the Reporting Instructions folder for OMB’s guidance to agencies.
Of note, OMB compiled this repository from agencies’ publicly available inventories. A link to each of those agency-hosted inventories is provided in the Data Sourcing Summary file in the Validation folder. For questions about this repository, please contact the maintainers at OFCIO_AI@omb.eop.gov. For agency or use case-specific inquiries, please contact the relevant agency.

## Local Catalog App
This repository includes a responsive Vite/React catalog and profile experience
for the published CSV data. The catalog exposes all 3,611 individually reported
AI use cases plus the 468 consolidated commercial off-the-shelf (COTS) rows
where an agency affirmatively reported use. The two reporting models remain
clearly labeled and can be searched or filtered by reporting type and agency;
individual records can also be filtered by topic, stage, classification, and
high-impact status.

Local development requires Node.js 22 and pnpm 10. `pnpm dev` starts the API
server and Vite development server together; Vite proxies the machine-facing
API paths to the local Node process.

```bash
pnpm install
pnpm dev
```

If another Vite app is already using the default port, run the two processes in
separate terminals and give only Vite an alternate port:

```bash
pnpm dev:server
```

```bash
pnpm dev:web --port 5187 --strictPort
```

The root URL redirects to `/catalog`. Agency profiles are available at
`/profiles/:profileId`, with profile sections encoded in the URL hash and an
optional `preview` query parameter for an open use-case slideout. Retained
individual-record profile URLs resolve to that canonical agency/category
location. Public API documentation is available at `/api` on the same origin.
Run the complete local quality gate with:

```bash
pnpm test
pnpm test:e2e
pnpm typecheck
pnpm build
pnpm build:cf
```

After `pnpm build`, `pnpm preview` serves the production browser bundle and
public API together at `http://127.0.0.1:4173`.

The UI is connected to the repository CSVs through a typed data-source adapter;
pages and components do not consume raw CSV rows. See [INTEGRATION.md](./INTEGRATION.md)
and [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) for the adapter and presentation
contracts. UI-shell source licensing and separately licensed font notices are
documented in [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).

Production builds emit the two inventories as independently cacheable CSV
assets instead of embedding them in startup JavaScript. `pnpm build` also
enforces a 500 KB JavaScript chunk budget and verifies that inventory rows have
not leaked back into a script bundle.

## Public Read-only API

The application exposes the published inventory through a public,
unauthenticated, read-only JSON API. It accepts only `GET`, `HEAD`, and
`OPTIONS`; consumers do not need an API key. In production, the Node 22 process
serves both the built catalog and `/api/*` so browser and machine clients use
the same origin.

| Resource | Purpose |
| --- | --- |
| `/api` | Interactive API documentation |
| `/api/openapi.json` | OpenAPI 3.1 contract |
| `/api/agent-guide.md` | Compact integration guide for AI agents |
| `/api/health` | Readiness, dataset version, and record count |
| `/api/v1/use-cases` | Paginated, filterable normalized use-case records |
| `/api/v1/use-cases/{id}` | One complete record by opaque, URL-encoded ID |
| `/api/v1/facets` | Supported filter values and corpus counts |
| `/api/v1/semantic/manifest` | Corpus version and synchronization policy |
| `/api/v1/semantic/nodes` | Paginated text nodes for embedding or reranking |

List endpoints support `limit` and `offset`; use-case and semantic-node lists
also support `q`, `reporting_type`, `agency`, `topic`, `classification`,
`development_stage`, and `high_impact`. Consult the OpenAPI document for the
authoritative request and response schemas.

For APEX or another retrieval system, fetch the semantic manifest first. When
`dataset_version` changes, page through the complete semantic-node feed,
embed or rerank each node's `semantic_text` against strategic-priority text,
and retain its opaque identity, content hash, and provenance. Fetch the
corresponding detail record before presenting a match as evidence or citing
it. The source inventory does not provide incremental changes or tombstones,
so consumers should perform a full paginated refresh only when the manifest
version changes.

The API and catalog share canonical normalization code, but their public API
DTOs and the UI shell's `UiShellDataSource` types remain separate contracts.
See [INTEGRATION.md](./INTEGRATION.md) for that boundary. Build and review the
Cloud Foundry artifact using [DEPLOYMENT.md](./DEPLOYMENT.md); do not map the
production route without explicit deployment approval.

## Repository Structure
- Reporting Instructions
  - Guidance_on_2025_Agency_Artificial_Intelligence_Reporting.pdf
- Data
  - 2025_individually_reported_AI_use_cases.csv
  - 2025_individually_reported_AI_use_cases.xls
  - 2025_consolidated_COTS_AI_use_cases.csv
  - 2025_consolidated_COTS_AI_use_cases.xls
- Validation
  - README.md
  - data_dictionary.md
  - data_dictionary.json
  - data_sourcing_summary.md
  - data_standardization_report.md
  - data_standardization_report_COTS_AI.md

## Summary
As of April 13, 2026, the following represents a summary of the current repository:
- 56 total agency submissions providing individually reported use cases, consolidated commercial off-the-shelf (COTS) AI use cases, or confirmation to OMB that AI is not being used
- 41 agency submissions for individually reported AI use cases
- 46 agency submissions for consolidated COTS AI use cases
- 3,611 individually-reported AI use cases (all stages of development)
- 445 high-impact AI use cases
- 2 agencies that affirmatively reported no use of AI

|Agency|Total Publicly Reported AI Use Cases|Deployed and Piloted AI Use Cases|High-Impact Use Cases|Reporting on Consolidated COTS AI Use Cases|
|-|-|-|-|-|
|Department of Agriculture|162|86|4|Y|
|Department of Commerce|223|223|0|Y|
|Department of Education|56|56|0|N|
|Department of Energy|340|176|29|Y|
|Department of Health and Human Services|447|255|2|Y|
|Department of Homeland Security|238|118|55|Y|
|Department of Housing and Urban Development|11|6|0|Y|
|Department of Justice|314|188|114|N|
|Department of Labor|41|23|1|Y|
|Department of State|60|28|3|Y|
|Department of the Interior|247|129|0|Y|
|Department of Transportation|70|17|0|Y|
|Department of the Treasury|129|48|4|Y|
|Department of Veterans Affairs|367|159|215|Y|
|Environmental Protection Agency|29|14|2|Y|
|General Services Administration|49|20|0|Y|
|National Aeronautics and Space Administration|425|47|1|Y|
|National Science Foundation|17|6|0|N|
|Nuclear Regulatory Commission|4|2|0|N|
|Office of Personnel Management|This agency has no individual AI use cases to report|This agency has no individual AI use cases to report|This agency has no individual AI use cases to report|Y|
|Small Business Administration|34|4|0|Y|
|Social Security Administration|33|31|9|Y|
|Committee for Purchase from People Who are Blind or Significantly Disabled|This agency has no individual AI use cases to report|This agency has no individual AI use cases to report|This agency has no individual AI use cases to report|Y|
|Commodity Futures Trading Commission|3|2|0|N|
|Consumer Financial Protection Bureau|Reported to OMB their agency does not use AI|Reported to OMB their agency does not use AI|Reported to OMB their agency does not use AI|Reported to OMB their agency does not use AI|
|Court Services and Offender Supervision Agency|This agency has no individual AI use cases to report|This agency has no individual AI use cases to report|This agency has no individual AI use cases to report|Y|
|Department of Veterans Affairs Office of the Inspector General|This office has no individual AI use cases to report|This office has no individual AI use cases to report|This office has no individual AI use cases to report|Y|
|Equal Employment Opportunity Commission|This agency's public AI inventory is forthcoming|This agency's public AI inventory is forthcoming|This agency's public AI inventory is forthcoming|This agency's public AI inventory is forthcoming|
|Export-Import Bank of the United States|This agency has no individual AI use cases to report|This agency has no individual AI use cases to report|This agency has no individual AI use cases to report|Y|
|Farm Credit Administration|3|0|0|Y|
|Federal Communications Commission|6|1|0|Y|
|Federal Deposit Insurance Corporation|50|19|1|Y|
|Federal Energy Regulatory Commission|6|2|0|Y|
|Federal Housing Finance Agency|16|12|0|Y|
|Federal Maritime Commission Administration|Reported to OMB their agency does not use AI|Reported to OMB their agency does not use AI|Reported to OMB their agency does not use AI|Reported to OMB their agency does not use AI|
|Federal Reserve Board|38|23|0|Y|
|Federal Trade Commission|16|12|0|Y|
|Morris K. Udall and Stewart L. Udall Foundation|This agency has no individual AI use cases to report|This agency has no individual AI use cases to report|This agency has no individual AI use cases to report|Y|
|National Archives and Records Administration|14|6|0|N|
|National Credit Union Administration|6|6|5|Y|
|National Endowment for the Arts|4|0|0|Y|
|National Endowment for the Humanities|This agency has no individual AI use cases to report|This agency has no individual AI use cases to report|This agency has no individual AI use cases to report|Y|
|National Indian Gaming Commission|5|5|0|Y|
|National Labor Relations Board|This agency has no individual AI use cases to report|This agency has no individual AI use cases to report|This agency has no individual AI use cases to report|Y|
|National Transportation Safety Board|4|3|0|Y|
|Occupational Safety and Health Review Commission|1|1|0|Y|
|Pension Benefit Guaranty Corporation|17|2|0|Y|
|Securities and Exchange Commission|60|25|0|Y|
|Surface Transportation Board|2|0|0|Y|
|Tennessee Valley Authority|59|59|0|Y|
|U.S. Election Assistance Commission|4|4|0|Y|
|U.S. International Trade Commission|This agency has no individual AI use cases to report|This agency has no individual AI use cases to report|This agency has no individual AI use cases to report|Y|
|U.S. Office of Special Counsel|1|1|0|Y|
|U.S. Trade and Development Agency|This agency has no individual AI use cases to report|This agency has no individual AI use cases to report|This agency has no individual AI use cases to report|Y|
|TOTALS|3611|1818|445||

## Key Considerations
### Major Changes to Reporting Requirements From 2024 to 2025
- OMB reduced the number of questions to streamline burdensome agency reporting requirements, while maintaining essential data fields to ensure strong public accountability and enable collaboration across government.
- OMB has created a new category of “consolidated reporting” for a limited set of common tasks that rely on commercial off-the-shelf (COTS) products. Given the increased integration of AI into modern software, bifurcating this reporting helps to keep the agency burden low and keep the inventory of individually reported use cases focused on agencies’ transformational and high-impact applications. (A use case that is high-impact is not eligible for reporting in the consolidated format.)
- OMB amended the scope for reporting AI R\&D use cases to better align to OMB Memorandum M-25-21. More information regarding scope is provided in the Exclusion Criteria section below.
- OMB has instructed agencies that “retired” use cases must be reported as such in the inventory immediately following the year in which the retired use case was last operational. After that, retired use cases can be omitted from future year reporting; however, the unique use case identifier must not be repeated.

### Exclusion Criteria
- All reported agency AI use cases, with limited exceptions, are included in this inventory. Note, certain use cases are outside the scope of this data call or are not required to be publicly released. Excluded categories include:
  - AI when it is being used either as a component of a National Security System or within the Intelligence Community;
  - AI when it is being used to carry out basic research or applied research (Agencies must still inventory any use in research where the purpose of such research is to develop particular AI applications for agency use, where the AI is currently being used to control or significantly influence a decision or outcome about individuals, or where the AI has an approved agreement for transition into agency operations.);
  - Department of War use cases; and
  - Use cases whose sharing would be inconsistent with applicable law and governmentwide policy. Where particular details of a use case cannot be shared or released publicly, agencies must only exclude those details, while including any fields that can be shared or released.
- Additionally, agencies may remove use cases reported in prior years’ submissions that no longer meet the inclusion criteria.

## Submissions Schedule
- Agency submissions were due to OMB on December 22, 2025. The agency public reporting deadline was January 28, 2026.
- Updates to this repository will be processed on a rolling basis.

## Additional Resources
- [OMB Memorandum M-25-21](https://www.whitehouse.gov/wp-content/uploads/2025/02/M-25-21-Accelerating-Federal-Use-of-AI-through-Innovation-Governance-and-Public-Trust.pdf)
- [Advancing American AI Act](https://www.congress.gov/117/plaws/publ263/PLAW-117publ263.pdf)
- [Executive Order 13960](https://www.federalregister.gov/documents/2020/12/08/2020-27065/promoting-the-use-of-trustworthy-artificial-intelligence-in-the-federal-government) 

## Kudos
The significant data quality improvements to this year’s repository were made possible by the contributions of multiple U.S. Digital Corps Fellows: Colton Lapp, Drew Keller, Angela Chang, Alexander Adams, Emily Mech, Zach Palmer, and Veronica Swanson.
