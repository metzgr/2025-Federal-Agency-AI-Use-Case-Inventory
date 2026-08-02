import Papa from "papaparse"

import cotsCsv from "../../Data/2025_consolidated_COTS_AI_use_cases.csv?raw"
import individualCsv from "../../Data/2025_individually_reported_AI_use_cases.csv?raw"

const UNSPECIFIED = "Unspecified"

type IndividualRow = {
  agency?: string
  agency_name?: string
  id?: string
  use_case_name?: string
  agency_bureau?: string
  development_stage?: string
  is_high_impact?: string
  topic_area?: string
  classification?: string
  problem_solved?: string
  benefits?: string
  system_outputs?: string
  operational_date?: string
  contracting_usage?: string
  vendor_name?: string
  have_ato?: string
  system_name_ato?: string
  data_description?: string
  has_pii?: string
  code_url?: string
}

type CotsRow = {
  Agency?: string
  "AI Use Case"?: string
  "Agency Use (Y/N)?"?: string
  "Name of Commercial Product or Service Used"?: string
  "Estimated # of Licenses/Users"?: string
}

export type UseCase = {
  rowId: number
  agency: string
  agencyName: string
  bureau: string
  id: string
  name: string
  stage: string
  highImpact: string
  topic: string
  classification: string
  problem: string
  benefits: string
  outputs: string
  operationalDate: string
  contractingUsage: string
  vendorName: string
  haveAto: string
  systemNameAto: string
  dataDescription: string
  hasPii: string
  codeUrl: string
  searchText: string
}

export type CotsUseCase = {
  rowId: number
  agencyName: string
  originalAgencyName: string
  task: string
  agencyUse: "Y" | "N" | "Unspecified"
  product: string
  licenses: string
  searchText: string
}

export type PieDatum = {
  key: string
  label: string
  value: number
  fill: string
}

export type AgencySummary = {
  key: string
  agency: string
  agencyName: string
  useCaseCount: number
  highImpactCount: number
  deployedPilotCount: number
  stageCounts: Record<string, number>
  topicCounts: Record<string, number>
  classificationCounts: Record<string, number>
  cotsInUseCount: number
  cotsTotalCount: number
  cotsProducts: string[]
  bureauCount: number
  chartTitle: string
  chartData: PieDatum[]
  searchText: string
}

export const ALL_VALUE = "__all__"

export const chartPalette = [
  "hsl(174 59% 39%)",
  "hsl(28 90% 55%)",
  "hsl(262 52% 55%)",
  "hsl(348 76% 59%)",
  "hsl(205 76% 48%)",
  "hsl(84 48% 42%)",
]

const STAGE_ORDER = ["Deployed", "Pilot", "Pre-deployment", "Retired", UNSPECIFIED]
const COTS_ORDER = ["Y", "N", UNSPECIFIED]
const AGENCY_NAME_ALIASES: Record<string, string> = {
  "Department of Treasury": "Department of the Treasury",
  "Federal Reserve Board of Governors": "Federal Reserve Board",
  "National Endowment of the Arts": "National Endowment for the Arts",
  "United States Election Assistance Commission": "Election Assistance Commission",
  "United States Office of Special Counsel": "Office of Special Counsel",
}

function clean(value: unknown, fallback = UNSPECIFIED) {
  if (typeof value !== "string") {
    return fallback
  }

  const trimmed = value.trim()
  return trimmed || fallback
}

function cleanOptional(value: unknown) {
  if (typeof value !== "string") {
    return ""
  }

  return value.trim()
}

function normalizeKey(value: string) {
  return value
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
}

function chartKey(label: string) {
  return normalizeKey(label).replace(/\s+/g, "_") || "unspecified"
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter((part) => /^[A-Z]/.test(part))
    .slice(0, 4)
    .map((part) => part[0])
    .join("")
}

function canonicalAgencyName(name: string) {
  return AGENCY_NAME_ALIASES[name] ?? name
}

function parseCsv<T>(csv: string) {
  const result = Papa.parse<T>(csv, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (header) => header.replace(/^\uFEFF/, "").trim(),
  })

  if (result.errors.length > 0) {
    console.warn("CSV parse warnings", result.errors)
  }

  return result.data
}

function bump(counts: Record<string, number>, key: string, amount = 1) {
  counts[key] = (counts[key] ?? 0) + amount
}

function sortedOptions(values: string[]) {
  return [...new Set(values)].sort((a, b) => {
    if (a === UNSPECIFIED) return 1
    if (b === UNSPECIFIED) return -1
    return a.localeCompare(b)
  })
}

