import { useCallback, useEffect, useState } from "react"
import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { dubApi, dubKeys, type JobAsk } from "@/api/dubbing-api"
import { applyEdits, type Edit, type Step } from "@/model/edits"
import { NO_HISTORY, remember, stepBack, stepForth } from "@/model/history"
import type { Job, Project } from "@/model/project"

const NO_JOBS: Job[] = []

/** The project on screen: read, changed with a way back, and kept up with the work under way on it. */
export function useProject(id: string) {
  const client = useQueryClient()
  const [history, setHistory] = useState(NO_HISTORY)
  const query = useQuery({ queryKey: dubKeys.project(id), queryFn: () => dubApi.project(id) })
  const pulse = useQuery({
    queryKey: dubKeys.pulse(id),
    queryFn: () => dubApi.pulse(id),
    refetchInterval: ({ state }) => (state.data?.jobs.some((job) => job.state !== "failed") ? 700 : 5000),
  })
  const writing = useIsMutating({ mutationKey: dubKeys.edits(id) }) > 0

  const write = useMutation({
    mutationKey: dubKeys.edits(id),
    scope: { id: `edits-${id}` },
    mutationFn: (edits: Edit[]) => dubApi.edit(id, edits),
    onSuccess(project) {
      // While more changes are on their way, the screen is ahead of what the program answers.
      if (client.isMutating({ mutationKey: dubKeys.edits(id) }) === 1) client.setQueryData(dubKeys.project(id), project)
    },
    onError: () => client.invalidateQueries({ queryKey: dubKeys.project(id) }),
  })

  const { mutate } = write
  const show = useCallback(
    (edits: Edit[]) => {
      void client.cancelQueries({ queryKey: dubKeys.project(id) })
      client.setQueryData<Project>(dubKeys.project(id), (project) => project && applyEdits(project, edits))
      mutate(edits)
    },
    [client, id, mutate],
  )

  const change = useCallback(
    (step: Step | null) => {
      if (!step) return
      setHistory((history) => remember(history, step, Date.now()))
      show(step.forth)
    },
    [show],
  )

  const move = (step: ReturnType<typeof stepBack>) => {
    if (!step) return
    setHistory(step.history)
    show(step.edits)
  }

  // Work under way changes the project on its own; its number says so.
  const known = query.data?.rev
  const latest = pulse.data?.rev
  useEffect(() => {
    if (!writing && known !== undefined && latest !== undefined && latest > known) {
      void client.invalidateQueries({ queryKey: dubKeys.project(id) })
    }
  }, [client, id, known, latest, writing])

  const refresh = () => client.invalidateQueries({ queryKey: dubKeys.pulse(id) })
  const ask = useMutation({
    mutationFn: async (jobs: JobAsk[]) => {
      // The lines written down anew are others, so there is no way back to what was changed in the old ones.
      if (jobs.some((job) => job.kind === "prepare" && job.again)) setHistory(NO_HISTORY)
      // Asked for after the last change is written, so the work sees it.
      while (client.isMutating({ mutationKey: dubKeys.edits(id) }) > 0)
        await new Promise((next) => setTimeout(next, 30))
      for (const job of jobs) await dubApi.addJob(id, job)
    },
    onSettled: refresh,
  })
  const stop = useMutation({
    mutationFn: (jobs: Job[]) => Promise.all(jobs.map((job) => dubApi.stopJob(job.id))),
    onSettled: refresh,
  })

  return {
    project: query.data,
    error: query.error,
    jobs: pulse.data?.jobs ?? NO_JOBS,
    /** Whether the work under way is known yet; until then the page asks for nothing. */
    settled: pulse.data !== undefined,
    change,
    undo: history.past.length > 0 ? () => move(stepBack(history)) : null,
    redo: history.future.length > 0 ? () => move(stepForth(history)) : null,
    ask: (...jobs: JobAsk[]) => ask.mutate(jobs),
    stop: (...jobs: Job[]) => stop.mutate(jobs),
  }
}

export type Editing = ReturnType<typeof useProject>
