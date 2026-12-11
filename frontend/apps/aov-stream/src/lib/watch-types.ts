import type { DraftKind, ObjectiveKind, PublishedGame, Selection, Side, VodPause } from "@aov/community-contracts"

/** The first and the second team of a series, whatever side of the map they play. */
export type WatchTeam = "A" | "B"
export type WatchLength = "quick" | "games" | "whole" | "all"
export type KeptLength = Exclude<WatchLength, "quick">
/** What a moment or a count is: an objective, a note, or the lives the fights of a game took (KILL). */
export type MomentKind = ObjectiveKind | "KILL" | "NOTE"

export type WatchMoment = {
  /** Second of the game, and of its video where the clock is known. */
  at: number
  second: number | null
  side: Side | null
  team: WatchTeam | null
  kind: MomentKind
  count: number
  title: string | null
}
/**
 * A teamfight of a game: the team that came out ahead (null for an even one), the lives each team took and the kills on
 * the board when it ended, where those were read, and the objectives taken while it lasted. `second` and `until` are
 * where it begins and ends in its video, where the clock is known.
 */
export type WatchFight = {
  number: number
  from: number
  to: number
  second: number | null
  until: number | null
  team: WatchTeam | null
  trade: boolean
  lives: Score | null
  board: Score | null
  place: string | null
  highlight: boolean
  /** What was taken while it lasted, by kind and team, with the second of the game the first of each was taken at. */
  taken: { kind: MomentKind; count: number; team: WatchTeam | null; at: number }[]
}
/** A pause of the broadcast a team called: the second of the game the clock held at, and how long it stood. */
export type WatchPause = { at: number; seconds: number; team: WatchTeam }
/** A turn of the draft. It holds no second of the video: only the start of a draft and its lock are timed. */
export type WatchTurn = {
  order: number
  kind: DraftKind
  side: Side
  team: WatchTeam
  hero: Selection | null
}
/** A stretch of video that tells the match; `at` is where it begins in the story. */
export type StoryPart = {
  kind: "DRAFT" | "PLAY" | "GAME"
  from: number
  to: number
  at: number
  seconds: number
  after: "WAIT" | "PAUSE" | "BREAK" | null
}
export type Chapter = {
  index: number
  number: number
  game: PublishedGame
  video: string | null
  timing: "CLOCK" | "LINK" | "NONE"
  /** The second its link names, 0 without one. */
  link: number
  zero: number | null
  length: number | null
  pauses: VodPause[]
  draftStart: number | null
  lock: number | null
  end: number | null
  parts: StoryPart[]
  from: number | null
  to: number | null
  seconds: number
  /** Where a game without a time stands in its video; open at the end without `to`. */
  span: { from: number; to: number | null } | null
  moments: WatchMoment[]
  /** Its teamfights in the order they began; what each took is among the moments too. */
  fights: WatchFight[]
  turns: WatchTurn[]
  sides: Record<WatchTeam, Side | null>
  winner: WatchTeam | null
}
export type TimedChapter = Chapter & {
  timing: "CLOCK"
  video: string
  zero: number
  length: number
  end: number
  from: number
  to: number
}
export const timed = (chapter: Chapter | null | undefined): chapter is TimedChapter => chapter?.timing === "CLOCK"

export type Story = {
  level: "TIMED" | "LINKED" | "PLAIN" | "NONE"
  chapters: Chapter[]
  seconds: number
  bestOf: number
  teams: [a: string, b: string] | null
  videos: string[]
}

type At<State extends string, C, Clock, Left> = {
  state: State
  chapter: C
  next: Chapter | null
  clock: Clock
  left: Left
  over: boolean
}
export type Place =
  | At<"UNKNOWN", null, null, null>
  | At<"BEFORE", null, null, number>
  | At<"DRAFT" | "WAIT", TimedChapter, null, number>
  | At<"PLAY", TimedChapter, number, null>
  | At<"PAUSE", TimedChapter, number, number>
  | At<"BREAK" | "AFTER", Chapter, number | null, number | null>
  | At<"GAME" | "SPAN", Chapter, null, number | null>
export type Score = Record<WatchTeam, number>

/** A stretch a length plays. `lead` counts down before its end; `hold` goes on into an untimed game instead. */
export type Piece = { chapter: number; video: string; from: number; to: number; lead: number; hold: boolean }
export type Cut = { pieces: Piece[]; seconds: number; offered: boolean }
export type Cuts = { quick: Cut; games: Cut; whole: Cut; missing: number[] }
export type WatchCount = { seconds: number; of: number; until: number; next: Piece }

/** A place of a video; `game` is the number of the game an address named. */
export type WatchTarget = { video: string; second: number; game?: number }

export type WatchSide = {
  id: string | null
  name: string
  shortName: string | null
  logoUrl: string | null
  logoDarkUrl: string | null
}
/** A match that can be watched. */
export type WatchMatch = {
  seriesId: string
  /** The address of its page. */
  href: string
  teams: Record<WatchTeam, WatchSide>
  story: Story
  cuts: Cuts
  /** What each team had won before the first game that is published. */
  before: Score
  /** On now, and whether the recorded result says that it is over. */
  live: boolean
  finished: boolean
}

export type MomentRow = {
  from: number
  to: number
  team: WatchTeam | null
  title: string | null
  taken: { kind: MomentKind; count: number }[]
  second: number | null
  /** The fight the row tells, with what it took. */
  fight?: WatchFight
}
export type BarCell = {
  chapter: Chapter
  left: number
  width: number
  /** Pixels a mark takes on it. */
  mark: number
  parts: { part: StoryPart; left: number; width: number }[]
  chip: boolean
  blank: boolean
}
export type Bar = { cells: BarCell[]; width: number; unit: number; folded: boolean }
export type BarMark = {
  x: number
  team: WatchTeam | null
  kind: MomentKind | "PAUSE"
  height: number
  at: number
  second: number
  moment?: WatchMoment
  /** The fight the mark stands for. */
  fight?: WatchFight
  /** The pause the mark stands for. */
  pause?: WatchPause
}
export type BarRead = { cell: BarCell; part: StoryPart | null; second: number | null; mark: BarMark | null; x: number }

/**
 * What stands under the video: the story of the match, its games as tabs, or nothing (NONE). CHAT has nothing under the
 * video either, and the chat of the live broadcast where the companion stands (ADR-046).
 */
export type RoomBar = "STORY" | "TABS" | "NONE" | "CHAT"
export type RoomShape = {
  shape: "side" | "turned" | "stack" | "bare"
  phone: boolean
  bar: number
  /** The height of the line that says what match it is. */
  top: number
  video: { width: number; height: number }
  companion: number
  density: "roomy" | "short" | "mid" | "tight"
}
