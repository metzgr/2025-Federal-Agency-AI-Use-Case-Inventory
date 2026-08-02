import { useEffect, useMemo, useState } from "react"
import {
  Building2,
  ChartPie,
  Database,
  ExternalLink,
  FilterX,
  Search,
  ShieldAlert,
  Sparkles,
  Tags,
} from "lucide-react"
import { Pie, PieChart } from "recharts"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  ALL_VALUE,
  agencySummaries,
  countBy,
  makeChartConfig,
  options,
  topLabels,
  type AgencySummary,
  type UseCase,
  useCases,
} from "@/lib/data"
import { cn } from "@/lib/utils"

type View = "use-cases" | "agencies"
type SortMode = "agency" | "high-impact" | "stage" | "name"

const PAGE_SIZE = 60

const stageRank: Record<string, number> = {
  Deployed: 0,
  Pilot: 1,
  "Pre-deployment": 2,
  Retired: 3,
  Unspecified: 4,
}

function matchesValue(value: string, selected: string) {
  return selected === ALL_VALUE || value === selected
}

function formatNumber(value: number) {
  return value.toLocaleString()
}

function sortUseCases(items: UseCase[], sort: SortMode) {
  const sorted = [...items]

  if (sort === "high-impact") {
    return sorted.sort((a, b) => {
      const highImpactDelta =
        Number(b.highImpact === "High-impact") - Number(a.highImpact === "High-impact")
      return (
        highImpactDelta ||
        a.agencyName.localeCompare(b.agencyName) ||
        a.name.localeCompare(b.name)
      )
    })
  }

  if (sort === "stage") {
    return sorted.sort((a, b) => {
      return (
        (stageRank[a.stage] ?? 99) - (stageRank[b.stage] ?? 99) ||
        a.agencyName.localeCompare(b.agencyName) ||
        a.name.localeCompare(b.name)
      )
    })
  }

  if (sort === "name") {
    return sorted.sort((a, b) => a.name.localeCompare(b.name))
  }

  return sorted.sort((a, b) => {
    return a.agencyName.localeCompare(b.agencyName) || a.name.localeCompare(b.name)
  })
}

function FilterSelect({
  id,
  label,
  value,
  options,
  onChange,
  includeAll = true,
}: {
  id: string
  label: string
  value: string
  options: Array<{ label: string; value: string }>
  onChange: (value: string) => void
  includeAll?: boolean
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-muted-foreground">
      {label}
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 min-w-0 rounded-md border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {includeAll ? <option value={ALL_VALUE}>All</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}

function StatCard({
  icon: Icon,
  label,
  value,
  detail,
}: {
  icon: typeof Database
  label: string
  value: string
  detail: string
}) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-3 pb-3">
        <div className="flex flex-col gap-1">
          <CardDescription>{label}</CardDescription>
          <CardTitle className="text-2xl">{value}</CardTitle>
        </div>
        <div className="rounded-md bg-muted p-2 text-muted-foreground">
          <Icon className="size-5" aria-hidden="true" />
        </div>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">{detail}</CardContent>
    </Card>
  )
}

function UseCaseCard({ useCase }: { useCase: UseCase }) {
  const highImpact = useCase.highImpact === "High-impact"

  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-2">
            <CardTitle className="line-clamp-2 text-base leading-5">
              {useCase.name}
            </CardTitle>
            <CardDescription className="line-clamp-2">
              {useCase.agencyName} {useCase.bureau !== "Unspecified" ? `- ${useCase.bureau}` : ""}
            </CardDescription>
          </div>
          <Badge variant={highImpact ? "destructive" : "secondary"} className="shrink-0">
            {highImpact ? "High impact" : useCase.stage}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          <Badge variant="accent" className="truncate">
            {useCase.topic}
          </Badge>
          <Badge variant="outline" className="truncate">
            {useCase.classification}
          </Badge>
          {highImpact ? (
            <Badge variant="outline" className="truncate">
              {useCase.stage}
            </Badge>
          ) : null}
        </div>

        <div className="flex flex-col gap-3 text-sm leading-6">
          <div>
            <div className="text-xs font-semibold uppercase tracking-normal text-muted-foreground">
              Problem
            </div>
            <p className="line-clamp-3">{useCase.problem || "No public problem statement."}</p>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-normal text-muted-foreground">
              Benefits
            </div>
            <p className="line-clamp-2">{useCase.benefits || "No public benefits statement."}</p>
          </div>
        </div>
      </CardContent>
      <CardFooter className="mt-auto flex-col items-start gap-3 text-xs text-muted-foreground">
        <div className="flex w-full flex-wrap gap-2">
          <span>ID: {useCase.id}</span>
          {useCase.operationalDate ? <span>Operational: {useCase.operationalDate}</span> : null}
        </div>
        <div className="flex w-full flex-wrap gap-2">
          <span>PII: {useCase.hasPii}</span>
          <span>ATO: {useCase.haveAto}</span>
          <span>{useCase.contractingUsage}</span>
        </div>
        {useCase.codeUrl ? (
          <a
            className="inline-flex items-center gap-1 text-primary hover:underline"
            href={useCase.codeUrl}
            target="_blank"
            rel="noreferrer"
          >
            Code reference <ExternalLink className="size-3" aria-hidden="true" />
          </a>
        ) : null}
      </CardFooter>
    </Card>
  )
}

