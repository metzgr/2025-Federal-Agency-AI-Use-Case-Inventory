import cotsCsvUrl from "../../Data/2025_consolidated_COTS_AI_use_cases.csv?url";
import individualCsvUrl from "../../Data/2025_individually_reported_AI_use_cases.csv?url";
import { shellConfig } from "../config";
import type {
  CatalogFacet,
  CatalogFilterValue,
  CatalogItem,
  CatalogMatch,
  CatalogMatchPage,
  CatalogMatchRequest,
  CatalogPage,
  CatalogRequest,
  CatalogSort,
  ContentBlock,
  ContentProfile,
  DefinitionEntry,
  DisplayBadge,
  DisplayField,
  DistributionGroup,
  EntityTarget,
  ProfileArticle,
  ProfileNode,
  ProfilePreview,
  ProfileSearchPage,
  ProfileSearchRequest,
  ProfileSearchResult,
  SourceLink,
  UiShellDataSource,
} from "../types";
import {
  createAbortError,
  createSharedAbortableLoader,
} from "./shared-abortable-loader";

const MAX_PAGE_SIZE = 100;
const NOT_REPORTED = "not-reported";
const COTS_STAGE = "cots-not-applicable";
const AGENCY_SERVICES_TAB = "services";
const BUREAU_NOT_REPORTED = "Bureau/component not reported";
const PRODUCT_NOT_REPORTED = "Product/service not reported";

const INDIVIDUAL_FIELDS = [
  "agency",
  "agency_name",
  "id",
  "use_case_name",
  "agency_bureau",
  "contact_email",
  "is_withheld",
  "development_stage",
  "is_high_impact",
  "HI_justification",
  "topic_area",
  "classification",
  "problem_solved",
  "benefits",
  "system_outputs",
  "operational_date",
  "contracting_usage",
  "vendor_name",
  "have_ato",
  "system_name_ato",
  "data_description",
  "link_to_data",
  "has_pii",
  "pia_url",
  "demographic_features",
  "has_custom_code",
  "code_url",
  "hi_testing_conducted",
  "hi_assessment_completed",
  "hi_potential_impacts",
  "hi_independent_review",
  "hi_ongoing_monitoring",
  "hi_training_established",
  "hi_failsafe_presence",
  "hi_appeal_process",
  "hi_public_consultation",
] as const;

const COTS_FIELDS = [
  "Agency",
  "AI Use Case",
  "Agency Use (Y/N)?",
  "Name of Commercial Product or Service Used",
  "Estimated # of Licenses/Users",
] as const;

type IndividualField = (typeof INDIVIDUAL_FIELDS)[number];
type CotsField = (typeof COTS_FIELDS)[number];
type IndividualRow = Record<IndividualField, string>;
type CotsRow = Record<CotsField, string>;
type PapaParser = Pick<typeof import("papaparse"), "parse">;

type RecordKind = "individual" | "cots";
type AgencyCategory = "cfo-act" | "non-cfo-act";

interface EvidenceSegment {
  id: string;
  label: string;
  title: string;
  text: string;
  normalizedText?: string;
  target: EntityTarget;
}

interface InventoryService {
  id: string;
  kind: RecordKind;
  kindLabel: string;
  label: string;
  target: EntityTarget;
}

interface InventoryRecord {
  id: string;
  kind: RecordKind;
  title: string;
  agencyId: string;
  agencyName: string;
  agencyCategory: AgencyCategory;
  agencyAbbreviation: string;
  stageId: string;
  highImpact: boolean;
  filterValues: Record<string, string[]>;
  searchText: string;
  evidence: EvidenceSegment[];
  previewMetadata: DisplayField[];
  service: InventoryService;
  item: Omit<CatalogItem, "matchCount" | "initialMatches" | "nextMatchPage">;
  profile: ContentProfile;
}

interface InventoryDataset {
  records: InventoryRecord[];
  recordsById: Map<string, InventoryRecord>;
  profilesById: Map<string, ContentProfile>;
  agencyRecordsByProfileId: Map<string, InventoryRecord[]>;
  facetLabels: Record<string, Map<string, string>>;
}

interface FacetDefinition {
  id: string;
  label: string;
  placeholder: string;
  selection: CatalogFacet["selection"];
}

const FACET_DEFINITIONS: FacetDefinition[] = [
  {
    id: "reporting-type",
    label: "Reporting type",
    placeholder: "All reporting types",
    selection: "single",
  },
  {
    id: "agency",
    label: "Agency",
    placeholder: "All agencies",
    selection: "single",
  },
  {
    id: "topic",
    label: "Topic",
    placeholder: "All topics",
    selection: "multiple",
  },
  {
    id: "stage",
    label: "Development stage",
    placeholder: "All stages",
    selection: "single",
  },
  {
    id: "impact",
    label: "Impact designation",
    placeholder: "All impact designations",
    selection: "single",
  },
  {
    id: "classification",
    label: "AI classification",
    placeholder: "All classifications",
    selection: "multiple",
  },
];

const AGENCY_ALIASES: Record<string, string> = {
  "Committee for Purchase From People Who Are Blind or Significantly Disabled":
    "Committee for Purchase from People Who Are Blind or Significantly Disabled",
  "Department of Treasury": "Department of the Treasury",
  "Department of Veteran Affairs-OIG":
    "Department of Veterans Affairs Office of the Inspector General",
  "Export-Import Bank of the U.S.": "Export-Import Bank of the United States",
  "Federal Reserve Board of Governors": "Federal Reserve Board",
  "National Endowment of the Arts": "National Endowment for the Arts",
  "United States Election Assistance Commission": "Election Assistance Commission",
  "United States International Trade Commission":
    "U.S. International Trade Commission",
  "United States Office of Special Counsel": "Office of Special Counsel",
  "United States Trade and Development Agency":
    "U.S. Trade and Development Agency",
};

/** Agencies named in 31 U.S.C. 901(b), plus the current Defense name alias. */
const CFO_ACT_AGENCIES = new Set([
  "Agency for International Development",
  "Department of Agriculture",
  "Department of Commerce",
  "Department of Defense",
  "Department of Education",
  "Department of Energy",
  "Department of Health and Human Services",
  "Department of Homeland Security",
  "Department of Housing and Urban Development",
  "Department of Justice",
  "Department of Labor",
  "Department of State",
  "Department of Transportation",
  "Department of Veterans Affairs",
  "Department of War",
  "Department of the Interior",
  "Department of the Treasury",
  "Environmental Protection Agency",
  "General Services Administration",
  "National Aeronautics and Space Administration",
  "National Science Foundation",
  "Nuclear Regulatory Commission",
  "Office of Personnel Management",
  "Small Business Administration",
  "Social Security Administration",
]);

const AGENCY_ABBREVIATIONS: Record<string, string> = {
  "Agency for International Development": "USAID",
  "Committee for Purchase from People Who Are Blind or Significantly Disabled":
    "ABILITYONE",
  "Commodity Futures Trading Commission": "CFTC",
  "Court Services and Offender Supervision Agency": "CSOSA",
  "Department of Agriculture": "USDA",
  "Department of Commerce": "DOC",
  "Department of Defense": "DOD",
  "Department of Education": "ED",
  "Department of Energy": "DOE",
  "Department of Health and Human Services": "HHS",
  "Department of Homeland Security": "DHS",
  "Department of Housing and Urban Development": "HUD",
  "Department of Justice": "DOJ",
  "Department of Labor": "DOL",
  "Department of State": "STATE",
  "Department of Transportation": "DOT",
  "Department of Veterans Affairs": "VA",
  "Department of Veterans Affairs Office of the Inspector General": "VA OIG",
  "Department of War": "DOW",
  "Department of the Interior": "DOI",
  "Department of the Treasury": "TREAS",
  "Election Assistance Commission": "EAC",
  "Environmental Protection Agency": "EPA",
  "Export-Import Bank of the United States": "EXIM",
  "Farm Credit Administration": "FCA",
  "Federal Communications Commission": "FCC",
  "Federal Deposit Insurance Corporation": "FDIC",
  "Federal Energy Regulatory Commission": "FERC",
  "Federal Housing Finance Agency": "FHFA",
  "Federal Labor Relations Authority": "FLRA",
  "Federal Reserve Board": "FRB",
  "Federal Trade Commission": "FTC",
  "General Services Administration": "GSA",
  "Morris K. Udall and Stewart L. Udall Foundation": "UDALL",
  "National Aeronautics and Space Administration": "NASA",
  "National Archives and Records Administration": "NARA",
  "National Credit Union Administration": "NCUA",
  "National Endowment for the Arts": "NEA",
  "National Endowment for the Humanities": "NEH",
  "National Indian Gaming Commission": "NIGC",
  "National Labor Relations Board": "NLRB",
  "National Science Foundation": "NSF",
  "National Transportation Safety Board": "NTSB",
  "Nuclear Regulatory Commission": "NRC",
  "Occupational Safety and Health Review Commission": "OSHRC",
  "Office of Personnel Management": "OPM",
  "Office of Special Counsel": "OSC",
  "Pension Benefit Guaranty Corporation": "PBGC",
  "Securities and Exchange Commission": "SEC",
  "Small Business Administration": "SBA",
  "Social Security Administration": "SSA",
  "Surface Transportation Board": "STB",
  "Tennessee Valley Authority": "TVA",
  "U.S. International Trade Commission": "USITC",
  "U.S. Trade and Development Agency": "USTDA",
};

