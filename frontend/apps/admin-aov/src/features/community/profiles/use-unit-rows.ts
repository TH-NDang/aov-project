import { useQuery } from "@tanstack/react-query"
import type { CommunityProfile } from "@aov/community-contracts"
import { circuitMarkOf } from "@aov/ui/lib/circuit-marks"
import { normalize } from "@/lib/text"
import { pageKeys } from "../api/page-api"
import { directoryApi, useCompetitionPages, yearRange } from "../directory/directory-api"
import type { ProfileRow } from "../model/profile-lists"
import { rowOfPage, type ProfileListing } from "./profile-listing"
import type { ProfileFilterState } from "./use-profile-filters"

export const UNIT_SORTS = { ACTIVE: "Gần đây trước", TOURNAMENTS: "Nhiều giải nhất", NAME: "Tên A–Z" }

/** The organizations and circuits, few enough to read at once: every filter answers without asking the server again. */
export function useUnitRows(
  actorKey: string,
  q: string,
  filters: ProfileFilterState,
  enabled: boolean,
): ProfileListing {
  const { kind, gap, sort } = filters
  const organizations = useCompetitionPages("ORGANIZATION", enabled)
  const circuits = useCompetitionPages("CIRCUIT", enabled)
  const stats = useQuery({
    queryKey: pageKeys.directory.competitionPageStats(actorKey),
    queryFn: ({ signal }) => directoryApi.competitionPages(signal),
    staleTime: 60_000,
    enabled,
  })
  const statsOf = new Map((stats.data ?? []).map((entry) => [entry.pageId, entry]))
  const needle = normalize(q)
  const wanted = (page: CommunityProfile) => {
    if (needle && !normalize(`${page.content?.name} ${page.content?.shortName ?? ""} ${page.code}`).includes(needle))
      return false
    if (gap === "logo") return !page.content?.avatarUrl && !circuitMarkOf(page.code)
    return gap !== "links" || !page.content?.links.length
  }
  const row = (page: CommunityProfile): ProfileRow => {
    const own = statsOf.get(page.id)
    const years = own?.firstYear ? `, ${yearRange(own.firstYear, own.lastYear)}` : ""
    return {
      ...rowOfPage(page),
      note: own?.tournaments
        ? `${own.tournaments} ${page.kind === "CIRCUIT" ? "mùa" : "giải"}${years}`
        : "Chưa gắn giải nào",
      mark: page.kind === "CIRCUIT" ? circuitMarkOf(page.code) : undefined,
    }
  }
  const rowsOf = (pages: typeof organizations) => {
    const items = (pages.data?.items ?? []).filter(wanted)
    if (sort === "NAME") items.sort((a, b) => (a.content?.name ?? "").localeCompare(b.content?.name ?? "", "vi"))
    if (sort === "TOURNAMENTS")
      items.sort((a, b) => (statsOf.get(b.id)?.tournaments ?? 0) - (statsOf.get(a.id)?.tournaments ?? 0))
    return items.map(row)
  }
  const failed = [organizations, circuits].find((query) => query.isLoadingError)
  return {
    groups: [
      { title: "Tổ chức", of: "ORGANIZATION", rows: rowsOf(organizations) },
      { title: "Hệ thống giải", of: "CIRCUIT", rows: rowsOf(circuits) },
    ].filter((group) => (!kind || group.of === kind) && group.rows.length),
    pending: organizations.isPending || circuits.isPending,
    error: failed?.error,
    retry: () => void Promise.all([organizations.refetch(), circuits.refetch()]),
  }
}
