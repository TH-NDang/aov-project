import { queryOptions, useQueries, useQuery } from "@tanstack/react-query"
import { useWikiContext } from "../context/wiki-context"
import type { WikiSectionKey } from "./wiki-sections"
import { wikiCatalogParameters, type WikiCatalogScope } from "./wiki-catalog"
import { wikiGet } from "./wiki-api"
import { KIND_ORDER } from "./change-kinds"
import { patchDayLabel } from "./patch-day-label"

const kindRank = (kind: string) => KIND_ORDER.indexOf(kind) + 1 || 99

/** Every query key of the season in force; reads and invalidation both use these. */
export const seasonKeys = {
  updates: (scope: WikiCatalogScope) => ["wiki", "season-updates", scope.region, scope.locale] as const,
  latest: (scope: WikiCatalogScope, domain: string, patchId: string) =>
    ["wiki", "season-latest", scope.region, scope.locale, domain, patchId] as const,
}

export interface SeasonPatch {
  id: string
  code: string
  title: string | null
  summary: string | null
  actualLocale: string | null
  effectiveAt: string | null
  effectiveOn: string | null
  sourceUrl: string | null
  isCurrent: boolean
}

export interface SeasonUpdates {
  region: string
  requestedLocale: string
  asOf: string
  season: { id: string; code: string; displayName: string } | null
  currentPatchId: string | null
  patches: SeasonPatch[]
}

export const seasonUpdatesQuery = (scope: WikiCatalogScope) =>
  queryOptions({
    queryKey: seasonKeys.updates(scope),
    queryFn: ({ signal }) =>
      wikiGet<SeasonUpdates>(`/seasons/current/updates?${wikiCatalogParameters(scope, false)}&limit=4`, signal),
    meta: { storedAnswer: "wiki-season-updates@1" },
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
    retry: 1,
  })

/** The catalog each section of the Wiki records its changes under. */
const SECTION_DOMAINS = {
  heroes: "HERO",
  items: "ITEM",
  enchantments: "ENCHANTMENT",
  arcana: "ARCANA",
  spells: "SPELL",
} as const satisfies Partial<Record<WikiSectionKey, string>>

/** What the version in force did to one section. */
export interface SeasonMark {
  /** Day label (dd/mm) of the version in force. */
  day: string
  /** How many entries each kind of change touched, in reading order; empty when the rows name no kind. */
  kinds: [kind: string, count: number][]
}

/** One row of a version's changes, as far as the tags read it. */
interface ChangeRow {
  overallKind?: string | null
  introducesHero?: boolean
  changeKinds?: string[]
}

/** The kinds a row counts under: a hero's overall kind (a hero it introduces is a release), or an entry's own kinds. */
function rowKinds(row: ChangeRow): string[] {
  if (row.introducesHero) return ["RELEASE"]
  if (row.overallKind) return [row.overallKind]
  return row.changeKinds ?? []
}

/**
 * Which sections the version in force changed, and how: one request per catalog reads the first rows of that version's
 * changes, their total and the kind of each, kept for five minutes. Older versions of the season give no mark, so a tag
 * always speaks of the newest data. A section that has not answered, or failed, simply has no mark.
 */
export function useSeasonMarks() {
  const scope = useWikiContext()
  const updates = useQuery(seasonUpdatesQuery(scope))
  const patches = updates.data?.patches ?? []
  // The version in force, or the newest one when the season names none.
  const latest = patches.find((patch) => patch.isCurrent) ?? patches[0]
  const zone = scope.regions.find((market) => market.code === scope.region)?.timeZone ?? "Asia/Ho_Chi_Minh"
  const domains = Object.entries(SECTION_DOMAINS)
  const answers = useQueries({
    queries: domains.map(([, domain]) => ({
      queryKey: seasonKeys.latest(scope, domain, latest?.id ?? ""),
      enabled: !!latest,
      queryFn: async ({ signal }: { signal: AbortSignal }) => {
        const query = wikiCatalogParameters(scope, false)
        query.set("domain", domain)
        query.set("page", "0")
        query.set("size", "50")
        const page = await wikiGet<{ totalElements?: number; items?: ChangeRow[] }>(
          `/patches/${latest!.id}/changes?${query}`,
          signal,
        )
        const tally = new Map<string, number>()
        for (const row of page.items ?? [])
          for (const kind of rowKinds(row)) tally.set(kind, (tally.get(kind) ?? 0) + 1)
        return {
          total: page.totalElements ?? page.items?.length ?? 0,
          kinds: [...tally].sort(([a], [b]) => kindRank(a) - kindRank(b)),
        }
      },
      staleTime: 5 * 60_000,
      retry: 0,
    })),
  })

  const marks: Partial<Record<WikiSectionKey, SeasonMark>> = {}
  domains.forEach(([key], index) => {
    const answer = answers[index]?.data
    if (!latest || !answer?.total) return
    marks[key as WikiSectionKey] = {
      day: patchDayLabel(latest.effectiveOn ?? latest.effectiveAt ?? "", zone),
      kinds: answer.kinds,
    }
  })
  return { season: updates.data?.season?.displayName, patchCount: patches.length, marks }
}
