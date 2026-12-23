import { tournamentApi, tournamentError } from "@/features/tournaments/api/tournament-api"
import { LinkTakenError, runLinks, undoLinks, type LinkJob } from "@/features/tournaments/model/link-review-runner"
import type { Written } from "@/components/work-queue/write-each"

export const nameError = (error: unknown) => (error instanceof LinkTakenError ? error.message : tournamentError(error))

/** Links every place, one after another; a place that fails stays in the list while the rest are linked. */
export async function linkNames(
  jobs: readonly LinkJob[],
  api: Parameters<typeof runLinks>[0] = tournamentApi,
): Promise<Written> {
  const run = await runLinks(api, jobs)
  const failure = run.failed[0]
  if (failure && !run.linked.length) throw failure.error
  return {
    undo: () => undoLinks(run),
    failed: failure && { count: run.failed.length, error: failure.error },
  }
}
