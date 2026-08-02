import { createHash } from "node:crypto";

import type {
  ApiUseCase,
  ListQuery,
  SemanticNode,
} from "./api-contract";
import {
  API_SCHEMA_VERSION,
  CotsReportedFieldsSchema,
  DEFAULT_PAGE_LIMIT,
  IndividualReportedFieldsSchema,
  MAX_PAGE_LIMIT,
  REPORTING_YEAR,
} from "./api-contract";

export type ReportedFieldValue = string | boolean | string[] | null;

export interface DomainRecordLike {
  id: string;
  reportingType: "individual" | "cots";
  title: string;
  agency: {
    id: string;
    name: string;
    abbreviation?: string | null;
    code?: string | null;
    category: "cfo-act" | "non-cfo-act";
  };
  bureauOrComponent?: string | null;
  topic?: string | null;
  classification?: string | null;
  developmentStage?: string | null;
  highImpact: boolean;
  productOrService?: string | null;
  reportedFields: Record<string, ReportedFieldValue>;
  searchText: string;
  semanticText: string;
}

export interface DomainDatasetLike {
  records: DomainRecordLike[];
  recordsById: Map<string, DomainRecordLike>;
}

export interface Page<T> {
  data: T[];
  total: number;
  limit: number;
  offset: number;
  dataset_version: string;
}

export interface FacetValue {
  value: string;
  label: string;
  count: number;
}

export interface InventoryFacets {
  reporting_types: FacetValue[];
  agencies: FacetValue[];
  topics: FacetValue[];
  classifications: FacetValue[];
  development_stages: FacetValue[];
  high_impact: FacetValue[];
}

export interface InventoryRepository {
  readonly datasetVersion: string;
  readonly recordCount: number;
  list(query: ListQuery): Page<ApiUseCase>;
  get(id: string): ApiUseCase | undefined;
  facets(): InventoryFacets;
  semanticManifest(): {
    schema_version: typeof API_SCHEMA_VERSION;
    dataset_version: string;
    corpus_version: string;
    snapshot_id: string;
    reporting_year: typeof REPORTING_YEAR;
    record_count: number;
    node_total: number;
    supports_incremental_sync: false;
    tombstones: false;
    synchronization: {
      strategy: "full-refresh-on-version-change";
      incremental_changes: false;
      tombstones: false;
      manifest_path: "/api/v1/semantic/manifest";
      nodes_path: "/api/v1/semantic/nodes";
    };
    pagination: {
      default_limit: typeof DEFAULT_PAGE_LIMIT;
      maximum_limit: typeof MAX_PAGE_LIMIT;
      style: "limit-offset";
    };
  };
  semanticNodes(query: ListQuery): Page<SemanticNode> & {
    corpus_version: string;
    snapshot_id: string;
  };
}

function nullable(value: string | null | undefined): string | null {
  const normalized = value?.trim();
  return normalized ? normalized : null;
}

function sha256(value: string): string {
  return `sha256:${createHash("sha256").update(value).digest("hex")}`;
}

function toApiRecord(record: DomainRecordLike): ApiUseCase {
  const reportedAgencyCode =
    record.reportingType === "individual" ? record.reportedFields.agency : null;
  const base = {
    id: record.id,
    reporting_year: REPORTING_YEAR,
    title: record.title,
    agency: {
      id: record.agency.id,
      name: record.agency.name,
      abbreviation: nullable(record.agency.abbreviation),
      code: nullable(
        record.agency.code ??
          (typeof reportedAgencyCode === "string" ? reportedAgencyCode : null),
      ),
      category: record.agency.category,
    },
    bureau_or_component: nullable(record.bureauOrComponent),
    topic: nullable(record.topic),
    classification: nullable(record.classification),
    development_stage: nullable(record.developmentStage),
    product_or_service: nullable(record.productOrService),
  } as const;

  return record.reportingType === "individual"
    ? {
        ...base,
        reporting_type: "individual",
        source_dataset: "2025_individually_reported_AI_use_cases.csv",
        high_impact: record.highImpact,
        reported_fields: IndividualReportedFieldsSchema.parse(
          record.reportedFields,
        ),
      }
    : {
        ...base,
        reporting_type: "cots",
        source_dataset: "2025_consolidated_COTS_AI_use_cases.csv",
        high_impact: null,
        reported_fields: CotsReportedFieldsSchema.parse(record.reportedFields),
      };
}