function AgencyCard({
  agency,
  onViewCases,
  onTopicSelect,
}: {
  agency: AgencySummary
  onViewCases: (agencyName: string) => void
  onTopicSelect: (topic: string) => void
}) {
  const chartConfig = makeChartConfig(agency.chartData)
  const topTopics = topLabels(agency.topicCounts)
  const topClassifications = topLabels(agency.classificationCounts, 2)
  const hasIndividualCases = agency.useCaseCount > 0

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="items-center pb-0 text-center">
        <div className="flex w-full items-start justify-between gap-3">
          <Badge variant="outline" className="shrink-0">
            {agency.agency}
          </Badge>
          <Badge variant={agency.highImpactCount > 0 ? "destructive" : "secondary"}>
            {formatNumber(agency.highImpactCount)} high impact
          </Badge>
        </div>
        <CardTitle className="line-clamp-2 pt-2 text-base leading-5">
          {agency.agencyName}
        </CardTitle>
        <CardDescription>
          {hasIndividualCases
            ? `${formatNumber(agency.useCaseCount)} individual use cases`
            : `${formatNumber(agency.cotsTotalCount)} COTS entries`}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4 pb-0">
        <ChartContainer
          config={chartConfig}
          className="mx-auto h-[190px] min-h-[190px] max-h-[210px] w-full"
        >
          <PieChart width={240} height={190}>
            <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
            <Pie
              data={agency.chartData}
              dataKey="value"
              nameKey="label"
              innerRadius={44}
              outerRadius={78}
              paddingAngle={2}
            />
          </PieChart>
        </ChartContainer>

        <div className="grid grid-cols-3 gap-2 text-center text-sm">
          <div className="rounded-md bg-muted p-2">
            <div className="font-semibold">{formatNumber(agency.deployedPilotCount)}</div>
            <div className="text-xs text-muted-foreground">Pilot/live</div>
          </div>
          <div className="rounded-md bg-muted p-2">
            <div className="font-semibold">{formatNumber(agency.bureauCount)}</div>
            <div className="text-xs text-muted-foreground">Bureaus</div>
          </div>
          <div className="rounded-md bg-muted p-2">
            <div className="font-semibold">{formatNumber(agency.cotsInUseCount)}</div>
            <div className="text-xs text-muted-foreground">COTS yes</div>
          </div>
        </div>
      </CardContent>
      <CardFooter className="flex-col items-start gap-3 text-sm">
        <div className="flex items-center gap-2 font-medium leading-none">
          <ChartPie className="size-4" aria-hidden="true" />
          {agency.chartTitle}
        </div>
        <div className="flex flex-wrap gap-2">
          {topTopics.length > 0
            ? topTopics.map((topic) => {
                const label = topic.replace(/\s\(\d+(,\d+)?\)$/, "")
                return (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => onTopicSelect(label)}
                    className="rounded-md border px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                  >
                    {topic}
                  </button>
                )
              })
            : topClassifications.map((classification) => (
                <Badge key={classification} variant="outline">
                  {classification}
                </Badge>
              ))}
        </div>
        {agency.cotsProducts.length > 0 ? (
          <div className="line-clamp-2 text-xs text-muted-foreground">
            COTS products: {agency.cotsProducts.join(", ")}
          </div>
        ) : null}
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={() => onViewCases(agency.agencyName)}
          disabled={!hasIndividualCases}
        >
          <Building2 data-icon="inline-start" />
          View cases
        </Button>
      </CardFooter>
    </Card>
  )
}

function EmptyState({ title, detail }: { title: string; detail: string }) {
  return (
    <Card className="border-dashed">
      <CardHeader className="items-center text-center">
        <div className="rounded-md bg-muted p-3 text-muted-foreground">
          <Search className="size-6" aria-hidden="true" />
        </div>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{detail}</CardDescription>
      </CardHeader>
    </Card>
  )
}

