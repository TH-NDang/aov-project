import type { DocumentView, GameContent, SeriesContent } from "@aov/community-contracts"
import { recordingYear } from "./recording-eras"
import { bansPerSide, recordingProgress, videoExcused, type RecordingProgress } from "./recording-progress"
import { youtubeVideoId } from "./vod"

/**
 * `upcoming`: not played yet, nothing to record. `missing`: games, score, video or required game data are missing.
 * `unconfirmed`: everything is recorded but some games wait for confirmation. `complete`: every game is confirmed.
 */
export type MatchRecordingState = "upcoming" | "missing" | "unconfirmed" | "complete"
export type MatchGap = { text: string; kind: "missing" | "confirm"; gameId?: string }
export type MatchRecording = {
  state: MatchRecordingState
  /** Games the score says were played, when there is a score. */
  expected: number | null
  games: { id: string; number: number; progress: RecordingProgress }[]
  confirmed: number
  gaps: MatchGap[]
}

/**
 * What one match still needs before its record is complete, in the order an admin would fix it. Its games follow the
 * rules of `year`, the year of its tournament where the caller knows it, else the year the match was played.
 */
export function matchRecording(
  series: SeriesContent,
  games: DocumentView<GameContent>[],
  now = Date.now(),
  year = recordingYear(null, series),
  /** The tournament's broadcasts are gone. */
  videosLost = false,
): MatchRecording {
  const result = series.result
  const expected = result ? (result.scoreA ?? 0) + (result.scoreB ?? 0) : null
  const started = !!result || (!!series.scheduledAt && Date.parse(series.scheduledAt) <= now)
  const banLimit = bansPerSide(year, games)
  const excused = videoExcused(series, year, videosLost)
  const rows = [...games]
    .sort((a, b) => a.content.number - b.content.number)
    .map((entry) => ({
      id: entry.id,
      number: entry.content.number,
      progress: recordingProgress(entry, year, excused, banLimit),
    }))
  const confirmed = rows.filter((row) => row.progress.state === "confirmed").length
  if (!started && !rows.length) return { state: "upcoming", expected, games: rows, confirmed, gaps: [] }

  const gaps: MatchGap[] = []
  if (!result) gaps.push({ text: "Chưa có tỷ số trận", kind: "missing" })
  if (expected != null && rows.length < expected)
    gaps.push({ text: `Thiếu ${expected - rows.length}/${expected} ván`, kind: "missing" })
  const video = games.some((entry) => youtubeVideoId(entry.content.sourceUrl)) || !!youtubeVideoId(series.sourceUrl)
  if (!video && !excused) gaps.push({ text: "Chưa gắn video", kind: "missing" })
  for (const row of rows) {
    const { progress } = row
    // A game published while something was unknown still asks for it.
    const needed = progress.steps.filter((step) => step.required && step.status !== "done")
    if (needed.length)
      gaps.push({
        text: `Ván ${row.number}: thiếu ${needed.map((step) => (step.gap ?? step.label).toLocaleLowerCase("vi")).join(", ")}`,
        kind: "missing",
        gameId: row.id,
      })
    if (progress.state === "ready")
      gaps.push({ text: `Ván ${row.number} chờ xuất bản`, kind: "confirm", gameId: row.id })
    else if (progress.state === "changed")
      gaps.push({ text: `Ván ${row.number} đã sửa sau khi xuất bản`, kind: "confirm", gameId: row.id })
  }

  const state: MatchRecordingState = gaps.some((gap) => gap.kind === "missing")
    ? "missing"
    : gaps.length
      ? "unconfirmed"
      : "complete"
  return { state, expected, games: rows, confirmed, gaps }
}
