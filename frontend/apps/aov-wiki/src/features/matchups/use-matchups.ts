import { queryOptions, useQuery } from "@tanstack/react-query"
import { createContext, useContext, useMemo } from "react"
import { useSearchParams } from "react-router"
import { useWikiContext } from "../../context/wiki-context"
import { heroCatalogQuery, type HeroListItem } from "../../lib/hero-api"
import { currentScope, libraryHeroes } from "../../lib/hero-forms"
import { warehouseCatalogQuery } from "../../lib/warehouse-api"
import { warehouseName, type PublishedWarehouseRecord } from "../../lib/warehouse-types"
import type { MatchupFile } from "./model/matchup-file"
import { matchupModel, MATCHUP_SOURCES, type MatchupModel, type MatchupSource } from "./model/matchup-model"

const matchupKeys = { file: ["wiki", "matchups"] as const }

/** The page's own figures, a file of the site that is read once. */
const matchupFileQuery = queryOptions({
  queryKey: matchupKeys.file,
  queryFn: async () => (await import("./matchups.json")).default as unknown as MatchupFile,
  staleTime: Infinity,
})

type PublishedItem = Extract<PublishedWarehouseRecord, { kind: "items" }>

/** The figures, and what the catalog of today says of the heroes and items in them. */
export interface MatchupsData {
  model: MatchupModel
  heroOf: (code: string) => HeroListItem | undefined
  heroName: (code: string) => string
  itemOf: (code: string) => PublishedItem | undefined
  itemName: (code: string) => string
}

/** Everything the page needs; a hero or an item the catalog does not have is left out. */
export function useMatchups() {
  const scope = useWikiContext()
  const { locale } = scope
  const today = currentScope(scope)
  const file = useQuery(matchupFileQuery)
  const heroes = useQuery(heroCatalogQuery(today))
  const items = useQuery(warehouseCatalogQuery("items", today))
  const data = useMemo((): MatchupsData | undefined => {
    if (!file.data || !heroes.data) return undefined
    const people = new Map(libraryHeroes(heroes.data.items).map((hero) => [hero.code, hero]))
    const things = new Map(
      (items.data ?? [])
        .filter((item): item is PublishedItem => item.kind === "items")
        .map((item) => [item.code, item]),
    )
    return {
      model: matchupModel(file.data, (code) => people.has(code)),
      heroOf: (code) => people.get(code),
      heroName: (code) => people.get(code)?.name ?? code,
      itemOf: (code) => things.get(code),
      itemName: (code) => {
        const item = things.get(code)
        return item ? warehouseName(item, locale) : code
      },
    }
  }, [file.data, heroes.data, items.data, locale])
  return {
    data,
    heroes: heroes.data?.items,
    failed: !data && (file.isError || heroes.isError),
    retry: () => {
      for (const query of [file, heroes, items]) if (query.isError) void query.refetch()
    },
  }
}

export const MatchupsContext = createContext<MatchupsData | null>(null)

/** What `useMatchups` read, for every part under the page. */
export function useMatchupsData() {
  const data = useContext(MatchupsContext)
  if (!data) throw new Error("MatchupsContext is required.")
  return data
}

/**
 * What the reader has chosen, kept in the address so that a view can be shared: the source, a lane, the order of the
 * board, the part being read, the hero to play. A choice is no step of its own, so Back leaves the page.
 */
export function useMatchupChoices() {
  const [params, setParams] = useSearchParams()
  const set = (values: Record<string, string | null>) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        for (const [name, value] of Object.entries(values)) {
          if (value) next.set(name, value)
          else next.delete(name)
        }
        return next
      },
      { replace: true, preventScrollReset: true },
    )
  const source: MatchupSource = MATCHUP_SOURCES.find((entry) => entry === params.get("source")) ?? "all"
  return { params, set, source, setSource: (value: MatchupSource) => set({ source: value === "all" ? null : value }) }
}