export default function App() {
  const [view, setView] = useState<View>("use-cases")
  const [query, setQuery] = useState("")
  const [selectedAgency, setSelectedAgency] = useState(ALL_VALUE)
  const [selectedTopic, setSelectedTopic] = useState(ALL_VALUE)
  const [selectedStage, setSelectedStage] = useState(ALL_VALUE)
  const [selectedImpact, setSelectedImpact] = useState(ALL_VALUE)
  const [selectedClassification, setSelectedClassification] = useState(ALL_VALUE)
  const [sort, setSort] = useState<SortMode>("agency")
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)

  const normalizedQuery = query.trim().toLowerCase()

  const filteredUseCases = useMemo(() => {
    const filtered = useCases.filter((useCase) => {
      return (
        (!normalizedQuery || useCase.searchText.includes(normalizedQuery)) &&
        matchesValue(useCase.agencyName, selectedAgency) &&
        matchesValue(useCase.topic, selectedTopic) &&
        matchesValue(useCase.stage, selectedStage) &&
        matchesValue(useCase.highImpact, selectedImpact) &&
        matchesValue(useCase.classification, selectedClassification)
      )
    })

    return sortUseCases(filtered, sort)
  }, [
    normalizedQuery,
    selectedAgency,
    selectedClassification,
    selectedImpact,
    selectedStage,
    selectedTopic,
    sort,
  ])

  const filteredAgencies = useMemo(() => {
    return agencySummaries.filter((agency) => {
      return (
        (!normalizedQuery || agency.searchText.includes(normalizedQuery)) &&
        matchesValue(agency.agencyName, selectedAgency) &&
        (selectedTopic === ALL_VALUE || agency.topicCounts[selectedTopic] > 0) &&
        (selectedStage === ALL_VALUE || agency.stageCounts[selectedStage] > 0) &&
        (selectedImpact === ALL_VALUE ||
          (selectedImpact === "High-impact"
            ? agency.highImpactCount > 0
            : agency.searchText.includes(selectedImpact.toLowerCase()))) &&
        (selectedClassification === ALL_VALUE ||
          agency.classificationCounts[selectedClassification] > 0)
      )
    })
  }, [
    normalizedQuery,
    selectedAgency,
    selectedClassification,
    selectedImpact,
    selectedStage,
    selectedTopic,
  ])

  const visibleUseCases = filteredUseCases.slice(0, visibleCount)
  const hasMoreUseCases = visibleCount < filteredUseCases.length

  const metrics = useMemo(() => {
    const stageCounts = countBy(filteredUseCases, (item) => item.stage)
    return {
      total: filteredUseCases.length,
      agencies: new Set(filteredUseCases.map((item) => item.agencyName)).size,
      highImpact: filteredUseCases.filter((item) => item.highImpact === "High-impact").length,
      deployedPilot: filteredUseCases.filter(
        (item) => item.stage === "Deployed" || item.stage === "Pilot",
      ).length,
      topStage:
        Object.entries(stageCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "Unspecified",
    }
  }, [filteredUseCases])

  const activeFilterCount = [
    selectedAgency,
    selectedTopic,
    selectedStage,
    selectedImpact,
    selectedClassification,
  ].filter((value) => value !== ALL_VALUE).length

  useEffect(() => {
    setVisibleCount(PAGE_SIZE)
  }, [
    normalizedQuery,
    selectedAgency,
    selectedClassification,
    selectedImpact,
    selectedStage,
    selectedTopic,
    sort,
  ])

  function clearFilters() {
    setQuery("")
    setSelectedAgency(ALL_VALUE)
    setSelectedTopic(ALL_VALUE)
    setSelectedStage(ALL_VALUE)
    setSelectedImpact(ALL_VALUE)
    setSelectedClassification(ALL_VALUE)
    setSort("agency")
  }

  function handleViewAgencyCases(agencyName: string) {
    setSelectedAgency(agencyName)
    setView("use-cases")
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  function handleTopicSelect(topic: string) {
    setSelectedTopic(topic)
    setView("use-cases")
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  return (
    <main className="min-h-screen">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex flex-col gap-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex max-w-3xl flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">2025 inventory</Badge>
                <Badge variant="secondary">Agency reported</Badge>
              </div>
              <h1 className="text-3xl font-semibold tracking-normal sm:text-4xl">
                Federal AI Use Case Catalog
              </h1>
              <p className="max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                {formatNumber(useCases.length)} individual AI use cases and{" "}
                {formatNumber(agencySummaries.length)} agency summaries from the repository data.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={clearFilters}
                disabled={!query && activeFilterCount === 0 && sort === "agency"}
              >
                <FilterX data-icon="inline-start" />
                Clear
              </Button>
            </div>
          </div>

          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Catalog summary">
            <StatCard
              icon={Database}
              label="Matching use cases"
              value={formatNumber(metrics.total)}
              detail={`${formatNumber(metrics.agencies)} agencies in the current result set`}
            />
            <StatCard
              icon={Building2}
              label="Agency cards"
              value={formatNumber(filteredAgencies.length)}
              detail={`${formatNumber(agencySummaries.length)} total agencies represented`}
            />
            <StatCard
              icon={ShieldAlert}
              label="High impact"
              value={formatNumber(metrics.highImpact)}
              detail="Use cases marked high-impact in the inventory"
            />
            <StatCard
              icon={Sparkles}
              label="Pilot or deployed"
              value={formatNumber(metrics.deployedPilot)}
              detail={`Most common stage: ${metrics.topStage}`}
            />
          </section>
        </header>

        <section className="rounded-lg border bg-card p-4 shadow-sm" aria-label="Catalog filters">
          <div className="flex flex-col gap-4">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="pl-9"
                placeholder="Search agencies, topics, names, benefits, outputs, vendors..."
                aria-label="Search catalog"
              />
            </div>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-6">
              <FilterSelect
                id="agency"
                label="Agency"
                value={selectedAgency}
                onChange={setSelectedAgency}
                options={options.agencies.map((agency) => ({ label: agency, value: agency }))}
              />
              <FilterSelect
                id="topic"
                label="Topic"
                value={selectedTopic}
                onChange={setSelectedTopic}
                options={options.topics.map((topic) => ({ label: topic, value: topic }))}
              />
              <FilterSelect
                id="stage"
                label="Stage"
                value={selectedStage}
                onChange={setSelectedStage}
                options={options.stages.map((stage) => ({ label: stage, value: stage }))}
              />
              <FilterSelect
                id="impact"
                label="Impact"
                value={selectedImpact}
                onChange={setSelectedImpact}
                options={options.highImpact.map((impact) => ({ label: impact, value: impact }))}
              />
              <FilterSelect
                id="classification"
                label="Classification"
                value={selectedClassification}
                onChange={setSelectedClassification}
                options={options.classifications.map((classification) => ({
                  label: classification,
                  value: classification,
                }))}
              />
              <FilterSelect
                id="sort"
                label="Sort"
                value={sort}
                onChange={(value) => setSort(value as SortMode)}
                includeAll={false}
                options={[
                  { label: "Agency A-Z", value: "agency" },
                  { label: "High-impact first", value: "high-impact" },
                  { label: "Stage", value: "stage" },
                  { label: "Name A-Z", value: "name" },
                ]}
              />
            </div>
          </div>
        </section>

        <Tabs value={view} onValueChange={(value) => setView(value as View)}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <TabsList>
              <TabsTrigger value="use-cases">Use cases</TabsTrigger>
              <TabsTrigger value="agencies">Agencies</TabsTrigger>
            </TabsList>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Tags className="size-4" aria-hidden="true" />
              {view === "use-cases"
                ? `${formatNumber(visibleUseCases.length)} of ${formatNumber(filteredUseCases.length)} shown`
                : `${formatNumber(filteredAgencies.length)} agencies shown`}
            </div>
          </div>

          <TabsContent value="use-cases">
            {filteredUseCases.length > 0 ? (
              <div className="flex flex-col gap-5">
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {visibleUseCases.map((useCase) => (
                    <UseCaseCard key={`${useCase.id}-${useCase.rowId}`} useCase={useCase} />
                  ))}
                </div>
                {hasMoreUseCases ? (
                  <div className="flex justify-center">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setVisibleCount((current) => current + PAGE_SIZE)}
                    >
                      Load {Math.min(PAGE_SIZE, filteredUseCases.length - visibleCount)} more
                    </Button>
                  </div>
                ) : null}
              </div>
            ) : (
              <EmptyState
                title="No matching use cases"
                detail="Adjust the search text or filters to widen the catalog results."
              />
            )}
          </TabsContent>

          <TabsContent value="agencies">
            {view === "agencies" && filteredAgencies.length > 0 ? (
              <div
                className={cn(
                  "grid gap-4 md:grid-cols-2 xl:grid-cols-3",
                  filteredAgencies.length === 1 && "xl:grid-cols-1",
                )}
              >
                {filteredAgencies.map((agency) => (
                  <AgencyCard
                    key={agency.key}
                    agency={agency}
                    onViewCases={handleViewAgencyCases}
                    onTopicSelect={handleTopicSelect}
                  />
                ))}
              </div>
            ) : view === "agencies" ? (
              <EmptyState
                title="No matching agencies"
                detail="Adjust the search text or filters to widen the agency results."
              />
            ) : null}
          </TabsContent>
        </Tabs>
      </div>
    </main>
  )
}
