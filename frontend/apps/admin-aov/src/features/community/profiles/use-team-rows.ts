import { useInfiniteQuery } from "@tanstack/react-query"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { formatDate } from "@/features/esports/model/labels"
import { activityLabel } from "@/features/tournaments/model/record-reason"
import { pageKeys } from "../api/page-api"
import { directoryApi, useProfilesOf, type ProfileSort, type TeamSort } from "../directory/directory-api"
import { rowOfPage, type ProfileListing } from "./profile-listing"
import type { ProfileFilterState } from "./use-profile-filters"

export const TEAM_SORTS: Record<TeamSort, string> = {
  RECENT: "Thi đấu gần đây",
  TOURNAMENTS: "Nhiều giải nhất",
  TITLES: "Nhiều chức vô địch",
  PRIZE: "Tiền thưởng cao nhất",
  NAME: "Tên A–Z",
}

/** The pages know who is without a social link but not what a team has won, so they order by the nearest thing. */
const pageSort = (sort: TeamSort): ProfileSort => (sort === "NAME" ? "NAME" : sort === "RECENT" ? "ACTIVE" : "ACTIVITY")

/** The teams, from their tournament records; those without a social link are found through their pages. */
export function useTeamRows(
  actorKey: string,
  q: string,
  filters: ProfileFilterState,
  enabled: boolean,
): ProfileListing {
  const { country, gap } = filters
  const sort = (filters.sort || "RECENT") as TeamSort
  const viaPages = gap === "links"
  const missing = gap === "logo" ? "LOGO" : undefined
  const query = useInfiniteQuery({
    queryKey: pageKeys.directory.teams(actorKey, { q, country, sort, gap }),
    initialPageParam: 0,
    queryFn: async ({ pageParam: page, signal }) => {
      if (!viaPages)
        return { of: "records" as const, ...(await directoryApi.teams({ q, country, sort, missing, page }, signal)) }
      const pages = { kind: "TEAM", missing: "LINKS", sort: pageSort(sort), q, country, page } as const
      return { of: "pages" as const, ...(await directoryApi.profiles(pages, signal)) }
    },
    getNextPageParam: nextPageOf,
    enabled,
  })
  const slices = query.data?.pages ?? []
  const pages = useProfilesOf(
    actorKey,
    "TEAM",
    slices.flatMap((slice) => (slice.of === "records" ? slice.items.map((team) => team.id) : [])),
  )
  const rows = slices.flatMap((slice) =>
    slice.of === "pages"
      ? slice.items.map(rowOfPage)
      : slice.items.map((team) => {
          const page = pages.get(team.id)
          return {
            key: team.id,
            pageId: page?.id,
            recordId: team.id,
            name: team.name,
            note: team.tournaments
              ? `${team.tournaments} giải${team.lastActiveOn ? `, đấu ${formatDate(team.lastActiveOn)}` : ""}`
              : activityLabel(team.lastActiveOn),
            country: team.country,
            logoUrl: team.logoUrl,
            logoDarkUrl: team.logoDarkUrl,
            shortName: team.shortName,
            published: page?.published,
          }
        }),
  )
  return {
    groups: [{ rows }],
    more: query,
    pending: query.isPending,
    error: query.isLoadingError ? query.error : null,
    retry: () => void query.refetch(),
  }
}
