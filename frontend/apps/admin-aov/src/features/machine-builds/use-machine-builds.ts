import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query"
import {
  machineBuildKeys,
  machineBuildsApi,
  type BuildReview,
  type MachineBuild,
  type MachineRun,
  type MachineRunDetail,
  type MachineRunPage,
  type Reviewed,
} from "./machine-builds-api"

export function useMachineRuns(enabled = true) {
  return useQuery({
    queryKey: machineBuildKeys.list,
    queryFn: ({ signal }) => machineBuildsApi.list(signal),
    enabled,
  })
}

export function useMachineRun(id: string | undefined) {
  return useQuery({
    queryKey: machineBuildKeys.detail(id ?? ""),
    queryFn: ({ signal }) => machineBuildsApi.detail(id!, signal),
    enabled: !!id,
    staleTime: 60_000,
  })
}

/** Puts reviewed builds in their run, and the run's new counts in the list of runs. */
function applyReviewed(client: QueryClient, { run, builds }: Reviewed) {
  const changed = new Map(builds.map((build) => [build.id, build]))
  client.setQueryData<MachineRunDetail>(
    machineBuildKeys.detail(run.id),
    (detail) => detail && { ...detail, run, builds: detail.builds.map((build) => changed.get(build.id) ?? build) },
  )
  client.setQueryData<MachineRunPage>(
    machineBuildKeys.list,
    (page) => page && { ...page, items: page.items.map((item) => (item.id === run.id ? run : item)) },
  )
}

/** Changes quickly made after each other are saved in turn, each from what the server answered to the one before. */
const inTurn = (runId: string) => ({ id: `machine-run-${runId}` })

/** Someone else changed a build meanwhile, or the run went: the page then shows what the server has. */
const reread = (client: QueryClient, runId: string) =>
  client.invalidateQueries({ queryKey: machineBuildKeys.detail(runId) })

/** A change of one build, worked out from what it holds when its turn to be saved comes. */
export interface ReviewEdit {
  id: string
  to: (now: BuildReview) => BuildReview
}

/** Saves one build and answers with what it held before, for taking the change back. */
export function useReviewBuild(runId: string) {
  const client = useQueryClient()
  return useMutation({
    scope: inTurn(runId),
    mutationFn: async ({ id, to }: ReviewEdit): Promise<BuildReview> => {
      const build = client
        .getQueryData<MachineRunDetail>(machineBuildKeys.detail(runId))
        ?.builds.find((entry) => entry.id === id)
      if (!build) throw new Error("Không tìm thấy build này trong lần tạo.")
      const { status, items, note } = build
      const before = { status, items, note }
      applyReviewed(client, await machineBuildsApi.review(runId, build, to(before)))
      return before
    },
    onError: () => reread(client, runId),
  })
}

/** Lets several builds through as they stand, all or none. */
export function useApproveBuilds(runId: string) {
  const client = useQueryClient()
  return useMutation({
    scope: inTurn(runId),
    mutationFn: (builds: readonly MachineBuild[]) => machineBuildsApi.approve(runId, builds),
    onSuccess: (reviewed) => applyReviewed(client, reviewed),
    onError: () => reread(client, runId),
  })
}

export function useImportRun() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: unknown) => machineBuildsApi.importRun(body),
    onSuccess: (detail) => {
      client.setQueryData(machineBuildKeys.detail(detail.run.id), detail)
      return client.invalidateQueries({ queryKey: machineBuildKeys.list })
    },
  })
}

export function useDeleteRun() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (run: MachineRun) => machineBuildsApi.remove(run),
    onSuccess: (_, run) => {
      client.removeQueries({ queryKey: machineBuildKeys.detail(run.id) })
      return client.invalidateQueries({ queryKey: machineBuildKeys.list })
    },
  })
}
