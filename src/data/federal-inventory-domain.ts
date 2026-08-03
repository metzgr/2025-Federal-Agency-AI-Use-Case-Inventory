/**
 * Platform-neutral parsing and normalization for the published federal AI
 * inventory. Browser UI projections and public HTTP DTOs are deliberately
 * built on top of this module instead of consuming CSV rows directly.
 */

export const REPORTING_YEAR = 2025 as const;
export const NOT_REPORTED = "not-reported";
export const COTS_STAGE = "cots-not-applicable";

export const INDIVIDUAL_FIELDS = [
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

export const COTS_FIELDS = [
  "Agency",
  "AI Use Case",
  "Agency Use (Y/N)?",
  "Name of Commercial Product or Service Used",
  "Estimated # of Licenses/Users",
] as const;

export const INDIVIDUAL_DATASET =
  "2025_individually_reported_AI_use_cases.csv";
export const COTS_DATASET = "2025_consolidated_COTS_AI_use_cases.csv";

export type IndividualField = (typeof INDIVIDUAL_FIELDS)[number];
export type CotsField = (typeof COTS_FIELDS)[number];
export type IndividualSourceRow = Record<IndividualField, string>;
export type CotsSourceRow = Record<CotsField, string>;
export type PapaParser = Pick<typeof import("papaparse"), "parse">;
export type FederalInventoryRecordKind = "individual" | "cots";
export type FederalInventoryAgencyCategory = "cfo-act" | "non-cfo-act";
export type FederalInventoryReportedValue =
  | string
  | boolean
  | string[]
  | null;
export type FederalInventoryReportedFields = Record<
  string,
  FederalInventoryReportedValue
>;

export interface FederalInventoryAgency {
  id: string;
  name: string;
  abbreviation: string;
  category: FederalInventoryAgencyCategory;
}

interface FederalInventoryDomainRecordBase {
  id: string;
  reportingYear: typeof REPORTING_YEAR;
  reportingType: FederalInventoryRecordKind;
  title: string;
  agency: FederalInventoryAgency;
  bureauOrComponent: string | null;
  topic: string | null;
  classification: string | null;
  developmentStage: string | null;
  stageId: string;
  highImpact: boolean;
  highImpactDesignation: string | null;
  productOrService: string | null;
  sourceDataset: string;
  reportedFields: FederalInventoryReportedFields;
  searchText: string;
  semanticText: string;
}

export interface IndividualDomainRecord
  extends FederalInventoryDomainRecordBase {
  reportingType: "individual";
  sourceRow: IndividualSourceRow;
}

export interface CotsDomainRecord extends FederalInventoryDomainRecordBase {
  reportingType: "cots";
  sourceRow: CotsSourceRow;
}

export type FederalInventoryDomainRecord =
  | IndividualDomainRecord
  | CotsDomainRecord;

export interface FederalInventoryDomainDataset {
  records: FederalInventoryDomainRecord[];
  recordsById: Map<string, FederalInventoryDomainRecord>;
}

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

export function clean(value: unknown): string {
  return typeof value === "string"
    ? value.normalize("NFKC").replace(/\r\n?/g, "\n").trim()
    : "";
}

export function compact(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function nullable(value: unknown): string | null {
  const normalized = clean(value);
  return normalized || null;
}

export function normalizeInventorySearchText(value: string): string {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase("en-US")
    .replace(/[\p{P}\p{S}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function canonicalAgencyName(value: string): string {
  return AGENCY_ALIASES[value] ?? value;
}

export function agencyCategory(
  agencyName: string,
): FederalInventoryAgencyCategory {
  return CFO_ACT_AGENCIES.has(agencyName) ? "cfo-act" : "non-cfo-act";
}

export function agencySourceShortLabel(
  agencyName: string,
  reportedAbbreviation = "",
): string | undefined {
  const configured = AGENCY_ABBREVIATIONS[agencyName];
  if (configured) return configured;

  const reported = compact(clean(reportedAbbreviation));
  return reported ? reported.toLocaleUpperCase("en-US") : undefined;
}

export function agencyAbbreviation(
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

export function stableToken(value: string): string {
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

export function parseReportedList(value: string): string[] {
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

export function formatOperationalDate(value: string): string {
  return clean(value).replace(/\s+00:00:00$/, "");
}

export function safeHttpUrl(value: string): string | undefined {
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

function individualReportedFields(
  row: IndividualSourceRow,
): FederalInventoryReportedFields {
  return {
    agency: nullable(row.agency),
    agency_name: nullable(row.agency_name),
    id: nullable(row.id),
    use_case_name: nullable(row.use_case_name),
    agency_bureau: nullable(row.agency_bureau),
    contact_email: nullable(row.contact_email),
    is_withheld: nullable(row.is_withheld),
    development_stage: nullable(row.development_stage),
    is_high_impact: nullable(row.is_high_impact),
    hi_justification: nullable(row.HI_justification),
    topic_area: nullable(row.topic_area),
    classification: nullable(row.classification),
    problem_solved: nullable(row.problem_solved),
    benefits: nullable(row.benefits),
    system_outputs: nullable(row.system_outputs),
    operational_date: formatOperationalDate(row.operational_date) || null,
    contracting_usage: nullable(row.contracting_usage),
    vendor_name: nullable(row.vendor_name),
    have_ato: nullable(row.have_ato),
    system_name_ato: nullable(row.system_name_ato),
    data_description: nullable(row.data_description),
    link_to_data: nullable(row.link_to_data),
    has_pii: nullable(row.has_pii),
    pia_url: nullable(row.pia_url),
    demographic_features: parseReportedList(row.demographic_features),
    has_custom_code: nullable(row.has_custom_code),
    code_url: nullable(row.code_url),
    hi_testing_conducted: nullable(row.hi_testing_conducted),
    hi_assessment_completed: nullable(row.hi_assessment_completed),
    hi_potential_impacts: nullable(row.hi_potential_impacts),
    hi_independent_review: nullable(row.hi_independent_review),
    hi_ongoing_monitoring: nullable(row.hi_ongoing_monitoring),
    hi_training_established: nullable(row.hi_training_established),
    hi_failsafe_presence: nullable(row.hi_failsafe_presence),
    hi_appeal_process: nullable(row.hi_appeal_process),
    hi_public_consultation: parseReportedList(row.hi_public_consultation),
  };
}

function cotsReportedFields(row: CotsSourceRow): FederalInventoryReportedFields {
  return {
    agency: nullable(row.Agency),
    ai_use_case: nullable(row["AI Use Case"]),
    agency_use: clean(row["Agency Use (Y/N)?"]) === "Y",
    product_or_service: nullable(
      row["Name of Commercial Product or Service Used"],
    ),
    estimated_licenses_or_users: nullable(
      row["Estimated # of Licenses/Users"],
    ),
  };
}

const SEMANTIC_LABELS: Record<string, string> = {
  use_case_name: "Use case",
  agency_bureau: "Bureau or component",
  is_withheld: "Disclosure status",
  development_stage: "Development stage",
  is_high_impact: "High-impact designation",
  hi_justification: "High-impact justification",
  topic_area: "Topic",
  classification: "AI classification",
  problem_solved: "Problem addressed",
  benefits: "Expected benefits",
  system_outputs: "System outputs",
  operational_date: "Operational date",
  contracting_usage: "Contracting usage",
  vendor_name: "Vendor",
  have_ato: "Authorization to operate",
  system_name_ato: "Authorized system",
  data_description: "Data description",
  has_pii: "Personally identifiable information",
  demographic_features: "Demographic features",
  has_custom_code: "Custom code",
  hi_testing_conducted: "High-impact testing",
  hi_assessment_completed: "High-impact assessment",
  hi_potential_impacts: "Potential impacts",
  hi_independent_review: "Independent review",
  hi_ongoing_monitoring: "Ongoing monitoring",
  hi_training_established: "Training",
  hi_failsafe_presence: "Failsafe",
  hi_appeal_process: "Appeal process",
  hi_public_consultation: "Public consultation",
  ai_use_case: "Reported task",
  agency_use: "Agency use",
  product_or_service: "Product or service",
  estimated_licenses_or_users: "Estimated licenses or users",
};

const SEMANTIC_EXCLUDED_FIELDS = new Set([
  "agency",
  "agency_name",
  "id",
  "contact_email",
  "link_to_data",
  "pia_url",
  "code_url",
]);

function redactEmailAddresses(value: string): string {
  return value.replace(
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    "[email omitted]",
  );
}

export function buildSemanticText(
  title: string,
  agencyName: string,
  fields: FederalInventoryReportedFields,
): string {
  const lines = [
    `Use case: ${redactEmailAddresses(title)}`,
    `Agency: ${redactEmailAddresses(agencyName)}`,
  ];
  for (const [key, value] of Object.entries(fields)) {
    if (SEMANTIC_EXCLUDED_FIELDS.has(key) || value === null) continue;
    const rendered = Array.isArray(value) ? value.join("; ") : String(value);
    if (!rendered) continue;
    lines.push(
      `${SEMANTIC_LABELS[key] ?? key}: ${redactEmailAddresses(rendered)}`,
    );
  }
  return lines.join("\n");
}

function agencyIdentity(
  agencyName: string,
  reportedAbbreviation = "",
): FederalInventoryAgency {
  return {
    id: stableToken(agencyName),
    name: agencyName,
    abbreviation: agencyAbbreviation(agencyName, reportedAbbreviation),
    category: agencyCategory(agencyName),
  };
}

export function buildFederalInventoryDomainDataset(
  parser: PapaParser,
  individualCsv: string,
  cotsCsv: string,
): FederalInventoryDomainDataset {
  const individualRows = parseCsv<IndividualSourceRow>(
    parser,
    individualCsv,
    INDIVIDUAL_FIELDS,
    "Individual use case inventory",
  );
  const cotsRows = parseCsv<CotsSourceRow>(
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

  const individualBases = individualRows.map((sourceRow) => {
    const agencyName = canonicalAgencyName(clean(sourceRow.agency_name));
    if (!agencyName) {
      throw new FederalInventoryDataError(
        "INVALID_DATA",
        "An individual use case is missing its agency name.",
      );
    }
    const reportedId = clean(sourceRow.id);
    const rowFingerprint = fingerprint(
      canonicalRow(sourceRow, INDIVIDUAL_FIELDS),
    );
    const agencyKey = stableToken(agencyName);
    const sourceKey = `${agencyName}\u0000${reportedId}`;
    const base = reportedId
      ? sourceKeyCounts.get(sourceKey) === 1
        ? `individual:${agencyKey}:${stableToken(reportedId)}`
        : `individual:${agencyKey}:${stableToken(reportedId)}:${rowFingerprint}`
      : `individual:${agencyKey}:generated:${rowFingerprint}`;
    return { sourceRow, agencyName, base };
  });

  const baseCounts = new Map<string, number>();
  for (const { base } of individualBases) {
    baseCounts.set(base, (baseCounts.get(base) ?? 0) + 1);
  }
  const baseOccurrences = new Map<string, number>();

  const records: FederalInventoryDomainRecord[] = individualBases.map(
    ({ sourceRow, agencyName, base }) => {
      const occurrence = (baseOccurrences.get(base) ?? 0) + 1;
      baseOccurrences.set(base, occurrence);
      const id =
        (baseCounts.get(base) ?? 0) > 1 ? `${base}:copy-${occurrence}` : base;
      const title =
        clean(sourceRow.use_case_name) || clean(sourceRow.id) || agencyName;
      const reportedFields = individualReportedFields(sourceRow);
      const agency = agencyIdentity(agencyName, sourceRow.agency);
      const developmentStage = nullable(sourceRow.development_stage);
      const highImpactDesignation = nullable(sourceRow.is_high_impact);
      const semanticText = buildSemanticText(
        title,
        agencyName,
        reportedFields,
      );
      return {
        id,
        reportingYear: REPORTING_YEAR,
        reportingType: "individual" as const,
        title,
        agency,
        bureauOrComponent: nullable(sourceRow.agency_bureau),
        topic: nullable(sourceRow.topic_area),
        classification: nullable(sourceRow.classification),
        developmentStage,
        stageId: developmentStage ? stableToken(developmentStage) : NOT_REPORTED,
        highImpact: highImpactDesignation === "High-impact",
        highImpactDesignation,
        productOrService: null,
        sourceDataset: INDIVIDUAL_DATASET,
        reportedFields,
        searchText: normalizeInventorySearchText(semanticText),
        semanticText,
        sourceRow,
      };
    },
  );

  for (const sourceRow of cotsRows) {
    const agencyName = canonicalAgencyName(clean(sourceRow.Agency));
    const title = clean(sourceRow["AI Use Case"]);
    if (!agencyName || !title) {
      throw new FederalInventoryDataError(
        "INVALID_DATA",
        "A consolidated COTS use is missing its agency or task.",
      );
    }
    const agency = agencyIdentity(agencyName);
    const reportedFields = cotsReportedFields(sourceRow);
    const semanticText = buildSemanticText(title, agencyName, reportedFields);
    records.push({
      id: `cots:${stableToken(agencyName)}:${fingerprint(title)}`,
      reportingYear: REPORTING_YEAR,
      reportingType: "cots",
      title,
      agency,
      bureauOrComponent: null,
      topic: null,
      classification: null,
      developmentStage: null,
      stageId: COTS_STAGE,
      highImpact: false,
      highImpactDesignation: null,
      productOrService: nullable(
        sourceRow["Name of Commercial Product or Service Used"],
      ),
      sourceDataset: COTS_DATASET,
      reportedFields,
      searchText: normalizeInventorySearchText(semanticText),
      semanticText,
      sourceRow,
    });
  }

  const recordsById = new Map(records.map((record) => [record.id, record]));
  if (recordsById.size !== records.length) {
    throw new FederalInventoryDataError(
      "INVALID_DATA",
      "Generated inventory IDs are not unique.",
    );
  }
  return { records, recordsById };
}
