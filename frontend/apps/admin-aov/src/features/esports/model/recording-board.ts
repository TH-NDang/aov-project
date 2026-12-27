import type { DocumentView, GameContent, SeriesContent } from "@aov/community-contracts"
import type { SeriesRecord } from "./competition"
import { recordingYear } from "./recording-eras"
import {
  bansPerSide,
  recordingProgress,
  videoExcused,
  type ProgressStep,
  type RecordingState,
  type StepStatus,
} from "./recording-progress"
import { gameWinner, missingGameNumbers, type MatchTeam } from "./series-score"

/** The parts of a game the board has a column for, in the order they are recorded. */
export const BOARD_PARTS = [
  "video",
  "picks",
  "draft",
  "players",
  "spells",
  "enchantments",
  "arcana",
  "items",
  "moments",
  "mvp",
  "result",
] as const
export type BoardPart = (typeof BOARD_PARTS)[number]

export const BOARD_PART_LABELS: Record<BoardPart, string> = {
  video: "Video",
  picks: "Cấm chọn",
  draft: "Thứ tự chọn",
  players: "Tuyển thủ",
  spells: "Phụ trợ",
  enchantments: "Phù hiệu",
  arcana: "Bảng ngọc",
  items: "Trang bị",
  moments: "Diễn biến",
  mvp: "MVP",
  result: "Kết quả",
}

/** A part as it stands within a sentence. */
export const boardPartWord = (part: BoardPart) =>
  part === "mvp" ? BOARD_PART_LABELS.mvp : BOARD_PART_LABELS[part].toLocaleLowerCase("vi")

/** The recording steps of a part, where it is not the step of the same name. */
const PART_STEPS: Partial<Record<BoardPart, readonly string[]>> = { picks: ["heroes", "bans"] }

export type BoardCell = {
  /** `skipped`: not recorded for games of the tournament's period. */
  status: StepStatus | "skipped"
  /** How much of a part that is begun is there, or what it lacks. */
  text: string | null
  /** The whole of it in words. */
  detail: string
  /** The recording step a press opens. */
  step: string
}
export type BoardGame = {
  id: string
  number: number
  winner: MatchTeam | null
  state: RecordingState
  /** Every part a complete record needs is there. */
  complete: boolean
  /** The first step a complete record still needs. */
  need: ProgressStep | null
  cells: Record<BoardPart, BoardCell>
}
export type BoardMatch = { record: SeriesRecord; games: BoardGame[]; missing: number[] }

/** What the board is narrowed to: every game, those that need something, or those that lack one part. */
export const BOARD_STATES = ["MISSING", "READY", "CHANGED"] as const
export type BoardFilter = "ALL" | (typeof BOARD_STATES)[number] | BoardPart

const FILTERS: readonly string[] = ["ALL", ...BOARD_STATES, ...BOARD_PARTS]
export const boardFilterOf = (value: string | null | undefined): BoardFilter =>
  value && FILTERS.includes(value) ? (value as BoardFilter) : "ALL"

export const isBoardPart = (filter: string): filter is BoardPart => (BOARD_PARTS as readonly string[]).includes(filter)

/** What a part that is begun and not counted still lacks, short enough for its cell. */
const LACKS: Record<string, string> = { video: "thiếu mốc", result: "thiếu giờ" }

function cellOf(part: BoardPart, steps: readonly ProgressStep[]): BoardCell {
  const own = (PART_STEPS[part] ?? [part]).flatMap((id) => steps.find((step) => step.id === id) ?? [])
  const open = own.find((step) => step.status !== "done") ?? own[0]!
  const detail = own.length > 1 ? own.map((step) => `${step.label} ${step.detail}`).join(", ") : open.detail
  const counts = own.flatMap((step) => step.count ?? [])
  const value = counts.reduce((sum, count) => sum + count.value, 0)
  const total = counts.reduce((sum, count) => sum + count.total, 0)
  const status = open.skipped
    ? "skipped"
    : // The turns are all there also where nobody marked when the line-ups locked.
      own.every((step) => step.status === "done") || (part === "draft" && value >= total)
      ? "done"
      : own.some((step) => step.status !== "todo")
        ? "partial"
        : "todo"
  const text = status === "partial" ? (total ? `${value}/${total}` : (LACKS[part] ?? null)) : null
  return { status, text, detail, step: open.id }
}

const startOf = ({ content }: SeriesRecord) =>
  content.scheduledAt ? Date.parse(content.scheduledAt) : Number.POSITIVE_INFINITY

/**
 * The games of a tournament as a board: a match after the other in the order they were played, each game with what is
 * there and what lacks of every part, and the numbers the score counts but nobody recorded. A match still to be played
 * has nothing to record and is left out.
 */
