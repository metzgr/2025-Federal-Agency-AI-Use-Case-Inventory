import { z } from "@hono/zod-openapi";

export const API_SCHEMA_VERSION = "1.0.0";
export const REPORTING_YEAR = 2025;
export const DEFAULT_PAGE_LIMIT = 200;
export const MAX_PAGE_LIMIT = 1_000;

const NullableStringSchema = z.string().nullable();
const reportedString = (description: string) =>
  z.string().nullable().openapi({ description });
const reportedList = (description: string) =>
  z.array(z.string()).openapi({ description });

export const IndividualReportedFieldsSchema = z
  .object({
    agency: reportedString("Agency abbreviation as reported by the source."),
    agency_name: reportedString("Master agency name as reported by the source."),
    id: reportedString("Agency-reported use-case identifier."),
    use_case_name: reportedString("Agency-reported use-case title."),
    agency_bureau: reportedString(
      "Bureau, office, or component responsible for the use case.",
    ),
    contact_email: reportedString("Public contact email reported for the use case."),
    is_withheld: reportedString("Public-disclosure status reported by the agency."),
    development_stage: reportedString("Current reported development stage."),
    is_high_impact: reportedString("Reported high-impact designation."),
    hi_justification: reportedString(
      "Agency justification for a presumed high-impact determination.",
    ),
    topic_area: reportedString("Reported use-case topic area."),
    classification: reportedString("Reported AI technique or classification."),
    problem_solved: reportedString("Problem or need the use case addresses."),
    benefits: reportedString("Expected benefits reported by the agency."),
    system_outputs: reportedString("Outputs produced by the AI system."),
    operational_date: reportedString(
      "Reported operational date with any source midnight timestamp removed.",
    ),
    contracting_usage: reportedString("Reported contracting or in-house usage."),
    vendor_name: reportedString("Reported vendor or provider name."),
    have_ato: reportedString("Reported authorization-to-operate status."),
    system_name_ato: reportedString("Name of the authorized system, if reported."),
    data_description: reportedString("Description of data used by the system."),
    link_to_data: reportedString("Agency-reported link to relevant data."),
    has_pii: reportedString("Reported presence of personally identifiable information."),
    pia_url: reportedString("Agency-reported privacy impact assessment URL."),
    demographic_features: reportedList(
      "Reported demographic features used by the system.",
    ),
    has_custom_code: reportedString("Reported presence of custom-developed code."),
    code_url: reportedString("Agency-reported public code URL."),
    hi_testing_conducted: reportedString("Testing reported for a high-impact use case."),
    hi_assessment_completed: reportedString(
      "Impact-assessment status reported for a high-impact use case.",
    ),
    hi_potential_impacts: reportedString("Potential impacts reported by the agency."),
    hi_independent_review: reportedString("Independent-review status or approach."),
    hi_ongoing_monitoring: reportedString("Ongoing-monitoring status or approach."),
    hi_training_established: reportedString("Training established for affected staff."),
    hi_failsafe_presence: reportedString("Reported failsafe status or approach."),
    hi_appeal_process: reportedString("Reported appeal or remedy process."),
    hi_public_consultation: reportedList(
      "Public consultation activities reported by the agency.",
    ),
  })
  .openapi("IndividualReportedFields");

export const CotsReportedFieldsSchema = z
  .object({
    agency: reportedString("Agency name as reported in the COTS questionnaire."),
    ai_use_case: reportedString("Task performed with the commercial AI product."),
    agency_use: z.boolean().openapi({
      description:
        "True for every published record; negative and blank questionnaire rows are excluded.",
    }),
    product_or_service: reportedString("Commercial product or service used."),
    estimated_licenses_or_users: reportedString(
      "Reported range of licenses or users.",
    ),
  })
  .openapi("ConsolidatedCotsReportedFields");

export const AgencySchema = z
  .object({
    id: z
      .string()
      .min(1)
      .openapi({ description: "Opaque, stable agency identifier." }),
    name: z.string().min(1),
    abbreviation: NullableStringSchema,
    code: NullableStringSchema,
    category: z.enum(["cfo-act", "non-cfo-act"]),
  })
  .openapi("Agency");

const UseCaseBaseShape = {
  id: z
    .string()
    .min(1)
    .openapi({ description: "Opaque, stable use-case identifier." }),
  reporting_year: z.literal(REPORTING_YEAR),
  title: z.string().min(1),
  agency: AgencySchema,
  bureau_or_component: NullableStringSchema,
  topic: NullableStringSchema,
  classification: NullableStringSchema,
  development_stage: NullableStringSchema,
  product_or_service: NullableStringSchema,
} as const;

export const IndividualUseCaseSchema = z
  .object({
    ...UseCaseBaseShape,
    reporting_type: z.literal("individual"),
    source_dataset: z.literal(
      "2025_individually_reported_AI_use_cases.csv",
    ),
    high_impact: z.boolean(),
    reported_fields: IndividualReportedFieldsSchema,
  })
  .openapi("IndividualUseCase");

export const CotsUseCaseSchema = z
  .object({
    ...UseCaseBaseShape,
    reporting_type: z.literal("cots"),
    source_dataset: z.literal("2025_consolidated_COTS_AI_use_cases.csv"),
    high_impact: z.null().openapi({
      description:
        "Not applicable. High-impact use cases are not eligible for consolidated COTS reporting.",
    }),
    reported_fields: CotsReportedFieldsSchema,
  })
  .openapi("ConsolidatedCotsUseCase");

