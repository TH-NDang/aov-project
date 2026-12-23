import { useMemo } from "react"
import { queryOptions, useQuery } from "@tanstack/react-query"
import { useSearchParams } from "react-router"
import { backendRequest } from "@/app/auth/session"
import { useUnsavedForms } from "@/app/drafts/use-unsaved-forms"
import { createPublishingApi, publishingKeys } from "@/lib/api/publishing-api"
import { currentCatalogScope } from "@/lib/catalog-scope"
import { useComingPatch } from "@/features/patch/use-coming-patch"
import { usePublicHeroes } from "@/lib/public-heroes"
import { readHeroListLocation } from "../model/hero-location"
import { countScopes, filterHeroRows, heroListRows, type HeroListRow } from "../model/hero-list"
import { heroChangesOptions } from "./hero-changes-api"
import { useContentLocale, usePublicationOverview } from "./publication-overview"

const api = createPublishingApi(backendRequest)
const NO_ROWS: HeroListRow[] = []
const FORM = "hero:"

export const everyHero = queryOptions({
  queryKey: publishingKeys.publishReadiness,
  queryFn: ({ signal }) => api.publishReadiness(signal),
})

/** The code of a hero, which its versions do not carry, from the list it stands in. */
export function useHeroCode(heroId: string) {
  return useQuery({ ...everyHero, select: (heroes) => heroes.find((hero) => hero.id === heroId)?.code }).data
}

/** Every hero of the publishing list, narrowed to what the address and the search ask for. */
export function useHeroList(search: string) {
  const [params] = useSearchParams()
  const locale = useContentLocale()
  const overview = usePublicationOverview()
  const heroes = useQuery(everyHero)
  const published = usePublicHeroes()
  const patchId = overview.data ? currentCatalogScope(overview.data).variantId : ""
  const changes = useQuery(heroChangesOptions(patchId, locale))
  const { coming, order } = useComingPatch()
  const comingChanges = useQuery(heroChangesOptions(coming?.id ?? "", locale))
  const unsaved = useUnsavedForms(FORM)
  const { warnings, ...filter } = readHeroListLocation(params)
  const warned = useQuery({
    queryKey: publishingKeys.heroWarnings,
    queryFn: ({ signal }) => api.heroesWithWarnings(signal),
    enabled: warnings,
  })
  const rows = useMemo(
    () =>
      heroes.data && overview.data
        ? heroListRows({
            heroes: heroes.data,
            overview: overview.data,
            locale,
            published: published.data,
            changes: changes.data,
            comingChanges: comingChanges.data,
            isLater: order?.isLater,
            unsaved: unsaved.map((form) => form.slice(FORM.length)),
          })
        : NO_ROWS,
    [heroes.data, overview.data, locale, published.data, changes.data, comingChanges.data, order, unsaved],
  )
  const reads = [heroes, overview, ...(warnings ? [warned] : [])]
  const failed = reads.find((read) => read.isLoadingError)
  return {
    rows,
    /** The patch still to come, such as the one on the test server. */
    coming,
    shown: filterHeroRows(rows, { ...filter, warned: warnings ? warned.data : undefined }, search),
    counts: countScopes(rows),
    scope: filter.scope,
    pending: reads.some((read) => read.isPending),
    error: failed?.error,
    retry: () => void failed?.refetch(),
  }
}