const STAGE_ORDER: Record<string, number> = {
  deployed: 0,
  pilot: 1,
  "pre-deployment": 2,
  retired: 3,
  [NOT_REPORTED]: 4,
  [COTS_STAGE]: 5,
};

export class FederalInventoryDataError extends Error {
  readonly code: "INVALID_REQUEST" | "NOT_FOUND" | "INVALID_DATA";

  constructor(
    code: "INVALID_REQUEST" | "NOT_FOUND" | "INVALID_DATA",
    message: string,
  ) {
    super(message);
    this.name = "FederalInventoryDataError";
    this.code = code;
  }
}

function clean(value: unknown): string {
  return typeof value === "string"
    ? value.normalize("NFKC").replace(/\r\n?/g, "\n").trim()
    : "";
}

function compact(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export function normalizeInventorySearchText(value: string): string {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase("en-US")
    .replace(/[\p{P}\p{S}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function canonicalAgencyName(value: string): string {
  return AGENCY_ALIASES[value] ?? value;
}

function agencyCategory(agencyName: string): AgencyCategory {
  return CFO_ACT_AGENCIES.has(agencyName) ? "cfo-act" : "non-cfo-act";
}

function agencySourceShortLabel(
  agencyName: string,
  reportedAbbreviation = "",
): string | undefined {
  const configured = AGENCY_ABBREVIATIONS[agencyName];
  if (configured) return configured;

  const reported = compact(clean(reportedAbbreviation));
  if (reported) return reported.toLocaleUpperCase("en-US");

  return undefined;
}

function agencyAbbreviation(
  agencyName: string,
  reportedAbbreviation = "",
): string {
  const sourceShortLabel = agencySourceShortLabel(
    agencyName,
    reportedAbbreviation,
  );
  if (sourceShortLabel) return sourceShortLabel;

  const initials = agencyName
    .split(/\s+/)
    .filter((part) => !/^(and|for|of|the)$/i.test(part))
    .map((part) => part.replace(/[^A-Za-z0-9]/g, "")[0])
    .filter(Boolean)
    .join("")
    .slice(0, 10)
    .toLocaleUpperCase("en-US");
  return initials || "AGENCY";
}

function stableToken(value: string): string {
  const token = normalizeInventorySearchText(value).replace(/\s+/g, "-");
  return token || "unknown";
}

/** Stable FNV-1a 64-bit fingerprint for source rows without usable IDs. */
export function fingerprint(value: string): string {
  let hash = 0xcbf29ce484222325n;
  const bytes = new TextEncoder().encode(value);
  for (const byte of bytes) {
    hash ^= BigInt(byte);
    hash = BigInt.asUintN(64, hash * 0x100000001b3n);
  }
  return hash.toString(36);
}

function agencyProfileId(agencyId: string): string {
  return `agency:${agencyId}`;
}

function inventoryService(
  kind: RecordKind,
  agencyId: string,
  reportedScope: string,
): InventoryService {
  const scope = compact(clean(reportedScope));
  const label =
    scope ||
    (kind === "individual" ? BUREAU_NOT_REPORTED : PRODUCT_NOT_REPORTED);
  const scopeKey = scope || NOT_REPORTED;
  const id = `${kind}:${fingerprint(`${kind}\u001f${scopeKey}`)}`;
  const profileId = agencyProfileId(agencyId);
  return {
    id,
    kind,
    kindLabel:
      kind === "individual" ? "Bureau or component" : "Product or service",
    label,
    target: {
      profileId,
      nodeId: `${profileId}:node:${id}`,
      articleId: `${profileId}:article:${id}`,
      tabId: AGENCY_SERVICES_TAB,
    },
  };
}

function canonicalRow(
  row: Record<string, string>,
  fields: readonly string[],
): string {
  return fields.map((field) => compact(clean(row[field]))).join("\u001f");
}

function parseCsv<T extends Record<string, string>>(
  parser: PapaParser,
  csv: string,
  expectedFields: readonly string[],
  label: string,
): T[] {
  const result = parser.parse<T>(csv, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (header) => header.replace(/^\uFEFF/, "").trim(),
  });
  const fields = result.meta.fields ?? [];
  const missing = expectedFields.filter((field) => !fields.includes(field));

  if (missing.length > 0) {
    throw new FederalInventoryDataError(
      "INVALID_DATA",
      `${label} is missing required columns: ${missing.join(", ")}`,
    );
  }
  if (result.errors.length > 0) {
    const first = result.errors[0];
    throw new FederalInventoryDataError(
      "INVALID_DATA",
      `${label} could not be parsed (${first.code}: ${first.message})`,
    );
  }
  return result.data;
}

function parseReportedList(value: string): string[] {
  const source = clean(value);
  if (!source || source === "[]") return [];
  if (!source.startsWith("[") || !source.endsWith("]")) return [source];

  const values: string[] = [];
  const pattern = /'((?:\\.|[^'])*)'/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source))) {
    const item = match[1]
      .replace(/\\n/g, "\n")
      .replace(/\\'/g, "'")
      .replace(/\\\\/g, "\\")
      .trim();
    if (item) values.push(item);
  }
  return values.length > 0 ? values : [source];
}

function formatOperationalDate(value: string): string {
  return clean(value).replace(/\s+00:00:00$/, "");
}

