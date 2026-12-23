import { useMemo } from "react"
import { queryOptions, useQuery } from "@tanstack/react-query"
import { backendRequest } from "@/app/auth/session"
import { createPublishingApi, publishingKeys, type MarketReleases, type Request } from "@/lib/api/publishing-api"
import { everyHero } from "@/features/publishing/api/use-hero-list"
import { RELEASE_REGION } from "@/features/publishing/model/release-dates"
import { sheetGroups, type SheetGroup, type SkinSheet } from "./skins-model"

const publishing = createPublishingApi(backendRequest)
const NO_GROUPS: SheetGroup[] = []

export const skinKeys = {
  sheet: ["skins", "sheet"] as const,
}

function createSkinsApi(request: Request = backendRequest) {
  return {
    sheet: (signal?: AbortSignal) => request<SkinSheet>("/admin/skins", { signal }),
  }
}

const skins = createSkinsApi()

const sheetOptions = queryOptions({
  queryKey: skinKeys.sheet,
  queryFn: ({ signal }) => skins.sheet(signal),
  staleTime: 60_000,
})

/** Every recorded release of the market with its sources and review mark. */
export function useMarketReleases(enabled = true) {
  return useQuery<MarketReleases>({
    queryKey: publishingKeys.marketReleases(RELEASE_REGION),
    queryFn: ({ signal }) => publishing.marketReleases(RELEASE_REGION, signal),
    enabled,
    staleTime: 30_000,
  })
}

/** Every hero with its skins and what is recorded for them; `read` is the request still on its way or failed. */
export function useSkinSheet() {
  const heroes = useQuery(everyHero)
  const sheet = useQuery(sheetOptions)
  const releases = useMarketReleases()
  const groups = useMemo(
    () =>
      heroes.data && sheet.data && releases.data
        ? sheetGroups(heroes.data, sheet.data, releases.data.items)
        : NO_GROUPS,
    [heroes.data, sheet.data, releases.data],
  )
  const reads = [heroes, sheet, releases]
  return { groups, read: reads.find((read) => read.isLoadingError) ?? reads.find((read) => read.isPending) ?? releases }
}
