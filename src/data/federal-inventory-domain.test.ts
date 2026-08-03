import { describe, expect, it } from "vitest";
import * as Papa from "papaparse";

import {
  COTS_FIELDS,
  INDIVIDUAL_FIELDS,
  buildFederalInventoryDomainDataset,
  fingerprint,
} from "./federal-inventory-domain";

type IndividualInput = Record<(typeof INDIVIDUAL_FIELDS)[number], string>;
type CotsInput = Record<(typeof COTS_FIELDS)[number], string>;

const NORMALIZED_INDIVIDUAL_FIELDS = [
  "agency",
  "agency_name",
  "id",
  "use_case_name",
  "agency_bureau",
  "contact_email",
  "is_withheld",
  "development_stage",
  "is_high_impact",
  "hi_justification",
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

const NORMALIZED_COTS_FIELDS = [
  "agency",
  "ai_use_case",
  "agency_use",
  "product_or_service",
  "estimated_licenses_or_users",
] as const;

function emptyRow<Fields extends readonly string[]>(
  fields: Fields,
): Record<Fields[number], string> {
  return Object.fromEntries(fields.map((field) => [field, ""])) as Record<
    Fields[number],
    string
  >;
}

function individual(overrides: Partial<IndividualInput> = {}): IndividualInput {
  return {
    ...emptyRow(INDIVIDUAL_FIELDS),
    agency: "TST",
    agency_name: "Test Agency",
    id: "TST-001",
    use_case_name: "Mission Helper",
    ...overrides,
  };
}

function cots(overrides: Partial<CotsInput> = {}): CotsInput {
  return {
    ...emptyRow(COTS_FIELDS),
    Agency: "Test Agency",
    "AI Use Case": "Drafting public correspondence using AI.",
    "Agency Use (Y/N)?": "Y",
    "Name of Commercial Product or Service Used": "ToolCo Assistant",
    "Estimated # of Licenses/Users": "101-1000",
    ...overrides,
  };
}

function csv<Fields extends readonly string[]>(
  fields: Fields,
  rows: Array<Record<Fields[number], string>>,
): string {
  return Papa.unparse({
    fields: [...fields],
    data: rows.map((row) =>
      fields.map((field) => row[field as Fields[number]]),
    ),
  });
}

function build(individualRows: IndividualInput[], cotsRows: CotsInput[] = []) {
  return buildFederalInventoryDomainDataset(
    Papa,
    csv(INDIVIDUAL_FIELDS, individualRows),
    csv(COTS_FIELDS, cotsRows),
  );
}

function canonicalIndividualRow(row: IndividualInput): string {
  return INDIVIDUAL_FIELDS.map((field) =>
    row[field].normalize("NFKC").replace(/\s+/g, " ").trim(),
  ).join("\u001f");
}

describe("federal inventory domain dataset", () => {
  it("normalizes every published individual field without losing multi-state answers", () => {
    const row = individual({
      agency_bureau: "Digital Service",
      contact_email: "public-inquiries@test.gov",
      is_withheld: "No",
      development_stage: "Pilot",
      is_high_impact: "High-impact",
      HI_justification: "Supports a consequential operational decision.",
      topic_area: "Service Delivery",
      classification: "Generative AI",
      problem_solved: "Staff spend too long triaging complex requests.",
      benefits: "Faster and more consistent public service.",
      system_outputs: "A ranked response recommendation.",
      operational_date: "2026-01-02 00:00:00",
      contracting_usage: "Contracting and In House",
      vendor_name: "ToolCo",
      have_ato: "Yes",
      system_name_ato: "Mission Platform",
      data_description: "Public guidance and reviewed historical requests.",
      link_to_data: "https://data.gov/example",
      has_pii: "No",
      pia_url: "https://example.gov/privacy",
      demographic_features: "['b) Sex', 'c) Age']",
      has_custom_code: "Yes",
      code_url: "https://github.com/example/mission-helper",
      hi_testing_conducted: "Yes",
      hi_assessment_completed: "In-progress",
      hi_potential_impacts: "An incorrect recommendation could delay service.",
      hi_independent_review: "CAIO Review",
      hi_ongoing_monitoring: "Yes - Monitoring Established",
      hi_training_established: "Training Established",
      hi_failsafe_presence: "Not Applicable",
      hi_appeal_process: "Appeal Process Established",
      hi_public_consultation: "['Usability Testing', 'Public Hearings']",
    });

    const record = build([row]).records[0];

    expect(record).toMatchObject({
      id: "individual:test-agency:tst-001",
      reportingType: "individual",
      title: "Mission Helper",
      agency: {
        id: "test-agency",
        name: "Test Agency",
        abbreviation: "TST",
      },
      bureauOrComponent: "Digital Service",
      topic: "Service Delivery",
      classification: "Generative AI",
      developmentStage: "Pilot",
      highImpact: true,
    });
    expect(Object.keys(record.reportedFields).sort()).toEqual(
      [...NORMALIZED_INDIVIDUAL_FIELDS].sort(),
    );
    expect(record.reportedFields).toMatchObject({
      agency: "TST",
      agency_name: "Test Agency",
      id: "TST-001",
      use_case_name: "Mission Helper",
      agency_bureau: "Digital Service",
      contact_email: "public-inquiries@test.gov",
      is_withheld: "No",
      development_stage: "Pilot",
      is_high_impact: "High-impact",
      hi_justification: "Supports a consequential operational decision.",
      operational_date: "2026-01-02",
      have_ato: "Yes",
      has_pii: "No",
      demographic_features: ["b) Sex", "c) Age"],
      has_custom_code: "Yes",
      hi_testing_conducted: "Yes",
      hi_assessment_completed: "In-progress",
      hi_independent_review: "CAIO Review",
      hi_failsafe_presence: "Not Applicable",
      hi_public_consultation: ["Usability Testing", "Public Hearings"],
    });
    expect(record.semanticText).toContain("Mission Helper");
    expect(record.semanticText).toContain(
      "Staff spend too long triaging complex requests.",
    );
    expect(record.semanticText).toContain(
      "Faster and more consistent public service.",
    );
    expect(record.semanticText).toContain("A ranked response recommendation.");
    expect(record.semanticText).toContain("Service Delivery");
    expect(record.semanticText).toContain("Generative AI");
    expect(record.semanticText).not.toContain("public-inquiries@test.gov");
  });

  it("uses explicit nulls and empty arrays for unreported optional values", () => {
    const record = build([
      individual({
        id: "TST-SPARSE",
        use_case_name: "",
      }),
    ]).records[0];

    expect(record).toMatchObject({
      id: "individual:test-agency:tst-sparse",
      title: "TST-SPARSE",
      bureauOrComponent: null,
      topic: null,
      classification: null,
      developmentStage: null,
      highImpact: false,
    });
    expect(Object.keys(record.reportedFields).sort()).toEqual(
      [...NORMALIZED_INDIVIDUAL_FIELDS].sort(),
    );
    expect(record.reportedFields).toMatchObject({
      use_case_name: null,
      agency_bureau: null,
      contact_email: null,
      operational_date: null,
      have_ato: null,
      has_pii: null,
      demographic_features: [],
      has_custom_code: null,
      hi_public_consultation: [],
    });
    expect(record.semanticText).not.toContain("undefined");
    expect(record.semanticText).not.toContain("null");
  });

  it("derives deterministic opaque IDs for duplicate and missing reported IDs", () => {
    const duplicateA = individual({
      id: "DUP-1",
      use_case_name: "Duplicate Alpha",
    });
    const duplicateB = individual({
      id: "DUP-1",
      use_case_name: "Duplicate Beta",
    });
    const missingId = individual({
      id: "",
      use_case_name: "No Reported Identifier",
    });
    const otherAgency = individual({
      agency: "TWO",
      agency_name: "Second Agency",
      id: "DUP-1",
      use_case_name: "Same ID Different Agency",
    });
    const rows = [duplicateA, duplicateB, missingId, otherAgency];

    const first = build(rows).records;
    const replay = build(rows).records;
    const idsByTitle = new Map(first.map((record) => [record.title, record.id]));

    expect(replay.map((record) => record.id)).toEqual(
      first.map((record) => record.id),
    );
    expect(new Set(first.map((record) => record.id))).toHaveLength(rows.length);
    expect(idsByTitle.get("Duplicate Alpha")).toBe(
      `individual:test-agency:dup-1:${fingerprint(
        canonicalIndividualRow(duplicateA),
      )}`,
    );
    expect(idsByTitle.get("Duplicate Beta")).toBe(
      `individual:test-agency:dup-1:${fingerprint(
        canonicalIndividualRow(duplicateB),
      )}`,
    );
    expect(idsByTitle.get("No Reported Identifier")).toBe(
      `individual:test-agency:generated:${fingerprint(
        canonicalIndividualRow(missingId),
      )}`,
    );
    expect(idsByTitle.get("Same ID Different Agency")).toBe(
      "individual:second-agency:dup-1",
    );
  });

  it("includes only affirmative COTS uses and normalizes their complete report", () => {
    const affirmative = cots();
    const records = build(
      [],
      [
        affirmative,
        cots({
          "AI Use Case": "A non-use questionnaire row.",
          "Agency Use (Y/N)?": "N",
          "Name of Commercial Product or Service Used": "",
          "Estimated # of Licenses/Users": "",
        }),
        cots({
          "AI Use Case": "An unanswered questionnaire row.",
          "Agency Use (Y/N)?": "",
          "Name of Commercial Product or Service Used": "",
          "Estimated # of Licenses/Users": "",
        }),
      ],
    ).records;

    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({
      id: `cots:test-agency:${fingerprint(affirmative["AI Use Case"])}`,
      reportingType: "cots",
      title: "Drafting public correspondence using AI.",
      agency: {
        id: "test-agency",
        name: "Test Agency",
      },
      bureauOrComponent: null,
      topic: null,
      classification: null,
      developmentStage: null,
      highImpact: false,
      productOrService: "ToolCo Assistant",
    });
    expect(Object.keys(records[0].reportedFields).sort()).toEqual(
      [...NORMALIZED_COTS_FIELDS].sort(),
    );
    expect(records[0].reportedFields).toEqual({
      agency: "Test Agency",
      ai_use_case: "Drafting public correspondence using AI.",
      agency_use: true,
      product_or_service: "ToolCo Assistant",
      estimated_licenses_or_users: "101-1000",
    });
    expect(records[0].semanticText).toContain(
      "Drafting public correspondence using AI.",
    );
    expect(records[0].semanticText).toContain("ToolCo Assistant");
    expect(records[0].semanticText).toContain("Test Agency");
  });

  it("builds semantic text deterministically from substantive reported fields", () => {
    const base = individual({
      contact_email: "first-contact@test.gov",
      problem_solved:
        "Detect a changing operational pattern; questions go to embedded-contact@test.gov.",
      benefits: "Help analysts respond sooner.",
      system_outputs: "A reviewed risk score.",
    });
    const contactOnlyChange = individual({
      ...base,
      contact_email: "second-contact@test.gov",
    });
    const substantiveChange = individual({
      ...base,
      problem_solved: "Detect a materially different operational pattern.",
    });

    const first = build([base]).records[0].semanticText;
    const replay = build([base]).records[0].semanticText;
    const contactChanged = build([contactOnlyChange]).records[0].semanticText;
    const substantiveChanged = build([substantiveChange]).records[0].semanticText;

    expect(replay).toBe(first);
    expect(contactChanged).toBe(first);
    expect(substantiveChanged).not.toBe(first);
    expect(first).not.toContain("first-contact@test.gov");
    expect(first).not.toContain("embedded-contact@test.gov");
    expect(first).toContain("[email omitted]");
  });
});