function safeHttpUrl(value: string): string | undefined {
  const href = clean(value);
  if (!href || /\s/.test(href)) return undefined;
  try {
    const url = new URL(href);
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
}

function compactValues<T>(values: Array<T | undefined>): T[] {
  return values.filter((value): value is T => value !== undefined);
}

function displayField(
  id: string,
  label: string,
  value: string,
  href?: string,
): DisplayField | undefined {
  const normalized = clean(value);
  return normalized
    ? {
        id,
        label,
        value: normalized,
        ...(href ? { href } : {}),
      }
    : undefined;
}

function previewField(
  profileId: string,
  sourceField: string,
  label: string,
  value: string,
  href?: string,
): DisplayField | undefined {
  return displayField(
    `${profileId}:preview:${stableToken(sourceField)}`,
    label,
    value,
    href,
  );
}

/**
 * Preserve source-column order in the preview while keeping CSV-specific
 * transformations at the adapter boundary. Empty source values remain absent.
 */
function individualPreviewMetadata(
  row: IndividualRow,
  profileId: string,
): DisplayField[] {
  return compactValues([
    previewField(profileId, "id", "Reported ID", row.id),
    previewField(profileId, "use_case_name", "Use case name", row.use_case_name),
    previewField(
      profileId,
      "agency_bureau",
      "Bureau or component",
      row.agency_bureau,
    ),
    previewField(profileId, "contact_email", "Public contact", row.contact_email),
    previewField(
      profileId,
      "is_withheld",
      "Disclosure status",
      row.is_withheld,
    ),
    previewField(
      profileId,
      "development_stage",
      "Development stage",
      row.development_stage,
    ),
    previewField(
      profileId,
      "is_high_impact",
      "Impact designation",
      row.is_high_impact,
    ),
    previewField(
      profileId,
      "HI_justification",
      "High-impact determination justification",
      row.HI_justification,
    ),
    previewField(profileId, "topic_area", "Topic", row.topic_area),
    previewField(
      profileId,
      "classification",
      "AI classification",
      row.classification,
    ),
    previewField(
      profileId,
      "problem_solved",
      "Problem addressed",
      row.problem_solved,
    ),
    previewField(profileId, "benefits", "Expected benefits", row.benefits),
    previewField(profileId, "system_outputs", "System outputs", row.system_outputs),
    previewField(
      profileId,
      "operational_date",
      "Operational or pilot date",
      formatOperationalDate(row.operational_date),
    ),
    previewField(
      profileId,
      "contracting_usage",
      "Development approach",
      row.contracting_usage,
    ),
    previewField(profileId, "vendor_name", "Vendor", row.vendor_name),
    previewField(
      profileId,
      "have_ato",
      "Authority to operate",
      row.have_ato,
    ),
    previewField(profileId, "system_name_ato", "ATO system", row.system_name_ato),
    previewField(
      profileId,
      "data_description",
      "Data description",
      row.data_description,
    ),
    previewField(
      profileId,
      "link_to_data",
      "Federal Data Catalog link",
      row.link_to_data,
      safeHttpUrl(row.link_to_data),
    ),
    previewField(profileId, "has_pii", "Contains PII", row.has_pii),
    previewField(
      profileId,
      "pia_url",
      "Privacy Impact Assessment",
      row.pia_url,
      safeHttpUrl(row.pia_url),
    ),
    previewField(
      profileId,
      "demographic_features",
      "Demographic features",
      parseReportedList(row.demographic_features).join("; "),
    ),
    previewField(profileId, "has_custom_code", "Custom code", row.has_custom_code),
    previewField(
      profileId,
      "code_url",
      "Public source code",
      row.code_url,
      safeHttpUrl(row.code_url),
    ),
    previewField(
      profileId,
      "hi_testing_conducted",
      "Pre-deployment testing",
      row.hi_testing_conducted,
    ),
    previewField(
      profileId,
      "hi_assessment_completed",
      "AI impact assessment",
      row.hi_assessment_completed,
    ),
    previewField(
      profileId,
      "hi_potential_impacts",
      "Potential impacts",
      row.hi_potential_impacts,
    ),
    previewField(
      profileId,
      "hi_independent_review",
      "Independent review",
      row.hi_independent_review,
    ),
    previewField(
      profileId,
      "hi_ongoing_monitoring",
      "Ongoing monitoring",
      row.hi_ongoing_monitoring,
    ),
    previewField(
      profileId,
      "hi_training_established",
      "Operator training",
      row.hi_training_established,
    ),
    previewField(
      profileId,
      "hi_failsafe_presence",
      "Fail-safe",
      row.hi_failsafe_presence,
    ),
    previewField(
      profileId,
      "hi_appeal_process",
      "Appeal process",
      row.hi_appeal_process,
    ),
    previewField(
      profileId,
      "hi_public_consultation",
      "Public consultation",
      parseReportedList(row.hi_public_consultation).join("; "),
    ),
  ]);
}

function cotsPreviewMetadata(
  row: CotsRow,
  profileId: string,
): DisplayField[] {
  return compactValues([
    previewField(
      profileId,
      "AI Use Case",
      "Reported task",
      row["AI Use Case"],
    ),
    previewField(
      profileId,
      "Agency Use (Y/N)?",
      "Agency use",
      clean(row["Agency Use (Y/N)?"]) === "Y"
        ? "Yes"
        : row["Agency Use (Y/N)?"],
    ),
    previewField(
      profileId,
      "Name of Commercial Product or Service Used",
      "Product or service",
      row["Name of Commercial Product or Service Used"],
    ),
    previewField(
      profileId,
      "Estimated # of Licenses/Users",
      "Estimated licenses or users",
      row["Estimated # of Licenses/Users"],
    ),
  ]);
}

function definition(
  id: string,
  term: string,
  value: string,
): DefinitionEntry | undefined {
  const normalized = clean(value);
  return normalized ? { id, term, definition: normalized } : undefined;
}

function sourceLink(
  id: string,
  label: string,
  value: string,
): SourceLink | undefined {
  const href = safeHttpUrl(value);
  return href ? { id, label, href } : undefined;
}

function proseBlock(
  id: string,
  heading: string,
  value: string,
): ContentBlock | undefined {
  const paragraph = clean(value);
  return paragraph
    ? { id, type: "prose", heading, paragraphs: [paragraph] }
    : undefined;
}

function definitionsBlock(
  id: string,
  heading: string,
  entries: Array<DefinitionEntry | undefined>,
): ContentBlock | undefined {
  const present = compactValues(entries);
  return present.length > 0
    ? { id, type: "definitions", heading, entries: present }
    : undefined;
}

function articleTarget(
  profileId: string,
  section: string,
): EntityTarget {
  return {
    profileId,
    nodeId: `${profileId}:node:${section}`,
    articleId: `${profileId}:article:${section}`,
    tabId: "details",
  };
}

function makeArticle(
  profileId: string,
  section: string,
  title: string,
  blocks: Array<ContentBlock | undefined>,
  sources?: SourceLink[],
): { node: ProfileNode; article: ProfileArticle } | undefined {
  const presentBlocks = compactValues(blocks);
  if (presentBlocks.length === 0 && (!sources || sources.length === 0)) {
    return undefined;
  }
  const target = articleTarget(profileId, section);
  return {
    node: {
      id: target.nodeId!,
      label: title,
      kindLabel: "Section",
      articleId: target.articleId,
    },
    article: {
      id: target.articleId!,
      nodeId: target.nodeId,
      eyebrow: "Inventory record",
      title,
      blocks: presentBlocks,
      sources,
    },
  };
}

function evidenceSegment(
  profileId: string,
  section: string,
  id: string,
  label: string,
  title: string,
  values: string[],
): EvidenceSegment | undefined {
  const text = values.map(clean).filter(Boolean).join(" · ");
  if (!text) return undefined;
  return {
    id,
    label,
    title,
    text,
    target: articleTarget(profileId, section),
  };
}

function normalizedEvidenceText(segment: EvidenceSegment): string {
  segment.normalizedText ??= normalizeInventorySearchText(
    `${segment.label} ${segment.title} ${segment.text}`,
  );
  return segment.normalizedText;
}

function individualProfile(
  row: IndividualRow,
  profileId: string,
  agencyName: string,
): { profile: ContentProfile; evidence: EvidenceSegment[] } {
  const title = clean(row.use_case_name) || clean(row.id) || agencyName;
  const bureau = clean(row.agency_bureau);
  const topic = clean(row.topic_area);
  const classification = clean(row.classification);
  const stage = clean(row.development_stage);
  const impact = clean(row.is_high_impact);
  const operationalDate = formatOperationalDate(row.operational_date);
  const demographics = parseReportedList(row.demographic_features);
  const consultations = parseReportedList(row.hi_public_consultation);
  const dataSource = sourceLink(
    `${profileId}:source:data`,
    "Federal Data Catalog entry",
    row.link_to_data,
  );
  const privacySource = sourceLink(
    `${profileId}:source:privacy`,
    "Privacy Impact Assessment",
    row.pia_url,
  );
  const codeSource = sourceLink(
    `${profileId}:source:code`,
    "Public source code",
    row.code_url,
  );

  const overviewBlocks: Array<ContentBlock | undefined> = [
    proseBlock(`${profileId}:block:problem`, "Problem addressed", row.problem_solved),
    proseBlock(`${profileId}:block:benefits`, "Expected benefits", row.benefits),
    proseBlock(`${profileId}:block:outputs`, "System outputs", row.system_outputs),
  ];
  const withheld = clean(row.is_withheld);
  if (withheld && withheld !== "No") {
    overviewBlocks.push({
      id: `${profileId}:block:disclosure`,
      type: "callout",
      heading: "Disclosure status",
      text: withheld,
      tone: "accent",
    });
  }
  if (compactValues(overviewBlocks).length === 0) {
    overviewBlocks.push(
      definitionsBlock(`${profileId}:block:identity`, "Reported identity", [
        definition(`${profileId}:definition:agency`, "Agency", agencyName),
        definition(`${profileId}:definition:bureau`, "Bureau", bureau),
        definition(`${profileId}:definition:topic`, "Topic", topic),
        definition(
          `${profileId}:definition:classification`,
          "AI classification",
          classification,
        ),
      ]),
    );
  }

  const implementationSources = compactValues([codeSource]);
  const implementation = makeArticle(
    profileId,
    "implementation",
    "Implementation",
    [
      definitionsBlock(`${profileId}:block:implementation`, "System details", [
        definition(`${profileId}:definition:stage`, "Development stage", stage),
        definition(
          `${profileId}:definition:operational-date`,
          "Operational or pilot date",
          operationalDate,
        ),
        definition(
          `${profileId}:definition:contracting`,
          "Development approach",
          row.contracting_usage,
        ),
        definition(`${profileId}:definition:vendor`, "Vendor", row.vendor_name),
        definition(`${profileId}:definition:ato`, "Authority to operate", row.have_ato),
        definition(
          `${profileId}:definition:ato-system`,
          "ATO system",
          row.system_name_ato,
        ),
        definition(
          `${profileId}:definition:custom-code`,
          "Custom code",
          row.has_custom_code,
        ),
        definition(
          `${profileId}:definition:contact`,
          "Public contact",
          row.contact_email,
        ),
      ]),
    ],
    implementationSources,
  );

  const dataSources = compactValues([dataSource, privacySource]);
  const dataAndPrivacy = makeArticle(
    profileId,
    "data-privacy",
    "Data and privacy",
    [
      proseBlock(`${profileId}:block:data`, "Data description", row.data_description),
      definitionsBlock(`${profileId}:block:privacy`, "Privacy details", [
        definition(`${profileId}:definition:pii`, "Contains PII", row.has_pii),
      ]),
      demographics.length > 0
        ? {
            id: `${profileId}:block:demographics`,
            type: "list",
            heading: "Demographic features",
            items: demographics.map((text, index) => ({
              id: `${profileId}:demographic:${index + 1}`,
              text,
            })),
          }
        : undefined,
    ],
    dataSources,
  );

  const impactPractices = makeArticle(
    profileId,
    "impact-practices",
    "Impact practices",
    [
      definitionsBlock(`${profileId}:block:impact-status`, "Impact designation", [
        definition(`${profileId}:definition:impact`, "Designation", impact),
      ]),
      proseBlock(
        `${profileId}:block:impact-justification`,
        "Determination justification",
        row.HI_justification,
      ),
      definitionsBlock(`${profileId}:block:impact-controls`, "Minimum practices", [
        definition(
          `${profileId}:definition:testing`,
          "Testing conducted",
          row.hi_testing_conducted,
        ),
        definition(
          `${profileId}:definition:assessment`,
          "Impact assessment",
          row.hi_assessment_completed,
        ),
        definition(
          `${profileId}:definition:review`,
          "Independent review",
          row.hi_independent_review,
        ),
        definition(
          `${profileId}:definition:monitoring`,
          "Ongoing monitoring",
          row.hi_ongoing_monitoring,
        ),
        definition(
          `${profileId}:definition:training`,
          "Operator training",
          row.hi_training_established,
        ),
        definition(
          `${profileId}:definition:failsafe`,
          "Fail-safe",
          row.hi_failsafe_presence,
        ),
        definition(
          `${profileId}:definition:appeal`,
          "Appeal process",
          row.hi_appeal_process,
        ),
      ]),
      proseBlock(
        `${profileId}:block:potential-impacts`,
        "Potential impacts",
        row.hi_potential_impacts,
      ),
      consultations.length > 0
        ? {
            id: `${profileId}:block:consultation`,
            type: "list",
            heading: "Public consultation",
            items: consultations.map((text, index) => ({
              id: `${profileId}:consultation:${index + 1}`,
              text,
            })),
          }
        : undefined,
    ],
  );

  const overview = makeArticle(
    profileId,
    "overview",
    "Overview",
    overviewBlocks,
  )!;
  const sections = compactValues([
    overview,
    implementation,
    dataAndPrivacy,
    impactPractices,
  ]);
  const badges = compactValues<DisplayBadge>([
    stage
      ? { id: `${profileId}:badge:stage`, label: stage }
      : undefined,
    impact
      ? {
          id: `${profileId}:badge:impact`,
          label: impact,
          tone: impact === "High-impact" ? "accent" : "neutral",
        }
      : undefined,
    topic
      ? { id: `${profileId}:badge:topic`, label: topic }
      : undefined,
    classification
      ? { id: `${profileId}:badge:classification`, label: classification }
      : undefined,
  ]);
  const metadata = compactValues([
    displayField(`${profileId}:field:id`, "Reported ID", row.id),
    displayField(`${profileId}:field:agency-code`, "Agency code", row.agency),
    displayField(
      `${profileId}:field:disclosure`,
      "Disclosure status",
      row.is_withheld,
    ),
    displayField(
      `${profileId}:field:topic`,
      "Topic",
      topic || "Topic not reported",
    ),
    displayField(
      `${profileId}:field:classification`,
      "AI classification",
      classification,
    ),
    displayField(
      `${profileId}:field:operational-date`,
      "Operational date",
      operationalDate,
    ),
    displayField(`${profileId}:field:contact`, "Public contact", row.contact_email),
  ]);
  const profile: ContentProfile = {
    id: profileId,
    kindLabel: "Individual use case",
    eyebrow: "2025 Federal AI Use Case Inventory",
    title,
    subtitle: [topic, classification].filter(Boolean).join(" · ") || undefined,
    description: clean(row.problem_solved) || clean(row.benefits) || undefined,
    sourceLabel: agencyName,
    byline: bureau || undefined,
    badges: badges.length > 0 ? badges : undefined,
    metadata: metadata.length > 0 ? metadata : undefined,
    outline: sections.map((section) => section.node),
    articles: sections.map((section) => section.article),
    tabs: [{ id: "details", label: "Details", kind: "articles" }],
    defaultTabId: "details",
    defaultArticleId: overview.article.id,
  };

  const evidence = compactValues([
    evidenceSegment(
      profileId,
      "overview",
      "identity",
      "Identity",
      title,
      [
        title,
        agencyName,
        row.agency,
        bureau,
        row.id,
        topic,
        classification,
        stage,
        impact,
        withheld,
        row.contact_email,
      ],
    ),
    evidenceSegment(
      profileId,
      "overview",
      "problem",
      "Overview",
      "Problem addressed",
      [row.problem_solved],
    ),
    evidenceSegment(
      profileId,
      "overview",
      "benefits",
      "Overview",
      "Expected benefits",
      [row.benefits],
    ),
    evidenceSegment(
      profileId,
      "overview",
      "outputs",
      "Overview",
      "System outputs",
      [row.system_outputs],
    ),
    evidenceSegment(
      profileId,
      "implementation",
      "implementation",
      "Implementation",
      "System details",
      [
        stage,
        operationalDate,
        row.contracting_usage,
        row.vendor_name,
        row.have_ato,
        row.system_name_ato,
        row.has_custom_code,
        row.contact_email,
      ],
    ),
    evidenceSegment(
      profileId,
      "data-privacy",
      "data-privacy",
      "Data and privacy",
      "Data details",
      [row.data_description, row.has_pii, ...demographics],
    ),
    evidenceSegment(
      profileId,
      "impact-practices",
      "impact-practices",
      "Impact practices",
      "Governance and safeguards",
      [
        impact,
        row.HI_justification,
        row.hi_testing_conducted,
        row.hi_assessment_completed,
        row.hi_potential_impacts,
        row.hi_independent_review,
        row.hi_ongoing_monitoring,
        row.hi_training_established,
        row.hi_failsafe_presence,
        row.hi_appeal_process,
        ...consultations,
      ],
    ),
  ]);

  return { profile, evidence };
}

function cotsProfile(
  row: CotsRow,
  profileId: string,
  agencyName: string,
): { profile: ContentProfile; evidence: EvidenceSegment[] } {
  const title = clean(row["AI Use Case"]) || "Consolidated COTS use";
  const product = clean(row["Name of Commercial Product or Service Used"]);
  const licenses = clean(row["Estimated # of Licenses/Users"]);
  const overview = makeArticle(profileId, "overview", "Overview", [
    definitionsBlock(`${profileId}:block:cots`, "Consolidated report", [
      definition(`${profileId}:definition:agency`, "Agency", agencyName),
      definition(`${profileId}:definition:task`, "Reported task", title),
      definition(`${profileId}:definition:agency-use`, "Agency use", "Yes"),
      definition(`${profileId}:definition:product`, "Product or service", product),
      definition(
        `${profileId}:definition:licenses`,
        "Estimated licenses or users",
        licenses,
      ),
    ]),
  ])!;
  const metadata = compactValues([
    displayField(
      `${profileId}:field:topic`,
      "Topic",
      "Consolidated COTS (not applicable)",
    ),
    displayField(`${profileId}:field:agency-use`, "Agency use", "Yes"),
    displayField(`${profileId}:field:product`, "Product or service", product),
    displayField(
      `${profileId}:field:licenses`,
      "Estimated licenses or users",
      licenses,
    ),
  ]);
  const profile: ContentProfile = {
    id: profileId,
    kindLabel: "Consolidated COTS use",
    eyebrow: "2025 consolidated COTS reporting",
    title,
    subtitle: product || undefined,
    sourceLabel: agencyName,
    byline: product || undefined,
    badges: [
      {
        id: `${profileId}:badge:reported-use`,
        label: "Agency reported use",
        tone: "accent",
      },
    ],
    metadata: metadata.length > 0 ? metadata : undefined,
    outline: [overview.node],
    articles: [overview.article],
    tabs: [{ id: "details", label: "Details", kind: "articles" }],
    defaultTabId: "details",
    defaultArticleId: overview.article.id,
  };
  const evidence = compactValues([
    evidenceSegment(
      profileId,
      "overview",
      "cots-record",
      "Consolidated COTS report",
      title,
      [title, agencyName, product, licenses, "Agency use Yes"],
    ),
  ]);
  return { profile, evidence };
}

function itemFromProfile(
  profile: ContentProfile,
  kindId: RecordKind,
  service: InventoryService,
  sourceShortLabel?: string,
  description?: string,
): InventoryRecord["item"] {
  return {
    id: profile.id,
    kindId,
    kindLabel: profile.kindLabel,
    title: profile.title,
    subtitle: profile.subtitle,
    description: clean(description) || undefined,
    eyebrow: profile.eyebrow,
    sourceLabel: profile.sourceLabel ?? "Federal agency",
    sourceShortLabel,
    byline: service.label,
    badges: profile.badges,
    metadata: profile.metadata,
    sourceTarget: structuredClone(service.target),
    target: { profileId: profile.id },
  };
}

function relatedCatalogItem(record: InventoryRecord): CatalogItem {
  const metadata = structuredClone(record.previewMetadata);
  const labels = new Set(
    metadata.map((field) => field.label.toLocaleLowerCase("en-US")),
  );
  for (const field of record.item.metadata || []) {
    if (!labels.has(field.label.toLocaleLowerCase("en-US"))) {
      metadata.push(structuredClone(field));
    }
  }
  return {
    ...structuredClone(record.item),
    metadata,
    filterValues: structuredClone(record.filterValues),
    matchCount: 0,
    initialMatches: [],
  };
}

function buildAgencyProfiles(records: InventoryRecord[]): {
  profiles: ContentProfile[];
  recordsByProfileId: Map<string, InventoryRecord[]>;
} {
  const recordsByProfileId = new Map<string, InventoryRecord[]>();
  for (const record of records) {
    const profileId = record.service.target.profileId;
    const agencyRecords = recordsByProfileId.get(profileId) ?? [];
    agencyRecords.push(record);
    recordsByProfileId.set(profileId, agencyRecords);
  }

  const profiles = [...recordsByProfileId.entries()]
    .map(([profileId, agencyRecords]): ContentProfile => {
      const services = new Map<
        string,
        { service: InventoryService; records: InventoryRecord[] }
      >();
      for (const record of agencyRecords) {
        const current = services.get(record.service.id);
        if (current) {
          if (
            current.service.label !== record.service.label ||
            current.service.kind !== record.service.kind
          ) {
            throw new FederalInventoryDataError(
              "INVALID_DATA",
              `Generated service ID collision for agency profile "${profileId}".`,
            );
          }
          current.records.push(record);
        } else {
          services.set(record.service.id, {
            service: record.service,
            records: [record],
          });
        }
      }

      const kindRank: Record<RecordKind, number> = {
        individual: 0,
        cots: 1,
      };
      const orderedServices = [...services.values()].sort(
        (left, right) =>
          kindRank[left.service.kind] - kindRank[right.service.kind] ||
          left.service.label.localeCompare(right.service.label) ||
          left.service.id.localeCompare(right.service.id),
      );
      const outline: ProfileNode[] = orderedServices.map(({ service }) => ({
        id: service.target.nodeId!,
        label: service.label,
        kindLabel: service.kindLabel,
        articleId: service.target.articleId,
      }));
      const articles: ProfileArticle[] = orderedServices.map(
        ({ service, records: serviceRecords }) => ({
          id: service.target.articleId!,
          nodeId: service.target.nodeId,
          eyebrow: service.kindLabel,
          title: service.label,
          summary: `${serviceRecords.length.toLocaleString("en-US")} related ${
            serviceRecords.length === 1 ? "use case" : "use cases"
          }`,
          blocks: [],
        }),
      );
      const agency = agencyRecords[0];
      return {
        id: profileId,
        kindLabel: "Federal agency",
        eyebrow: "2025 Federal AI Use Case Inventory",
        title: agency.agencyName,
        subtitle: agency.agencyAbbreviation,
        outline,
        articles,
        tabs: [
          {
            id: AGENCY_SERVICES_TAB,
            label: "Use cases",
            kind: "articles",
          },
        ],
        defaultTabId: AGENCY_SERVICES_TAB,
        defaultArticleId: articles[0]?.id,
      };
    })
    .sort(
      (left, right) =>
        left.title.localeCompare(right.title) || left.id.localeCompare(right.id),
    );

  return { profiles, recordsByProfileId };
}

function buildDataset(
  parser: PapaParser,
  individualCsv: string,
  cotsCsv: string,
): InventoryDataset {
  const individualRows = parseCsv<IndividualRow>(
    parser,
    individualCsv,
    INDIVIDUAL_FIELDS,
    "Individual use case inventory",
  );
  const cotsRows = parseCsv<CotsRow>(
    parser,
    cotsCsv,
    COTS_FIELDS,
    "Consolidated COTS inventory",
  ).filter((row) => clean(row["Agency Use (Y/N)?"]) === "Y");

  const sourceKeyCounts = new Map<string, number>();
  for (const row of individualRows) {
    const agencyName = canonicalAgencyName(clean(row.agency_name));
    const reportedId = clean(row.id);
    if (reportedId) {
      const key = `${agencyName}\u0000${reportedId}`;
      sourceKeyCounts.set(key, (sourceKeyCounts.get(key) ?? 0) + 1);
    }
  }

  const individualBases = individualRows.map((row) => {
    const agencyName = canonicalAgencyName(clean(row.agency_name));
    if (!agencyName) {
      throw new FederalInventoryDataError(
        "INVALID_DATA",
        "An individual use case is missing its agency name.",
      );
    }
    const reportedId = clean(row.id);
    const rowFingerprint = fingerprint(canonicalRow(row, INDIVIDUAL_FIELDS));
    const agencyKey = stableToken(agencyName);
    const sourceKey = `${agencyName}\u0000${reportedId}`;
    const base = reportedId
      ? sourceKeyCounts.get(sourceKey) === 1
        ? `individual:${agencyKey}:${stableToken(reportedId)}`
        : `individual:${agencyKey}:${stableToken(reportedId)}:${rowFingerprint}`
      : `individual:${agencyKey}:generated:${rowFingerprint}`;
    return { row, agencyName, base };
  });
  const baseCounts = new Map<string, number>();
  for (const { base } of individualBases) {
    baseCounts.set(base, (baseCounts.get(base) ?? 0) + 1);
  }
  const baseOccurrences = new Map<string, number>();
  const records: InventoryRecord[] = individualBases.map(
    ({ row, agencyName, base }) => {
      const occurrence = (baseOccurrences.get(base) ?? 0) + 1;
      baseOccurrences.set(base, occurrence);
      const id =
        (baseCounts.get(base) ?? 0) > 1 ? `${base}:copy-${occurrence}` : base;
      const { profile, evidence } = individualProfile(row, id, agencyName);
      const previewMetadata = individualPreviewMetadata(row, id);
      const agencyId = stableToken(agencyName);
      const service = inventoryService(
        "individual",
        agencyId,
        row.agency_bureau,
      );
      const sourceShortLabel = agencySourceShortLabel(agencyName, row.agency);
      const topic = clean(row.topic_area);
      const classification = clean(row.classification);
      const stage = clean(row.development_stage);
      const impact = clean(row.is_high_impact);
      const stageId = stage ? stableToken(stage) : NOT_REPORTED;
      const spotlight = ["individual"];
      if (impact === "High-impact") spotlight.push("high-impact");
      if (stage === "Pilot" || stage === "Deployed") {
        spotlight.push("pilot-deployed");
      }
      return {
        id,
        kind: "individual" as const,
        title: profile.title,
        agencyId,
        agencyName,
        agencyCategory: agencyCategory(agencyName),
        agencyAbbreviation: agencyAbbreviation(agencyName, row.agency),
        stageId,
        highImpact: impact === "High-impact",
        filterValues: {
          "reporting-type": ["individual"],
          agency: [agencyId],
          topic: topic ? [stableToken(topic)] : [NOT_REPORTED],
          stage: [stageId],
          impact: impact ? [stableToken(impact)] : [NOT_REPORTED],
          classification: classification
            ? [stableToken(classification)]
            : [NOT_REPORTED],
          spotlight,
        },
        searchText: normalizeInventorySearchText(
          evidence.map((segment) => segment.text).join(" "),
        ),
        evidence,
        previewMetadata,
        service,
        item: itemFromProfile(
          profile,
          "individual",
          service,
          sourceShortLabel,
          row.problem_solved,
        ),
        profile,
      };
    },
  );

  for (const row of cotsRows) {
    const agencyName = canonicalAgencyName(clean(row.Agency));
    const agencyId = stableToken(agencyName);
    const task = clean(row["AI Use Case"]);
    if (!agencyName || !task) {
      throw new FederalInventoryDataError(
        "INVALID_DATA",
        "A consolidated COTS use is missing its agency or task.",
      );
    }
    const id = `cots:${stableToken(agencyName)}:${fingerprint(task)}`;
    const { profile, evidence } = cotsProfile(row, id, agencyName);
    const previewMetadata = cotsPreviewMetadata(row, id);
    const service = inventoryService(
      "cots",
      agencyId,
      row["Name of Commercial Product or Service Used"],
    );
    const sourceShortLabel = agencySourceShortLabel(agencyName);
    records.push({
      id,
      kind: "cots",
      title: task,
      agencyId,
      agencyName,
      agencyCategory: agencyCategory(agencyName),
      agencyAbbreviation: agencyAbbreviation(agencyName),
      stageId: COTS_STAGE,
      highImpact: false,
      filterValues: {
        "reporting-type": ["cots"],
        agency: [agencyId],
        topic: [COTS_STAGE],
        stage: [COTS_STAGE],
        impact: [COTS_STAGE],
        classification: [COTS_STAGE],
        spotlight: ["cots"],
      },
      searchText: normalizeInventorySearchText(
        evidence.map((segment) => segment.text).join(" "),
      ),
      evidence,
      previewMetadata,
      service,
      item: itemFromProfile(profile, "cots", service, sourceShortLabel),
      profile,
    });
  }

  const recordsById = new Map(records.map((record) => [record.id, record]));
  if (recordsById.size !== records.length) {
    throw new FederalInventoryDataError(
      "INVALID_DATA",
      "Generated inventory IDs are not unique.",
    );
  }
  const {
    profiles: agencyProfiles,
    recordsByProfileId: agencyRecordsByProfileId,
  } = buildAgencyProfiles(records);
  const allProfiles = [
    ...records.map((record) => record.profile),
    ...agencyProfiles,
  ];
  const profilesById = new Map(
    allProfiles.map((profile) => [profile.id, profile]),
  );
  if (profilesById.size !== allProfiles.length) {
    throw new FederalInventoryDataError(
      "INVALID_DATA",
      "Generated profile IDs are not unique.",
    );
  }

  const facetLabels: InventoryDataset["facetLabels"] = Object.fromEntries(
    FACET_DEFINITIONS.map((definition) => [definition.id, new Map()]),
  );
  const register = (facetId: string, valueId: string, label: string) => {
    facetLabels[facetId].set(valueId, label);
  };
  register("reporting-type", "individual", "Individual use case");
  register("reporting-type", "cots", "Consolidated COTS use");
  register("stage", NOT_REPORTED, "Stage not reported");
  register("stage", COTS_STAGE, "Consolidated COTS (not applicable)");
  register("topic", COTS_STAGE, "Consolidated COTS (not applicable)");
  register("impact", COTS_STAGE, "Consolidated COTS (not applicable)");
  register(
    "classification",
    COTS_STAGE,
    "Consolidated COTS (not applicable)",
  );
  register("topic", NOT_REPORTED, "Topic not reported");
  register("impact", NOT_REPORTED, "Impact not reported");
  register("classification", NOT_REPORTED, "Classification not reported");
  for (const record of records) {
    register("agency", record.filterValues.agency[0], record.agencyName);
  }
  for (const { row } of individualBases) {
    const values: Array<[string, string]> = [
      ["topic", clean(row.topic_area)],
      ["stage", clean(row.development_stage)],
      ["impact", clean(row.is_high_impact)],
      ["classification", clean(row.classification)],
    ];
    for (const [facetId, value] of values) {
      if (value) register(facetId, stableToken(value), value);
    }
  }
  return {
    records,
    recordsById,
    profilesById,
    agencyRecordsByProfileId,
    facetLabels,
  };
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

async function fetchCsvAsset(
  url: string,
  label: string,
  signal: AbortSignal,
): Promise<string> {
  try {
    const response = await fetch(url, { signal });
    if (!response.ok) {
      throw new FederalInventoryDataError(
        "INVALID_DATA",
        `${label} could not be loaded (HTTP ${response.status}).`,
      );
    }
    return await response.text();
  } catch (error) {
    if (signal.aborted || isAbortError(error)) throw createAbortError();
    if (error instanceof FederalInventoryDataError) throw error;
    throw new FederalInventoryDataError(
      "INVALID_DATA",
      `${label} could not be loaded.`,
    );
  }
}

async function loadCsvSources(signal: AbortSignal): Promise<{
  cots: string;
  individual: string;
}> {
  if (import.meta.env.MODE === "test") {
    const [individualModule, cotsModule] = await Promise.all([
      import("../../Data/2025_individually_reported_AI_use_cases.csv?raw"),
      import("../../Data/2025_consolidated_COTS_AI_use_cases.csv?raw"),
    ]);
    if (signal.aborted) throw createAbortError();
    return {
      cots: cotsModule.default,
      individual: individualModule.default,
    };
  }

  const [individual, cots] = await Promise.all([
    fetchCsvAsset(
      individualCsvUrl,
      "Individual use case inventory",
      signal,
    ),
    fetchCsvAsset(cotsCsvUrl, "Consolidated COTS inventory", signal),
  ]);
  return { cots, individual };
}

const datasetLoader = createSharedAbortableLoader(
  async (signal): Promise<InventoryDataset> => {
    const [parserModule, csv] = await Promise.all([
      import("papaparse"),
      loadCsvSources(signal),
    ]);
    if (signal.aborted) throw createAbortError();
    const parser =
      (
        parserModule as unknown as {
          default?: PapaParser;
        }
      ).default ?? parserModule;
    const dataset = buildDataset(parser, csv.individual, csv.cots);
    if (signal.aborted) throw createAbortError();
    return dataset;
  },
);

const preloadController = new AbortController();

/** Begin the one production dataset load without delaying the application shell. */
export function preloadFederalInventoryData(): void {
  void datasetLoader.load(preloadController.signal).catch(() => {
    // The foreground request receives the same typed failure. The shared
    // loader deliberately leaves failures uncached so its retry can refetch.
  });
}

async function runWithSignal<T>(
  signal: AbortSignal,
  operation: () => T | Promise<T>,
): Promise<T> {
  if (signal.aborted) throw createAbortError();
  await Promise.resolve();
  if (signal.aborted) throw createAbortError();
  const result = await operation();
  if (signal.aborted) throw createAbortError();
  return result;
}

function requestPage(value?: number): number {
  if (value === undefined) return 0;
  if (!Number.isFinite(value) || value < 0) {
    throw new FederalInventoryDataError(
      "INVALID_REQUEST",
      "Page must be a finite, non-negative number.",
    );
  }
  return Math.floor(value);
}

function requestPageSize(value: number | undefined, fallback: number): number {
  if (value === undefined) return fallback;
  if (!Number.isFinite(value) || value <= 0) {
    throw new FederalInventoryDataError(
      "INVALID_REQUEST",
      "Page size must be a finite number greater than zero.",
    );
  }
  return Math.min(MAX_PAGE_SIZE, Math.floor(value));
}

function normalizedFilterValues(value: CatalogFilterValue): string[] {
  if (value === undefined) return [];
  const values = Array.isArray(value) ? value : [value];
  return Array.from(new Set(values.map(clean).filter(Boolean)));
}

function recordMatchesFilters(
  record: InventoryRecord,
  filters: CatalogRequest["filters"],
  omittedFacetId?: string,
): boolean {
  if (!filters) return true;
  return Object.entries(filters).every(([facetId, rawSelection]) => {
    if (facetId === omittedFacetId) return true;
    const selected = normalizedFilterValues(rawSelection);
    if (selected.length === 0) return true;
    const values = record.filterValues[facetId] ?? [];
    return selected.some((value) => values.includes(value));
  });
}

function queryTerms(query: string): string[] {
  return normalizeInventorySearchText(query).split(" ").filter(Boolean);
}

function recordMatchesQuery(record: InventoryRecord, terms: string[]): boolean {
  return terms.every((term) => record.searchText.includes(term));
}

function excerpt(value: string, max = 320): string {
  const text = compact(value);
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

function excerptAroundTerm(value: string, term: string, max: number): string {
  const text = compact(value);
  if (text.length <= max) return text;
  const index = text.toLocaleLowerCase("en-US").indexOf(term);
  if (index < 0) return excerpt(text, max);
  const padding = Math.max(0, Math.floor((max - term.length) / 2));
  const start = Math.max(0, Math.min(index - padding, text.length - max));
  const end = Math.min(text.length, start + max);
  return `${start > 0 ? "…" : ""}${text.slice(start, end).trim()}${
    end < text.length ? "…" : ""
  }`;
}

function matchesForQuery(
  record: InventoryRecord,
  query: string,
): CatalogMatch[] {
  const terms = queryTerms(query);
  if (terms.length === 0) return [];
  const direct = record.evidence.filter((segment) =>
    terms.every((term) => normalizedEvidenceText(segment).includes(term)),
  );
  const combined = terms.flatMap((term) => {
    const segment = record.evidence.find((candidate) =>
      normalizedEvidenceText(candidate).includes(term),
    );
    return segment ? [{ segment, term }] : [];
  });
  if (direct.length === 0 && combined.length !== terms.length) return [];
  if (direct.length === 0) {
    const snippetSize = Math.max(40, Math.floor(260 / combined.length));
    return [
      {
        id: `${record.id}:match:combined`,
        itemId: record.id,
        label: "Inventory record",
        title: "Matching fields",
        excerpt: combined
          .map(
            ({ segment, term }) =>
              `${segment.title}: ${excerptAroundTerm(segment.text, term, snippetSize)}`,
          )
          .join(" … "),
        matchedField: "Multiple fields",
        target: { profileId: record.id },
      },
    ];
  }
  return direct.map((segment) => ({
    id: `${record.id}:match:${segment.id}`,
    itemId: record.id,
    label: segment.label,
    title: segment.title,
    excerpt: excerpt(segment.text),
    matchedField: segment.title,
    target: segment.target,
  }));
}

function buildFacets(
  dataset: InventoryDataset,
  queryRecords: InventoryRecord[],
  filters: CatalogRequest["filters"],
): CatalogFacet[] {
  return FACET_DEFINITIONS.map((definition) => {
    const candidates = queryRecords.filter((record) =>
      recordMatchesFilters(record, filters, definition.id),
    );
    const labels = dataset.facetLabels[definition.id];
    const options = [...labels.entries()]
      .map(([id, label]) => ({
        id,
        label,
        count: candidates.filter((record) =>
          (record.filterValues[definition.id] ?? []).includes(id),
        ).length,
      }))
      .sort((left, right) => left.label.localeCompare(right.label));
    return {
      id: definition.id,
      label: definition.label,
      placeholder: definition.placeholder,
      selection: definition.selection,
      options,
    };
  });
}

const STAGE_STAT_DEFINITIONS = [
  { id: "pilot", label: "Pilot", valueId: "pilot" },
  {
    id: "pre-deployment",
    label: "Pre-deployment",
    valueId: "pre-deployment",
  },
  { id: "deployed", label: "Deployed", valueId: "deployed" },
  { id: "retired", label: "Retired", valueId: "retired" },
];

function buildStats(
  queryRecords: InventoryRecord[],
  filters: CatalogRequest["filters"],
): CatalogPage["stats"] {
  const candidates = queryRecords.filter((record) =>
    recordMatchesFilters(record, filters, "stage"),
  );
  return [
    { id: "all", label: "All", count: candidates.length },
    ...STAGE_STAT_DEFINITIONS.map((definition) => ({
      id: definition.id,
      label: definition.label,
      count: candidates.filter((record) =>
        record.filterValues.stage.includes(definition.valueId),
      ).length,
      selection: { facetId: "stage", valueId: definition.valueId },
    })),
  ];
}

function buildDistributions(
  queryRecords: InventoryRecord[],
  filters: CatalogRequest["filters"],
): DistributionGroup[] {
  const candidates = queryRecords.filter((record) =>
    recordMatchesFilters(record, filters),
  );
  const agencies = new Map<
    string,
    {
      label: string;
      shortLabel: string;
      categoryId: AgencyCategory;
      individual: number;
      cots: number;
    }
  >();

  for (const record of candidates) {
    const current = agencies.get(record.agencyId) ?? {
      label: record.agencyName,
      shortLabel: record.agencyAbbreviation,
      categoryId: record.agencyCategory,
      individual: 0,
      cots: 0,
    };
    current[record.kind] += 1;
    agencies.set(record.agencyId, current);
  }

  const categoryRank: Record<AgencyCategory, number> = {
    "cfo-act": 0,
    "non-cfo-act": 1,
  };
  return [...agencies.entries()]
    .map(([id, agency]) => ({
      id,
      label: agency.label,
      shortLabel: agency.shortLabel,
      categoryId: agency.categoryId,
      count: agency.individual + agency.cots,
      breakdown: [
        {
          id: "individual",
          label: "Individual use cases",
          count: agency.individual,
        },
        {
          id: "cots",
          label: "COTS in use",
          count: agency.cots,
        },
      ],
      selection: { facetId: "agency", valueId: id },
    }))
    .sort(
      (left, right) =>
        categoryRank[left.categoryId] - categoryRank[right.categoryId] ||
        right.count - left.count ||
        left.label.localeCompare(right.label),
    );
}

function compareDefault(left: InventoryRecord, right: InventoryRecord): number {
  return (
    left.agencyName.localeCompare(right.agencyName) ||
    left.title.localeCompare(right.title) ||
    left.id.localeCompare(right.id)
  );
}

function firstFilterValue(record: InventoryRecord, facetId: string): string {
  return record.filterValues[facetId]?.[0] ?? NOT_REPORTED;
}

function incrementCount(counts: Map<string, number>, value: string): void {
  counts.set(value, (counts.get(value) ?? 0) + 1);
}

/**
 * Build a deterministic discovery order that exposes the breadth of the
 * inventory instead of allowing one large agency to occupy the first pages.
 *
 * Each pass contributes at most one record per agency. Within an agency, the
 * next record favors dimensions that are still underrepresented in the
 * accumulated result. Stable source IDs resolve ties, so pagination and
 * shareable URLs never reshuffle between requests.
 */
function exploreRecords(records: InventoryRecord[]): InventoryRecord[] {
  const recordsByAgency = new Map<string, InventoryRecord[]>();
  for (const record of records) {
    const agencyRecords = recordsByAgency.get(record.agencyId) ?? [];
    agencyRecords.push(record);
    recordsByAgency.set(record.agencyId, agencyRecords);
  }

  const agencyGroups = [...recordsByAgency.values()]
    .map((agencyRecords) => agencyRecords.sort(compareDefault))
    .sort(
      (left, right) =>
        right.length - left.length || compareDefault(left[0], right[0]),
    );
  const dimensionCounts = {
    topic: new Map<string, number>(),
    stage: new Map<string, number>(),
    classification: new Map<string, number>(),
    kind: new Map<string, number>(),
  };
  const result: InventoryRecord[] = [];
  let highImpactCount = 0;
  let pass = 0;

  const score = (record: InventoryRecord): number => {
    const topic = firstFilterValue(record, "topic");
    const stage = firstFilterValue(record, "stage");
    const classification = firstFilterValue(record, "classification");
    const kind = firstFilterValue(record, "reporting-type");
    const highImpactShare = highImpactCount / Math.max(1, result.length);

    return (
      24 / (1 + (dimensionCounts.topic.get(topic) ?? 0)) +
      14 / (1 + (dimensionCounts.stage.get(stage) ?? 0)) +
      14 / (1 + (dimensionCounts.classification.get(classification) ?? 0)) +
      10 / (1 + (dimensionCounts.kind.get(kind) ?? 0)) +
      (record.highImpact && highImpactShare < 0.11 ? 12 : 0)
    );
  };

  while (result.length < records.length) {
    const groups = pass % 2 === 0 ? agencyGroups : [...agencyGroups].reverse();
    let selectedThisPass = 0;

    for (const agencyRecords of groups) {
      if (agencyRecords.length === 0) continue;

      let bestIndex = 0;
      let bestScore = score(agencyRecords[0]);
      for (let index = 1; index < agencyRecords.length; index += 1) {
        const candidateScore = score(agencyRecords[index]);
        if (
          candidateScore > bestScore ||
          (candidateScore === bestScore &&
            compareDefault(agencyRecords[index], agencyRecords[bestIndex]) < 0)
        ) {
          bestIndex = index;
          bestScore = candidateScore;
        }
      }

      const [selected] = agencyRecords.splice(bestIndex, 1);
      result.push(selected);
      incrementCount(
        dimensionCounts.topic,
        firstFilterValue(selected, "topic"),
      );
      incrementCount(
        dimensionCounts.stage,
        firstFilterValue(selected, "stage"),
      );
      incrementCount(
        dimensionCounts.classification,
        firstFilterValue(selected, "classification"),
      );
      incrementCount(
        dimensionCounts.kind,
        firstFilterValue(selected, "reporting-type"),
      );
      if (selected.highImpact) highImpactCount += 1;
      selectedThisPass += 1;
    }

    if (selectedThisPass === 0) break;
    pass += 1;
  }

  return result;
}

function sortRecords(
  records: InventoryRecord[],
  sort: CatalogSort | undefined,
): InventoryRecord[] {
  const next = [...records];
  switch (sort ?? shellConfig.catalog.defaultSort) {
    case "explore":
      return exploreRecords(next);
    case "title-desc":
      return next.sort(
        (left, right) =>
          right.title.localeCompare(left.title) || left.id.localeCompare(right.id),
      );
    case "title-asc":
      return next.sort(
        (left, right) =>
          left.title.localeCompare(right.title) || left.id.localeCompare(right.id),
      );
    case "impact-first":
      return next.sort(
        (left, right) =>
          Number(right.highImpact) - Number(left.highImpact) ||
          compareDefault(left, right),
      );
    case "stage-order":
      return next.sort(
        (left, right) =>
          (STAGE_ORDER[left.stageId] ?? 99) -
            (STAGE_ORDER[right.stageId] ?? 99) ||
          compareDefault(left, right),
      );
    case "agency-asc":
    case "relevance":
    default:
      return next.sort(compareDefault);
  }
}

function catalogPageFor(
  dataset: InventoryDataset,
  request: CatalogRequest,
): CatalogPage {
  const query = compact(clean(request.query));
  const terms = queryTerms(query);
  const queryRecords = dataset.records.filter((record) =>
    recordMatchesQuery(record, terms),
  );
  const filtered = queryRecords.filter((record) =>
    recordMatchesFilters(record, request.filters),
  );
  const sorted = sortRecords(filtered, request.sort);
  const page = requestPage(request.page);
  const pageSize = requestPageSize(
    request.pageSize,
    shellConfig.catalog.pageSize,
  );
  const start = page * pageSize;
  const pageRecords = sorted.slice(start, start + pageSize);
  const matchPageSize = shellConfig.catalog.matchPageSize;
  const items = pageRecords.map((record) => {
    const matches = matchesForQuery(record, query);
    return {
      ...structuredClone(record.item),
      filterValues: structuredClone(record.filterValues),
      matchCount: matches.length,
      initialMatches: matches.slice(0, matchPageSize),
      nextMatchPage: matches.length > 0 ? 1 : 0,
    };
  });
  return {
    query,
    items,
    total: sorted.length,
    page,
    pageSize,
    hasMore: start + pageSize < sorted.length,
    facets: buildFacets(dataset, queryRecords, request.filters),
    stats: buildStats(queryRecords, request.filters),
    distributions: buildDistributions(queryRecords, request.filters),
  };
}

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

export const FEDERAL_INVENTORY_CSV_FILENAME =
  "2025-federal-ai-use-case-inventory.csv";

/** Export the complete active result set; pagination is intentionally ignored. */
export async function exportFederalInventoryCatalogCsv(
  request: CatalogRequest = {},
  signal: AbortSignal = new AbortController().signal,
): Promise<string> {
  const dataset = await datasetLoader.load(signal);
  if (signal.aborted) throw createAbortError();
  const query = compact(clean(request.query));
  const terms = queryTerms(query);
  const records = sortRecords(
    dataset.records.filter(
      (record) =>
        recordMatchesQuery(record, terms) &&
        recordMatchesFilters(record, request.filters),
    ),
    request.sort,
  );
  const rows = records.map((record) => [
    record.id,
    record.kind === "individual" ? "Individual use case" : "COTS in use",
    record.title,
    record.agencyName,
    record.agencyCategory === "cfo-act" ? "CFO Act" : "Non-CFO Act",
    record.agencyAbbreviation,
    dataset.facetLabels.stage.get(record.stageId) ?? record.stageId,
  ]);
  return [
    [
      "Catalog record ID",
      "Reporting type",
      "Use case name",
      "Agency",
      "Agency category",
      "Agency abbreviation",
      "Development stage",
    ],
    ...rows,
  ]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n");
}

function recordById(dataset: InventoryDataset, id: string): InventoryRecord {
  const normalizedId = clean(id);
  if (!normalizedId) {
    throw new FederalInventoryDataError(
      "INVALID_REQUEST",
      "An inventory profile ID is required.",
    );
  }
  const record = dataset.recordsById.get(normalizedId);
  if (!record) {
    throw new FederalInventoryDataError(
      "NOT_FOUND",
      `No inventory record exists for ID "${id}".`,
    );
  }
  return record;
}

function profileById(dataset: InventoryDataset, id: string): ContentProfile {
  const normalizedId = clean(id);
  if (!normalizedId) {
    throw new FederalInventoryDataError(
      "INVALID_REQUEST",
      "An inventory profile ID is required.",
    );
  }
  const profile = dataset.profilesById.get(normalizedId);
  if (!profile) {
    throw new FederalInventoryDataError(
      "NOT_FOUND",
      `No inventory profile exists for ID "${id}".`,
    );
  }
  return profile;
}

function hydrateAgencyRelatedItems(
  dataset: InventoryDataset,
  profile: ContentProfile,
): ContentProfile {
  const agencyRecords = dataset.agencyRecordsByProfileId.get(profile.id);
  if (!agencyRecords) return profile;

  for (const article of profile.articles) {
    if (article.relatedItems) continue;
    article.relatedItems = agencyRecords
      .filter((record) => record.service.target.articleId === article.id)
      .sort(
        (left, right) =>
          left.title.localeCompare(right.title) || left.id.localeCompare(right.id),
      )
      .map(relatedCatalogItem);
  }
  return profile;
}

function agencyProfileSearchResults(
  dataset: InventoryDataset,
  profile: ContentProfile,
  query: string,
): ProfileSearchResult[] {
  const terms = queryTerms(query);
  if (terms.length === 0) return [];
  const agencyRecords = dataset.agencyRecordsByProfileId.get(profile.id) ?? [];
  const agencyText = normalizeInventorySearchText(
    [profile.kindLabel, profile.title, profile.subtitle]
      .filter(Boolean)
      .join(" "),
  );
  if (terms.every((term) => agencyText.includes(term))) {
    const article = profile.articles.find(
      (candidate) => candidate.id === profile.defaultArticleId,
    );
    return [
      {
        id: `${profile.id}:profile-search:agency`,
        profileId: profile.id,
        articleId: article?.id,
        nodeId: article?.nodeId,
        title: profile.title,
        excerpt: `${agencyRecords.length.toLocaleString("en-US")} reported use ${
          agencyRecords.length === 1 ? "case" : "cases"
        } across ${profile.articles.length.toLocaleString("en-US")} ${
          profile.articles.length === 1 ? "service" : "services"
        }`,
        matchedField: "Agency",
        target: {
          profileId: profile.id,
          nodeId: article?.nodeId,
          articleId: article?.id,
          tabId: AGENCY_SERVICES_TAB,
        },
      },
    ];
  }

  return profile.articles.flatMap((article) => {
    const serviceRecords = agencyRecords.filter(
      (record) => record.service.target.articleId === article.id,
    );
    const serviceText = normalizeInventorySearchText(
      [article.eyebrow, article.title].filter(Boolean).join(" "),
    );
    const serviceMatches = terms.every((term) => serviceText.includes(term));
    const matchingRecord = serviceRecords.find((record) =>
      recordMatchesQuery(record, terms),
    );
    if (!serviceMatches && !matchingRecord) return [];

    const matchingExcerpt = matchingRecord
      ? matchesForQuery(matchingRecord, query)[0]?.excerpt
      : undefined;
    return [
      {
        id: `${profile.id}:profile-search:${article.id}`,
        profileId: profile.id,
        articleId: article.id,
        nodeId: article.nodeId,
        title: article.title,
        excerpt:
          matchingExcerpt ??
          `${serviceRecords.length.toLocaleString("en-US")} related ${
            serviceRecords.length === 1 ? "use case" : "use cases"
          }`,
        matchedField: serviceMatches
          ? article.eyebrow ?? "Service"
          : "Related use case",
        target: {
          profileId: profile.id,
          nodeId: article.nodeId,
          articleId: article.id,
          tabId: AGENCY_SERVICES_TAB,
        },
      },
    ];
  });
}

export const federalInventoryDataSource: UiShellDataSource = {
  searchCatalog(request, signal) {
    return runWithSignal(signal, async () =>
      catalogPageFor(await datasetLoader.load(signal), request),
    );
  },

  loadCatalogMatches(request: CatalogMatchRequest, signal) {
    return runWithSignal(signal, async (): Promise<CatalogMatchPage> => {
      const dataset = await datasetLoader.load(signal);
      const record = recordById(dataset, clean(request.itemId));
      const query = compact(clean(request.query));
      const matches = matchesForQuery(record, query);
      const page = requestPage(request.page);
      const pageSize = requestPageSize(
        request.pageSize,
        shellConfig.catalog.matchPageSize,
      );
      const start = page * pageSize;
      return {
        itemId: record.id,
        query,
        matches: matches.slice(start, start + pageSize),
        total: matches.length,
        page,
        pageSize,
        hasMore: start + pageSize < matches.length,
      };
    });
  },

  loadPreview(target, signal) {
    return runWithSignal(signal, async (): Promise<ProfilePreview> => {
      const dataset = await datasetLoader.load(signal);
      const record = recordById(dataset, clean(target.profileId));
      const profile = record.profile;
      return {
        target: structuredClone(target),
        kindLabel: profile.kindLabel,
        title: profile.title,
        description: profile.description,
        sourceLabel: profile.sourceLabel,
        sourceShortLabel: record.item.sourceShortLabel,
        byline: profile.byline,
        badges: structuredClone(profile.badges),
        metadata: structuredClone(record.previewMetadata),
      };
    });
  },

  loadProfile(profileId, signal) {
    return runWithSignal(signal, async () => {
      const dataset = await datasetLoader.load(signal);
      return structuredClone(
        hydrateAgencyRelatedItems(dataset, profileById(dataset, profileId)),
      );
    });
  },

  searchProfile(request: ProfileSearchRequest, signal) {
    return runWithSignal(signal, async (): Promise<ProfileSearchPage> => {
      const dataset = await datasetLoader.load(signal);
      const profile = profileById(dataset, request.profileId);
      const record = dataset.recordsById.get(profile.id);
      const query = compact(clean(request.query));
      const results: ProfileSearchResult[] = record
        ? matchesForQuery(record, query).map((match) => ({
            id: `${match.id}:profile-search`,
            profileId: record.id,
            articleId: match.target.articleId,
            nodeId: match.target.nodeId,
            title: match.title ?? record.title,
            excerpt: match.excerpt,
            matchedField: match.matchedField,
            target: match.target,
          }))
        : agencyProfileSearchResults(dataset, profile, query);
      const page = requestPage(request.page);
      const pageSize = requestPageSize(request.pageSize, 20);
      const start = page * pageSize;
      return {
        profileId: profile.id,
        query,
        results: results.slice(start, start + pageSize),
        total: results.length,
        page,
        pageSize,
        hasMore: start + pageSize < results.length,
      };
    });
  },
};

export async function loadFederalInventorySummary(
  signal: AbortSignal = new AbortController().signal,
) {
  const dataset = await datasetLoader.load(signal);
  return Object.freeze({
    total: dataset.records.length,
    individual: dataset.records.filter((record) => record.kind === "individual")
      .length,
    cots: dataset.records.filter((record) => record.kind === "cots").length,
    agencies: new Set(dataset.records.map((record) => record.agencyName)).size,
  });
}