export const UseCaseSchema = z
  .discriminatedUnion("reporting_type", [
    IndividualUseCaseSchema,
    CotsUseCaseSchema,
  ])
  .openapi("UseCase");

export const UseCasePageSchema = z
  .object({
    data: z.array(UseCaseSchema),
    total: z.number().int().nonnegative(),
    limit: z.number().int().positive(),
    offset: z.number().int().nonnegative(),
    dataset_version: z.string().min(1),
  })
  .openapi("UseCasePage");

export const FacetValueSchema = z
  .object({
    value: z.string(),
    label: z.string(),
    count: z.number().int().nonnegative(),
  })
  .openapi("FacetValue");

export const FacetsResponseSchema = z
  .object({
    data: z.object({
      reporting_types: z.array(FacetValueSchema),
      agencies: z.array(FacetValueSchema),
      topics: z.array(FacetValueSchema),
      classifications: z.array(FacetValueSchema),
      development_stages: z.array(FacetValueSchema),
      high_impact: z.array(FacetValueSchema),
    }),
    dataset_version: z.string().min(1),
  })
  .openapi("FacetsResponse");

export const SemanticNodeSchema = z
  .object({
    node_id: z.string().min(1),
    node_type: z.literal("ai_use_case"),
    entity_id: z.string().min(1),
    content_hash: z.string().regex(/^sha256:[a-f0-9]{64}$/),
    semantic_text: z.string().min(1),
    title: z.string().min(1),
    reporting_type: z.enum(["individual", "cots"]),
    agency: AgencySchema,
    bureau_or_component: NullableStringSchema,
    topic: NullableStringSchema,
    classification: NullableStringSchema,
    development_stage: NullableStringSchema,
    high_impact: z.boolean().nullable(),
    product_or_service: NullableStringSchema,
    provenance: z.object({
      reporting_year: z.literal(REPORTING_YEAR),
      record_id: z.string().min(1),
      dataset_version: z.string().min(1),
      detail_path: z.string().startsWith("/api/v1/use-cases/"),
    }),
  })
  .openapi("SemanticNode");

export const SemanticNodePageSchema = z
  .object({
    data: z.array(SemanticNodeSchema),
    total: z.number().int().nonnegative(),
    limit: z.number().int().positive(),
    offset: z.number().int().nonnegative(),
    dataset_version: z.string().min(1),
    corpus_version: z.string().min(1),
    snapshot_id: z.string().min(1),
  })
  .openapi("SemanticNodePage");

export const SemanticManifestSchema = z
  .object({
    schema_version: z.literal(API_SCHEMA_VERSION),
    dataset_version: z.string().min(1),
    corpus_version: z.string().min(1),
    snapshot_id: z.string().min(1),
    reporting_year: z.literal(REPORTING_YEAR),
    record_count: z.number().int().nonnegative(),
    node_total: z.number().int().nonnegative(),
    supports_incremental_sync: z.literal(false),
    tombstones: z.literal(false),
    synchronization: z.object({
      strategy: z.literal("full-refresh-on-version-change"),
      incremental_changes: z.literal(false),
      tombstones: z.literal(false),
      manifest_path: z.literal("/api/v1/semantic/manifest"),
      nodes_path: z.literal("/api/v1/semantic/nodes"),
    }),
    pagination: z.object({
      default_limit: z.literal(DEFAULT_PAGE_LIMIT),
      maximum_limit: z.literal(MAX_PAGE_LIMIT),
      style: z.literal("limit-offset"),
    }),
  })
  .openapi("SemanticManifest");

export const HealthResponseSchema = z
  .object({
    status: z.literal("ok"),
    dataset_version: z.string().min(1),
    record_count: z.number().int().nonnegative(),
  })
  .openapi("HealthResponse");

export const ApiErrorSchema = z
  .object({
    error: z.object({
      code: z.enum([
        "invalid_request",
        "not_found",
        "method_not_allowed",
        "internal_error",
      ]),
      message: z.string().min(1),
      details: z.record(z.string(), z.array(z.string())).optional(),
    }),
  })
  .openapi("ApiError");

const booleanQuery = z
  .enum(["true", "false"])
  .transform((value) => value === "true")
  .optional();

export const ListQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(500).optional().openapi({
      description: "Case-insensitive search across published use-case content.",
    }),
    reporting_type: z.enum(["individual", "cots"]).optional(),
    agency: z.string().trim().min(1).max(300).optional().openapi({
      description: "An agency facet value (opaque ID) or exact agency name.",
    }),
    topic: z.string().trim().min(1).max(300).optional(),
    classification: z.string().trim().min(1).max(300).optional(),
    development_stage: z.string().trim().min(1).max(100).optional(),
    high_impact: booleanQuery.openapi({
      description:
        "Applies only to individually reported use cases; consolidated COTS records are not high-impact eligible.",
    }),
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(MAX_PAGE_LIMIT)
      .default(DEFAULT_PAGE_LIMIT)
      .openapi({
        type: "integer",
        default: DEFAULT_PAGE_LIMIT,
        description: `Page size from 1 through ${MAX_PAGE_LIMIT}.`,
      }),
    offset: z.coerce.number().int().min(0).default(0).openapi({
      type: "integer",
      default: 0,
      description: "Zero-based result offset.",
    }),
  })
  .strict();

export const DetailPathSchema = z.object({
  useCaseId: z.string().trim().min(1).max(1_000),
});

export type ApiUseCase = z.infer<typeof UseCaseSchema>;
export type ListQuery = z.infer<typeof ListQuerySchema>;
export type SemanticNode = z.infer<typeof SemanticNodeSchema>;
