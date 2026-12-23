import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query"
import {
  fetchCaptureSets,
  rankingApi,
  rankingKeys,
  type RankingDetail,
  type RankingPage,
  type RankingSummary,
  type Reviewed,
} from "./ranking-api"

export function useRankingSnapshots(enabled = true) {
  return useQuery({ queryKey: rankingKeys.list, queryFn: ({ signal }) => rankingApi.list(signal), enabled })
}

export function useRankingDetail(id: string | null | undefined) {
  return useQuery({
    queryKey: rankingKeys.detail(id ?? ""),
    queryFn: ({ signal }) => rankingApi.detail(id!, signal),
    enabled: !!id,
    staleTime: 60_000,
  })
}

export function useCaptureSets() {
  return useQuery({ queryKey: rankingKeys.captureSets, queryFn: () => fetchCaptureSets() })
}

export function patchSummary(client: QueryClient, summary: RankingSummary) {
  client.setQueryData<RankingPage>(rankingKeys.list, (page) =>
    page ? { ...page, items: page.items.map((item) => (item.id === summary.id ? summary : item)) } : page,
  )
  client.setQueryData<RankingDetail>(rankingKeys.detail(summary.id), (detail) =>
    detail ? { ...detail, ...summary } : detail,
  )
}

/** Puts one saved number, and what it changed about its snapshot, into what is on screen. */
export function patchValue(client: QueryClient, heroId: string, { value, snapshot }: Reviewed) {
  client.setQueryData<RankingDetail>(rankingKeys.detail(snapshot.id), (detail) =>
    detail
      ? {
          ...detail,
          heroes: detail.heroes.map((hero) =>
            hero.heroId === heroId
              ? { ...hero, values: hero.values.map((item) => (item.metric === value.metric ? value : item)) }
              : hero,
          ),
        }
      : detail,
  )
  patchSummary(client, snapshot)
}

export function useSnapshotActions() {
  const client = useQueryClient()
  const confirm = useMutation({
    mutationFn: (snapshot: RankingSummary) => rankingApi.confirm(snapshot),
    onSuccess: (summary) => patchSummary(client, summary),
  })
  const remove = useMutation({
    mutationFn: (snapshot: RankingSummary) => rankingApi.remove(snapshot),
    onSuccess: (_, snapshot) => {
      client.removeQueries({ queryKey: rankingKeys.detail(snapshot.id) })
      return client.invalidateQueries({ queryKey: rankingKeys.list })
    },
  })
  const importSet = useMutation({
    mutationFn: (body: unknown) => rankingApi.importSnapshot(body),
    // The import dialog shows a failure next to the set; the shared toast stays quiet.
    meta: { silent: true },
    onSuccess: () => client.invalidateQueries({ queryKey: rankingKeys.list }),
  })
  return { confirm, remove, importSet }
}