function normalize(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("en-US")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function equal(left: string | null | undefined, right: string): boolean {
  return normalize(left ?? "") === normalize(right);
}

function matches(record: DomainRecordLike, query: ListQuery): boolean {
  if (query.reporting_type && record.reportingType !== query.reporting_type) {
    return false;
  }
  if (
    query.agency &&
    record.agency.id !== query.agency &&
    !equal(record.agency.name, query.agency)
  ) {
    return false;
  }
  if (query.topic && !equal(record.topic, query.topic)) return false;
  if (
    query.classification &&
    !equal(record.classification, query.classification)
  ) {
    return false;
  }
  if (
    query.development_stage &&
    !equal(record.developmentStage, query.development_stage)
  ) {
    return false;
  }
  if (query.high_impact !== undefined) {
    if (record.reportingType !== "individual") return false;
    if (record.highImpact !== query.high_impact) return false;
  }
  if (query.q) {
    const terms = normalize(query.q).split(" ").filter(Boolean);
    const haystack = normalize(record.searchText);
    if (!terms.every((term) => haystack.includes(term))) return false;
  }
  return true;
}

function compareRecords(
  left: DomainRecordLike,
  right: DomainRecordLike,
): number {
  return (
    left.agency.name.localeCompare(right.agency.name) ||
    left.title.localeCompare(right.title) ||
    left.id.localeCompare(right.id)
  );
}

function facet(
  records: DomainRecordLike[],
  resolve: (record: DomainRecordLike) =>
    | { value: string; label: string }
    | undefined,
): FacetValue[] {
  const values = new Map<string, FacetValue>();
  for (const record of records) {
    const item = resolve(record);
    if (!item) continue;
    const current = values.get(item.value);
    if (current) current.count += 1;
    else values.set(item.value, { ...item, count: 1 });
  }
  return [...values.values()].sort(
    (left, right) =>
      left.label.localeCompare(right.label) ||
      left.value.localeCompare(right.value),
  );
}

function semanticNode(
  record: DomainRecordLike,
  datasetVersion: string,
): SemanticNode {
  const reportedAgencyCode =
    record.reportingType === "individual" ? record.reportedFields.agency : null;
  const nodeWithoutHash = {
    node_id: record.id,
    node_type: "ai_use_case" as const,
    entity_id: record.id,
    semantic_text: record.semanticText,
    title: record.title,
    reporting_type: record.reportingType,
    agency: {
      id: record.agency.id,
      name: record.agency.name,
      abbreviation: nullable(record.agency.abbreviation),
      code: nullable(
        record.agency.code ??
          (typeof reportedAgencyCode === "string" ? reportedAgencyCode : null),
      ),
      category: record.agency.category,
    },
    bureau_or_component: nullable(record.bureauOrComponent),
    topic: nullable(record.topic),
    classification: nullable(record.classification),
    development_stage: nullable(record.developmentStage),
    high_impact:
      record.reportingType === "individual" ? record.highImpact : null,
    product_or_service: nullable(record.productOrService),
    provenance: {
      reporting_year: REPORTING_YEAR,
      record_id: record.id,
      dataset_version: datasetVersion,
      detail_path: `/api/v1/use-cases/${encodeURIComponent(record.id)}`,
    },
  } as const;

  return {
    ...nodeWithoutHash,
    // This hash identifies the text a downstream system embeds. Keep corpus
    // versioning in provenance and the manifest so an unchanged node can reuse
    // its embedding across full-refresh snapshots.
    content_hash: sha256(record.semanticText),
  };
}

export function createInventoryRepository(
  dataset: DomainDatasetLike,
  datasetVersion: string,
): InventoryRepository {
  const orderedRecords = [...dataset.records].sort(compareRecords);
  const apiRecords = new Map(
    orderedRecords.map((record) => [record.id, toApiRecord(record)]),
  );
  const nodes = new Map(
    orderedRecords.map((record) => [
      record.id,
      semanticNode(record, datasetVersion),
    ]),
  );

  return {
    datasetVersion,
    recordCount: orderedRecords.length,
    list(query) {
      const filtered = orderedRecords.filter((record) => matches(record, query));
      return {
        data: filtered
          .slice(query.offset, query.offset + query.limit)
          .map((record) => structuredClone(apiRecords.get(record.id)!)),
        total: filtered.length,
        limit: query.limit,
        offset: query.offset,
        dataset_version: datasetVersion,
      };
    },
    get(id) {
      const record = apiRecords.get(id);
      return record ? structuredClone(record) : undefined;
    },
    facets() {
      return {
        reporting_types: facet(orderedRecords, (record) => ({
          value: record.reportingType,
          label:
            record.reportingType === "individual"
              ? "Individual use case"
              : "Consolidated COTS use",
        })),
        agencies: facet(orderedRecords, (record) => ({
          value: record.agency.id,
          label: record.agency.name,
        })),
        topics: facet(orderedRecords, (record) => {
          const value = nullable(record.topic);
          return value ? { value, label: value } : undefined;
        }),
        classifications: facet(orderedRecords, (record) => {
          const value = nullable(record.classification);
          return value ? { value, label: value } : undefined;
        }),
        development_stages: facet(orderedRecords, (record) => {
          const value = nullable(record.developmentStage);
          return value ? { value, label: value } : undefined;
        }),
        high_impact: [
          {
            value: "true",
            label: "High-impact",
            count: orderedRecords.filter(
              (record) =>
                record.reportingType === "individual" && record.highImpact,
            ).length,
          },
          {
            value: "false",
            label: "Not high-impact",
            count: orderedRecords.filter(
              (record) =>
                record.reportingType === "individual" && !record.highImpact,
            ).length,
          },
        ],
      };
    },
    semanticManifest() {
      return {
        schema_version: API_SCHEMA_VERSION,
        dataset_version: datasetVersion,
        corpus_version: datasetVersion,
        snapshot_id: datasetVersion,
        reporting_year: REPORTING_YEAR,
        record_count: orderedRecords.length,
        node_total: orderedRecords.length,
        supports_incremental_sync: false,
        tombstones: false,
        synchronization: {
          strategy: "full-refresh-on-version-change",
          incremental_changes: false,
          tombstones: false,
          manifest_path: "/api/v1/semantic/manifest",
          nodes_path: "/api/v1/semantic/nodes",
        },
        pagination: {
          default_limit: DEFAULT_PAGE_LIMIT,
          maximum_limit: MAX_PAGE_LIMIT,
          style: "limit-offset",
        },
      };
    },
    semanticNodes(query) {
      const filtered = orderedRecords.filter((record) => matches(record, query));
      return {
        data: filtered
          .slice(query.offset, query.offset + query.limit)
          .map((record) => structuredClone(nodes.get(record.id)!)),
        total: filtered.length,
        limit: query.limit,
        offset: query.offset,
        dataset_version: datasetVersion,
        corpus_version: datasetVersion,
        snapshot_id: datasetVersion,
      };
    },
  };
}
