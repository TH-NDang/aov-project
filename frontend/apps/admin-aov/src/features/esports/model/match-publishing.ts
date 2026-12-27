import type { DocumentView, GameContent, SeriesContent } from "@aov/community-contracts"
import { matchInPlay as inPlay } from "@aov/ui/lib/match-in-play"
import { bansPerSide, recordingProgress, type ProgressStep, type RecordingProgress } from "./recording-progress"

/**
 * `published`: the public copy is this draft; `ready`: complete, can be published; `partial`: can be published, with
 * something a reader will find unknown; `blocked`: cannot be published yet; `lost`: cannot be published and never will
 * be, as what it lacks was only in a broadcast that is gone.
 */
export type PublishState = "published" | "ready" | "partial" | "blocked" | "lost"
export type PublishRow = {
  entry: DocumentView<GameContent>
  number: number
  state: PublishState
  progress: RecordingProgress
  /** Steps of a complete record still open, each with the panel that records it. */
  steps: ProgressStep[]
  /** What the service reports beyond the steps, such as a hero the patch does not have. */
  issues: string[]
}

/** Fields the recording steps already count: an empty pick. */
const COUNTED = /^sides\[\d\]\.(participants\.five|participants\[\d\]\.hero)$/

/** The reasons several games share, the one most games have first. */
function common(rows: readonly PublishRow[], reasons: (row: PublishRow) => string[]) {
  const counts = new Map<string, number>()
  for (const row of rows) for (const label of new Set(reasons(row))) counts.set(label, (counts.get(label) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1]).map(([label, games]) => ({ label, games }))
}

/** What most games of a list still miss. */
export const commonGaps = (rows: readonly PublishRow[]) =>
  common(rows, (row) => row.steps.map((step) => step.gap ?? step.label))

/**
 * What keeps the games of a list from being published: the steps a publication needs, or what the service reports where
 * every one of them is done.
 */
export const commonBlocks = (rows: readonly PublishRow[], issueLabel: (field: string, game: GameContent) => string) =>
  common(rows, (row) => {
    const steps = row.steps.filter((step) => step.blocks).map((step) => step.gap ?? step.label)
    return steps.length ? steps : row.issues.map((field) => issueLabel(field, row.entry.content))
  })

/**
 * Every game of a match or a tournament in order, with what still keeps it from being published. `year` is the year
 * whose rules the games follow (see `recordingYear`): games before 2021 do not ask for spells. Where the video of its
 * match is `excused` (see `videoExcused`), a game without a video of its own asks for nothing only a video shows.
 */
export function publishRows(
  games: readonly DocumentView<GameContent>[],
  year?: number | null,
  excused: boolean | ((game: GameContent) => boolean) = false,
): PublishRow[] {
  const banLimit = bansPerSide(year, games)
  return [...games]
    .sort((a, b) => a.content.number - b.content.number)
    .map((entry) => {
      const ownExcused = typeof excused === "function" ? excused(entry.content) : excused
      const progress = recordingProgress(entry, year, ownExcused, banLimit)
      const complete = progress.done === progress.total
      const lost = progress.state !== "confirmed" && !progress.publishable && progress.lost
      return {
        entry,
        number: entry.content.number,
        state:
          progress.state === "confirmed"
            ? "published"
            : lost
              ? "lost"
              : complete && progress.publishable
                ? "ready"
                : progress.publishable
                  ? "partial"
                  : "blocked",
        progress,
        steps: progress.steps.filter((step) => step.required && step.status !== "done" && step.id !== "checks"),
        issues: lost ? [] : entry.missingFields.filter((field) => !COUNTED.test(field)),
      }
    })
}

/**
 * Whether a match is being played now (`@aov/ui/lib/match-in-play`): while it is, every save of a game is published,
 * so a broadcast followed on the Stream shows what is recorded as it is saved.
 */
export const matchInPlay = (series: Pick<SeriesContent, "result" | "scheduledAt" | "bestOf">, now: number) =>
  inPlay({ ...series, scoreA: series.result?.scoreA, scoreB: series.result?.scoreB }, now)

/** A missing field that names a hero of the line-ups the draft has not picked yet. */
export const openPick = (field: string) => /^sides\[\d+\]\.participants\[\d+\]\.hero$/.test(field)

/**
 * Whether a saved game of a match being played can be published: once complete, or while its draft is under way with
 * only the heroes still to be picked missing, which the service then publishes for the match page alone.
 */
export const publishableInPlay = (saved: Pick<DocumentView<GameContent>, "content" | "missingFields">) =>
  saved.missingFields.length === 0 || (!!saved.content.draft?.turns.length && saved.missingFields.every(openPick))