function orderedEntries(counts: Record<string, number>, preferredOrder?: string[]) {
  const entries = Object.entries(counts).filter(([, value]) => value > 0)

  if (!preferredOrder) {
    return entries.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  }

  const order = new Map(preferredOrder.map((value, index) => [value, index]))
  return entries.sort((a, b) => {
    const first = order.get(a[0]) ?? Number.MAX_SAFE_INTEGER
    const second = order.get(b[0]) ?? Number.MAX_SAFE_INTEGER

    return first - second || b[1] - a[1] || a[0].localeCompare(b[0])
  })
}

export function createPieData(
  counts: Record<string, number>,
  preferredOrder?: string[],
  maxSlices = 5,
) {
  const entries = orderedEntries(counts, preferredOrder)
  const visible = entries.slice(0, maxSlices)
  const remainder = entries.slice(maxSlices).reduce((total, [, value]) => total + value, 0)

  if (remainder > 0) {
    visible.push(["Other", remainder])
  }

  return visible.map(([label, value], index) => {
    const displayLabel = label === "Y" ? "In use" : label === "N" ? "Not in use" : label
    const key = chartKey(displayLabel)

    return {
      key,
      label: displayLabel,
      value,
      fill: `var(--color-${key})`,
      color: chartPalette[index % chartPalette.length],
    }
  })
}

export function makeChartConfig(data: Array<PieDatum & { color?: string }>) {
  return data.reduce<Record<string, { label: string; color: string }>>((config, item, index) => {
    config[item.key] = {
      label: item.label,
      color: item.color ?? chartPalette[index % chartPalette.length],
    }
    return config
  }, {})
}

export const useCases: UseCase[] = parseCsv<IndividualRow>(individualCsv).map((row, index) => {
  const agency = clean(row.agency, "")
  const agencyName = clean(row.agency_name, agency || UNSPECIFIED)
  const bureau = clean(row.agency_bureau)
  const id = clean(row.id, `${agency || "ROW"}-${index + 1}`)
  const name = clean(row.use_case_name, "Untitled use case")
  const stage = clean(row.development_stage)
  const highImpact = clean(row.is_high_impact)
  const topic = clean(row.topic_area)
  const classification = clean(row.classification)
  const problem = clean(row.problem_solved, "")
  const benefits = clean(row.benefits, "")
  const outputs = clean(row.system_outputs, "")
  const operationalDate = clean(row.operational_date, "")
  const contractingUsage = clean(row.contracting_usage)
  const vendorName = cleanOptional(row.vendor_name)
  const haveAto = clean(row.have_ato)
  const systemNameAto = cleanOptional(row.system_name_ato)
  const dataDescription = clean(row.data_description, "")
  const hasPii = clean(row.has_pii)
  const codeUrl = cleanOptional(row.code_url)
  const searchText = [
    agency,
    agencyName,
    bureau,
    id,
    name,
    stage,
    highImpact,
    topic,
    classification,
    problem,
    benefits,
    outputs,
    contractingUsage,
    vendorName,
    haveAto,
    systemNameAto,
    dataDescription,
    hasPii,
  ]
    .join(" ")
    .toLowerCase()

  return {
    rowId: index,
    agency,
    agencyName,
    bureau,
    id,
    name,
    stage,
    highImpact,
    topic,
    classification,
    problem,
    benefits,
    outputs,
    operationalDate,
    contractingUsage,
    vendorName,
    haveAto,
    systemNameAto,
    dataDescription,
    hasPii,
    codeUrl,
    searchText,
  }
})

export const cotsUseCases: CotsUseCase[] = parseCsv<CotsRow>(cotsCsv).map((row, index) => {
  const originalAgencyName = clean(row.Agency)
  const agencyName = canonicalAgencyName(originalAgencyName)
  const task = clean(row["AI Use Case"], "COTS AI use case")
  const rawAgencyUse = clean(row["Agency Use (Y/N)?"])
  const agencyUse = rawAgencyUse === "Y" || rawAgencyUse === "N" ? rawAgencyUse : UNSPECIFIED
  const product = cleanOptional(row["Name of Commercial Product or Service Used"])
  const licenses = cleanOptional(row["Estimated # of Licenses/Users"])
  const searchText = [agencyName, originalAgencyName, task, agencyUse, product, licenses]
    .join(" ")
    .toLowerCase()

  return {
    rowId: index,
    agencyName,
    originalAgencyName,
    task,
    agencyUse,
    product,
    licenses,
    searchText,
  }
})

