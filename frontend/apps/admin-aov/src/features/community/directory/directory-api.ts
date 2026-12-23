import { useEffect, useState } from "react"
import { useQueries, useQuery } from "@tanstack/react-query"
import type {
  CareerStatus,
  CommunityProfile,
  CompetitionPageEntry,
  Lane,
  PageSlice,
  PersonRoleFilter,
  PlayerDirectoryEntry,
  PlayerFacets,
  ProfileKind,
  TeamDirectoryEntry,
  TeamFacets,
} from "@aov/community-contracts"
import { communityRequest } from "@/app/auth/session"
import { useActorKey } from "@/features/esports/data/use-esports-data"
import { normalize } from "@/lib/text"
import { usePublicHeroes, type PublicHero } from "@/lib/public-heroes"
import { pageKeys } from "../api/page-api"

export const DIRECTORY_PAGE_SIZE = 24

export type TeamSort = "RECENT" | "TOURNAMENTS" | "TITLES" | "PRIZE" | "NAME"
export type PlayerSort = "RECENT" | "TOURNAMENTS" | "TITLES" | "NAME"
export type ProfileSort = "RECENT" | "NAME" | "ACTIVITY" | "ACTIVE"

const query = (values: Record<string, string | number | readonly string[] | undefined>) => {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(values))
    if (value !== undefined && String(value) !== "") params.set(key, String(value))
  return params.toString()
}

type TeamFilters = { q: string; country: string; sort: TeamSort; missing?: "LOGO" }
type PlayerFilters = {
  q: string
  country: string
  lane: Lane | ""
  status: CareerStatus | ""
  sort: PlayerSort
}
type ProfileFilters = {
  kind?: ProfileKind
  q?: string
  personRole?: PersonRoleFilter
  country?: string
  /** Only the pages without a link to a social channel. */
  missing?: "LINKS"
  sort?: ProfileSort
}

type Standings = { teams: TeamDirectoryEntry; players: PlayerDirectoryEntry }

export const directoryApi = {
  teams: (filters: TeamFilters & { page: number }, signal?: AbortSignal) =>
    communityRequest<PageSlice<TeamDirectoryEntry>>(
      `/admin/teams/directory?${query({ ...filters, size: DIRECTORY_PAGE_SIZE })}`,
      { signal },
    ),
  players: (filters: PlayerFilters & { page: number }, signal?: AbortSignal) =>
    communityRequest<PageSlice<PlayerDirectoryEntry>>(
      `/admin/players/directory?${query({ ...filters, size: DIRECTORY_PAGE_SIZE })}`,
      { signal },
    ),
  /** One team or player as its list shows it: its record in the tournaments and who it plays with. */
  standing: async <K extends keyof Standings>(kind: K, id: string, signal?: AbortSignal) =>
    (
      await communityRequest<PageSlice<Standings[K]>>(`/admin/${kind}/directory?${query({ ids: id, size: 1 })}`, {
        signal,
      })
    ).items[0] ?? null,
  /** What each filter can still find beside the search and the other filters. */
  teamFacets: (q: string, signal?: AbortSignal) =>
    communityRequest<TeamFacets>(`/admin/teams/directory/facets?${query({ q })}`, { signal }),
  playerFacets: (filters: Omit<PlayerFilters, "sort">, signal?: AbortSignal) =>
    communityRequest<PlayerFacets>(`/admin/players/directory/facets?${query(filters)}`, { signal }),
  competitionPages: (signal?: AbortSignal) =>
    communityRequest<CompetitionPageEntry[]>("/admin/competitions/page-stats", { signal }),
  profiles: (
    filters: ProfileFilters & { entityIds?: readonly string[]; page?: number; size?: number },
    signal?: AbortSignal,
  ) =>
    communityRequest<PageSlice<CommunityProfile>>(
      `/admin/pages?${query({ ...filters, size: filters.size ?? DIRECTORY_PAGE_SIZE })}`,
      { signal },
    ),
}

/**
 * Pages of the identities on screen, so a row can open its profile and show whether it is published. Asked for one
 * batch at a time: a list that keeps growing would otherwise repeat every earlier id and outgrow the request URL.
 */
export function useProfilesOf(actorKey: string, kind: ProfileKind, entityIds: string[]) {
  const batches = Array.from({ length: Math.ceil(entityIds.length / DIRECTORY_PAGE_SIZE) }, (_, index) =>
    entityIds.slice(index * DIRECTORY_PAGE_SIZE, (index + 1) * DIRECTORY_PAGE_SIZE),
  )
  const results = useQueries({
    queries: batches.map((ids) => ({
      queryKey: pageKeys.directory.profilesOf(actorKey, kind, ids),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        directoryApi.profiles({ kind, entityIds: ids, size: ids.length }, signal),
      staleTime: 30_000,
    })),
  })
  return new Map(results.flatMap((result) => result.data?.items ?? []).map((page) => [page.entityId, page]))
}

/** Every organization or every circuit, the latest to run a tournament first: there are few enough to read at once. */
export function useCompetitionPages(kind: "ORGANIZATION" | "CIRCUIT", enabled = true) {
  const actorKey = useActorKey()
  return useQuery({
    queryKey: pageKeys.directory.competitionPages(actorKey, kind),
    queryFn: ({ signal }) => directoryApi.profiles({ kind, sort: "ACTIVE", size: 100 }, signal),
    enabled,
    staleTime: 60_000,
  })
}

const foldName = (name: string) => normalize(name.replace(/[’‘]/g, "\x27"))
const portraitsByName = (heroes: PublicHero[]) => new Map(heroes.map((hero) => [foldName(hero.name), hero.head]))

/** Hero portraits by name; signature heroes are stored as the names the sources use. */
export function useHeroPortraits(enabled: boolean) {
  const heroes = usePublicHeroes(portraitsByName, enabled)
  return (name: string) => heroes.data?.get(foldName(name))
}

/** Waits for typing to pause, so each search reaches the server once. */
export function useDebounced<T>(value: T, delay = 250) {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return settled
}

export const yearRange = (first?: number | null, last?: number | null) =>
  first && last && first !== last ? `${first}–${last}` : String(last ?? first ?? "")
