import { useInfiniteQuery } from "@tanstack/react-query"
import type { PlayerDirectoryEntry } from "@aov/community-contracts"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { playerName } from "@aov/ui/lib/player-name"
import { LANE_LABELS } from "@/lib/lanes"
import { pageKeys } from "../api/page-api"
import { directoryApi, useProfilesOf, type PlayerSort, type ProfileSort } from "../directory/directory-api"
import { PEOPLE_GROUPS, type ProfileRow } from "../model/profile-lists"
import { rowOfPage, type ProfileListing } from "./profile-listing"
import type { ProfileFilterState } from "./use-profile-filters"

export const PEOPLE_SORTS: Record<PlayerSort, string> = {
  RECENT: "Hoạt động gần đây",
  TOURNAMENTS: "Nhiều giải nhất",
  TITLES: "Nhiều chức vô địch",
  NAME: "Tên A–Z",
}

/**
 * Everyone who plays or works, in one list. Players come from their tournament records, which are also searched by
 * their former and real names; the rest have only a page. The list runs on from the players to the others.
 */
export function usePeopleRows(
  actorKey: string,
  q: string,
  filters: ProfileFilterState,
  enabled: boolean,
): ProfileListing {
  const { country, gap, group, lane } = filters
  const sort = (filters.sort || "RECENT") as PlayerSort
  const status = gap === "career" ? "UNKNOWN" : filters.status
  const viaPages = gap === "links"
  // Only a player has a lane or a career; asking for one leaves the others out.
  const withPlayers = !group || group === "PLAYER" || !!lane || !!status
  const withStaff = group !== "PLAYER" && !lane && !status
  const pagesOf = {
    missing: viaPages ? ("LINKS" as const) : undefined,
    sort: PAGE_SORTS[sort],
    q,
    country,
  }
  const players = useInfiniteQuery({
    queryKey: pageKeys.directory.people(actorKey, { of: "players", q, country, viaPages, lane, status, sort }),
    initialPageParam: 0,
    queryFn: async ({ pageParam: page, signal }) =>
      viaPages
        ? { of: "pages" as const, ...(await directoryApi.profiles({ ...pagesOf, kind: "PLAYER", page }, signal)) }
        : {
            of: "records" as const,
            ...(await directoryApi.players({ q, country, lane, status, sort, page }, signal)),
          },
    getNextPageParam: nextPageOf,
    enabled: enabled && withPlayers,
  })
  const personRole = group && group !== "PLAYER" ? group : undefined
  const staff = useInfiniteQuery({
    queryKey: pageKeys.directory.people(actorKey, { of: "staff", q, country, viaPages, personRole, sort }),
    initialPageParam: 0,
    queryFn: ({ pageParam: page, signal }) =>
      directoryApi.profiles({ ...pagesOf, kind: "PERSON", personRole, page }, signal),
    getNextPageParam: nextPageOf,
    enabled: enabled && withStaff && (!withPlayers || (players.isSuccess && !players.hasNextPage)),
  })
  const slices = (withPlayers && players.data?.pages) || []
  const pages = useProfilesOf(
    actorKey,
    "PLAYER",
    slices.flatMap((slice) => (slice.of === "records" ? slice.items.map((player) => player.id) : [])),
  )
  const playing = slices.flatMap((slice) =>
    slice.of === "pages"
      ? slice.items.map(rowOfPage)
      : slice.items.map((player) => rowOfPlayer(player, pages.get(player.id))),
  )
  const working = ((withStaff && staff.data?.pages) || []).flatMap((slice) => slice.items.map(rowOfPage))
  const reading = withPlayers && (players.hasNextPage || !players.isSuccess || !withStaff) ? players : staff
  return {
    groups:
      playing.length && working.length
        ? [
            { title: PEOPLE_GROUPS.PLAYER, rows: playing },
            { title: "Huấn luyện, bình luận, sáng tạo", rows: working },
          ]
        : [{ rows: [...playing, ...working] }],
    more: reading,
    pending: reading.isPending && !playing.length,
    error: reading.isLoadingError ? reading.error : null,
    retry: () => void reading.refetch(),
  }
}

/** How the pages are ordered beside the records: they do not know who won what, so by the nearest thing they do. */
const PAGE_SORTS: Record<PlayerSort, ProfileSort> = {
  NAME: "NAME",
  RECENT: "ACTIVE",
  TOURNAMENTS: "ACTIVITY",
  TITLES: "ACTIVITY",
}

const rowOfPlayer = (player: PlayerDirectoryEntry, page?: { id: string; published: boolean }): ProfileRow => ({
  key: player.id,
  pageId: page?.id,
  recordId: player.id,
  name: playerName(player.nickname),
  note:
    [player.lane && LANE_LABELS[player.lane].name, player.latestTeam?.name].filter(Boolean).join(", ") ||
    player.fullName ||
    "Chưa vào đội hình nào",
  country: player.country,
  published: page?.published,
})