export const options = {
  agencies: sortedOptions([
    ...useCases.map((item) => item.agencyName),
    ...cotsUseCases.map((item) => item.agencyName),
  ]),
  topics: sortedOptions(useCases.map((item) => item.topic)),
  stages: sortedOptions(useCases.map((item) => item.stage)),
  classifications: sortedOptions(useCases.map((item) => item.classification)),
  highImpact: sortedOptions(useCases.map((item) => item.highImpact)),
}

export function buildAgencySummaries() {
  const summaries = new Map<
    string,
    Omit<AgencySummary, "chartTitle" | "chartData"> & {
      bureauNames: Set<string>
      searchParts: string[]
      cotsUseCounts: Record<string, number>
    }
  >()

  function ensureSummary(agencyName: string, agency = "") {
    const key = normalizeKey(agencyName)
    const existing = summaries.get(key)

    if (existing) {
      if (!existing.agency && agency) {
        existing.agency = agency
      }
      return existing
    }

    const summary = {
      key,
      agency,
      agencyName,
      useCaseCount: 0,
      highImpactCount: 0,
      deployedPilotCount: 0,
      stageCounts: {},
      topicCounts: {},
      classificationCounts: {},
      cotsInUseCount: 0,
      cotsTotalCount: 0,
      cotsProducts: [] as string[],
      bureauCount: 0,
      bureauNames: new Set<string>(),
      cotsUseCounts: {},
      searchParts: [agencyName, agency],
      searchText: "",
    }

    summaries.set(key, summary)
    return summary
  }

  for (const useCase of useCases) {
    const summary = ensureSummary(useCase.agencyName, useCase.agency)
    summary.useCaseCount += 1
    summary.highImpactCount += useCase.highImpact === "High-impact" ? 1 : 0
    summary.deployedPilotCount += useCase.stage === "Deployed" || useCase.stage === "Pilot" ? 1 : 0
    bump(summary.stageCounts, useCase.stage)
    bump(summary.topicCounts, useCase.topic)
    bump(summary.classificationCounts, useCase.classification)

    if (useCase.bureau && useCase.bureau !== UNSPECIFIED) {
      summary.bureauNames.add(useCase.bureau)
    }

    summary.searchParts.push(
      useCase.name,
      useCase.bureau,
      useCase.topic,
      useCase.classification,
      useCase.stage,
      useCase.highImpact,
    )
  }

  for (const cotsUseCase of cotsUseCases) {
    const summary = ensureSummary(cotsUseCase.agencyName, initials(cotsUseCase.agencyName))
    summary.cotsTotalCount += 1
    bump(summary.cotsUseCounts, cotsUseCase.agencyUse)

    if (cotsUseCase.agencyUse === "Y") {
      summary.cotsInUseCount += 1
    }

    if (cotsUseCase.product && !summary.cotsProducts.includes(cotsUseCase.product)) {
      summary.cotsProducts.push(cotsUseCase.product)
    }

    summary.searchParts.push(
      cotsUseCase.task,
      cotsUseCase.product,
      cotsUseCase.licenses,
      cotsUseCase.agencyUse,
      cotsUseCase.originalAgencyName,
    )
  }

  return [...summaries.values()]
    .map((summary) => {
      const chartData =
        summary.useCaseCount > 0
          ? createPieData(summary.stageCounts, STAGE_ORDER)
          : createPieData(summary.cotsUseCounts, COTS_ORDER)

      return {
        ...summary,
        bureauCount: summary.bureauNames.size,
        cotsProducts: summary.cotsProducts.slice(0, 4),
        chartTitle: summary.useCaseCount > 0 ? "Development stage mix" : "COTS use reported",
        chartData,
        searchText: summary.searchParts.join(" ").toLowerCase(),
      }
    })
    .sort((a, b) => b.useCaseCount - a.useCaseCount || a.agencyName.localeCompare(b.agencyName))
}

export const agencySummaries = buildAgencySummaries()

export function countBy<T>(items: T[], getter: (item: T) => string) {
  return items.reduce<Record<string, number>>((counts, item) => {
    bump(counts, getter(item))
    return counts
  }, {})
}

export function topLabels(counts: Record<string, number>, limit = 3) {
  return orderedEntries(counts)
    .filter(([label]) => label !== UNSPECIFIED)
    .slice(0, limit)
    .map(([label, count]) => `${label} (${count.toLocaleString()})`)
}