export function recordingBoard({
  series,
  games,
  year,
  now,
  videosLost = false,
}: {
  series: readonly SeriesRecord[]
  games: readonly DocumentView<GameContent>[]
  /** The year of the tournament, where it is known; else each match follows its own. */
  year: number | null
  now: number
  /** The tournament's broadcasts are gone. */
  videosLost?: boolean
}): BoardMatch[] {
  const bySeries = new Map<string, DocumentView<GameContent>[]>()
  for (const game of games) {
    const rows = bySeries.get(game.content.seriesId)
    if (rows) rows.push(game)
    else bySeries.set(game.content.seriesId, [game])
  }
  return [...series]
    .sort((a, b) => startOf(a) - startOf(b) || a.id.localeCompare(b.id))
    .flatMap((record) => {
      const own = (bySeries.get(record.id) ?? []).sort((a, b) => a.content.number - b.content.number)
      const { content } = record
      if (!own.length && !content.result && startOf(record) > now) return []
      const rules = year ?? recordingYear(null, content)
      const banLimit = bansPerSide(rules, own)
      const excused = videoExcused(content, rules, videosLost)
      const rows = own.map((entry) => boardGame(content, entry, rules, excused, banLimit))
      const missing = missingGameNumbers(content, own)
      return rows.length || missing.length ? [{ record, games: rows, missing }] : []
    })
}

function boardGame(
  series: SeriesContent,
  entry: DocumentView<GameContent>,
  year: number | null,
  excused: boolean,
  banLimit: number,
): BoardGame {
  const progress = recordingProgress(entry, year, excused, banLimit)
  const need = progress.steps.find((step) => step.required && step.status !== "done") ?? null
  return {
    id: entry.id,
    number: entry.content.number,
    winner: gameWinner(series, entry.content),
    state: progress.state,
    complete: !need,
    need,
    cells: Object.fromEntries(BOARD_PARTS.map((part) => [part, cellOf(part, progress.steps)])) as Record<
      BoardPart,
      BoardCell
    >,
  }
}

export const lacksPart = (game: BoardGame, part: BoardPart) => {
  const { status } = game.cells[part]
  return status === "partial" || status === "todo"
}

export function gamePasses(game: BoardGame, filter: BoardFilter): boolean {
  switch (filter) {
    case "ALL":
      return true
    case "MISSING":
      return !game.complete
    case "READY":
      return game.state === "ready"
    case "CHANGED":
      return game.state === "changed"
    default:
      return lacksPart(game, filter)
  }
}

/** The matches with the games a filter leaves; a match it leaves nothing of goes. */
export function narrowBoard(board: readonly BoardMatch[], filter: BoardFilter, teamId?: string): BoardMatch[] {
  return board.flatMap((match) => {
    const { teamAId, teamBId } = match.record.content
    if (teamId && teamAId !== teamId && teamBId !== teamId) return []
    const games = match.games.filter((game) => gamePasses(game, filter))
    const missing = filter === "ALL" || filter === "MISSING" ? match.missing : []
    return games.length || missing.length ? [{ ...match, games, missing }] : []
  })
}

export type BoardTotals = {
  games: number
  complete: number
  /** Numbers the scores count but nobody recorded. */
  absent: number
  filters: Record<(typeof BOARD_STATES)[number], number>
  /** How many games have a part, of those that record it. */
  parts: Record<BoardPart, { done: number; total: number }>
}

export function boardTotals(board: readonly BoardMatch[]): BoardTotals {
  const games = board.flatMap((match) => match.games)
  const absent = board.reduce((sum, match) => sum + match.missing.length, 0)
  const passing = (filter: BoardFilter) => games.filter((game) => gamePasses(game, filter)).length
  return {
    games: games.length,
    complete: games.filter((game) => game.complete).length,
    absent,
    filters: { MISSING: passing("MISSING") + absent, READY: passing("READY"), CHANGED: passing("CHANGED") },
    parts: Object.fromEntries(
      BOARD_PARTS.map((part) => {
        const total = games.filter((game) => game.cells[part].status !== "skipped").length
        return [part, { done: total - games.filter((game) => lacksPart(game, part)).length, total }]
      }),
    ) as BoardTotals["parts"],
  }
}

/** A game to open for recording: a game nobody recorded yet has no id. */
export type BoardPlace = { record: SeriesRecord; gameId: string | null; number: number; step: string | null }

const placeIn = (record: SeriesRecord, game: BoardGame, part: BoardPart | null): BoardPlace => ({
  record,
  gameId: game.id,
  number: game.number,
  step: part ? game.cells[part].step : (game.need?.id ?? null),
})

/**
 * The next game to record after a game of a match, or the first of all without one: one that lacks a part, or where no
 * part is named, anything a complete record needs. After the last match it starts over; null when nothing is left.
 */
export function nextPlace(
  board: readonly BoardMatch[],
  part: BoardPart | null,
  after?: { seriesId: string; number: number },
): BoardPlace | null {
  const places = board.flatMap(({ record, games, missing }) =>
    [
      ...games
        .filter((game) => (part ? lacksPart(game, part) : !game.complete))
        .map((game) => placeIn(record, game, part)),
      ...(part ? [] : missing.map((number): BoardPlace => ({ record, gameId: null, number, step: null }))),
    ].sort((a, b) => a.number - b.number),
  )
  if (!after) return places[0] ?? null
  const order = new Map(board.map(({ record }, index) => [record.id, index]))
  const here = order.get(after.seriesId) ?? -1
  const isAfter = (place: BoardPlace) => {
    const at = order.get(place.record.id)!
    return at > here || (at === here && place.number > after.number)
  }
  const isHere = (place: BoardPlace) => place.record.id === after.seriesId && place.number === after.number
  return places.find(isAfter) ?? places.find((place) => !isHere(place)) ?? null
}
