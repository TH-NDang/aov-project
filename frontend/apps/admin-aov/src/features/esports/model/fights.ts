import type { Fight, GameContent, Side } from "@aov/community-contracts"
import type { ObjectiveEvent, TimelineEvent } from "./timeline"

/** What the service takes of one fight: ten minutes at most and thirty lives a team. */
export const MAX_FIGHT_SECONDS = 600
export const MAX_FIGHT_KILLS = 30

/** The team that came out ahead, or an even trade. */
export type FightSide = Side | "EVEN"

export const sortFights = (fights: readonly Fight[]) =>
  [...fights].sort((a, b) => a.fromSeconds - b.fromSeconds || a.toSeconds - b.toSeconds || a.id.localeCompare(b.id))

export const readFights = (content: GameContent): Fight[] => sortFights(content.timeline?.fights ?? [])

/** The game with these fights; its moments and pauses stay as they are. */
export function writeFights(content: GameContent, fights: readonly Fight[]): GameContent {
  return {
    ...content,
    timeline: {
      pauses: content.timeline?.pauses ?? [],
      events: content.timeline?.events ?? [],
      fights: sortFights(fights),
    },
  }
}

/** The game with one fight taken out and another put in, each found by its id. */
export function replaceFight(content: GameContent, out: Fight | null, into: Fight | null): GameContent {
  const rest = readFights(content).filter((fight) => fight.id !== out?.id && fight.id !== into?.id)
  return writeFights(content, into ? [...rest, into] : rest)
}

export function newFightId() {
  return `fight-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

/** The second lies inside the fight, both ends counted. */
export const during = (fight: Pick<Fight, "fromSeconds" | "toSeconds">, second: number) =>
  second >= fight.fromSeconds && second <= fight.toSeconds

/** What the fight won: the objectives taken while it lasted. */
export const objectivesIn = (fight: Pick<Fight, "fromSeconds" | "toSeconds">, events: readonly TimelineEvent[]) =>
  events.filter((event): event is ObjectiveEvent => event.kind === "OBJECTIVE" && during(fight, event.at))

/** One line of the list: a fight with its number and what it won, or an objective that no fight took. */
export type FightRow =
  | { kind: "fight"; fight: Fight; number: number; objectives: ObjectiveEvent[] }
  | { kind: "objective"; event: ObjectiveEvent }

/** Fights newest first, numbered in the order they began, with the objectives taken outside them in between. */
export function fightRows(fights: readonly Fight[], events: readonly TimelineEvent[]): FightRow[] {
  const sorted = sortFights(fights)
  const rows: { at: number; row: FightRow }[] = sorted.map((fight, index) => ({
    at: fight.fromSeconds,
    row: { kind: "fight", fight, number: index + 1, objectives: objectivesIn(fight, events) },
  }))
  for (const event of events)
    if (event.kind === "OBJECTIVE" && !sorted.some((fight) => during(fight, event.at)))
      rows.push({ at: event.at, row: { kind: "objective", event } })
  return rows.sort((a, b) => b.at - a.at).map(({ row }) => row)
}

export const fightSide = (fight: Pick<Fight, "favoured">): FightSide => fight.favoured ?? "EVEN"

/** Skills traded and nothing came of it: nobody died, no objective was taken, neither side came out ahead. */
export const isTrade = (fight: Pick<Fight, "favoured" | "blueKills" | "redKills">, objectives: readonly unknown[]) =>
  fight.favoured == null && fight.blueKills === 0 && fight.redKills === 0 && objectives.length === 0

/** The lives each team took, the team that came out ahead first, as "4–0"; null when none were counted. */
export function fightScore(fight: Pick<Fight, "favoured" | "blueKills" | "redKills">): string | null {
  const { blueKills: blue, redKills: red } = fight
  if (blue == null && red == null) return null
  const [first, second] = fight.favoured === "RED" ? [red, blue] : [blue, red]
  return `${first ?? 0}–${second ?? 0}`
}

/** Team kills on the broadcast's scoreboard, blue then red. */
export type Scoreboard = { blue: number; red: number }

/** The most team kills a scoreboard is taken to show. */
export const MAX_SCORE = 200

/** What the scoreboard showed when the fight ended, where it was read. */
export const scoreAtEnd = (fight: Pick<Fight, "blueScore" | "redScore">): Scoreboard | null =>
  fight.blueScore != null && fight.redScore != null ? { blue: fight.blueScore, red: fight.redScore } : null

/** What the scoreboard showed when the fight began: its end less the lives it took, where both are known. */
export function scoreAtStart(fight: Fight): Scoreboard | null {
  const end = scoreAtEnd(fight)
  if (!end || fight.blueKills == null || fight.redKills == null) return null
  return { blue: end.blue - fight.blueKills, red: end.red - fight.redKills }
}

/**
 * The scoreboard a fight beginning at `second` most likely starts from: as the last fight that began before it left it,
 * with that fight's number, or 0–0 when none did. Nothing when that fight's scoreboard was not read.
 */
export function scoreBefore(
  fights: readonly Fight[],
  second: number,
  except?: string,
): { score: Scoreboard; after: number | null } | null {
  const sorted = sortFights(fights)
  let index = -1
  sorted.forEach((fight, at) => {
    if (fight.id !== except && fight.fromSeconds < second) index = at
  })
  if (index < 0) return { score: { blue: 0, red: 0 }, after: null }
  const score = scoreAtEnd(sorted[index]!)
  return score ? { score, after: index + 1 } : null
}

/** The scoreboard a new fight most likely starts from: as the fight before it left it, or 0–0 at the start. */
export type ScoreBefore = ReturnType<typeof scoreBefore>

/**
 * The scoreboard when a fight began as typed, blue then red, read off the screen while the fight goes on so that
 * nobody has to remember it once it is over. `guess` says where it was filled in from while nobody changed it.
 */
export type StartBoard = { board: [string, string]; guess: string | null }

/** The teamfight going on: the video second it began and the scoreboard then. */
export type FightStart = StartBoard & { second: number }

/** The scoreboard a fight that begins now shows at first: the one it most likely starts from, or empty boxes. */
export function startBoard(before: ScoreBefore): StartBoard {
  if (!before) return { board: ["", ""], guess: null }
  const { score, after } = before
  return { board: [`${score.blue}`, `${score.red}`], guess: after === null ? "đầu ván" : `theo giao tranh ${after}` }
}

/** A scoreboard as typed: both teams' kills, nothing typed, or something that is not a count of both. */
export function readScoreboard(blue: string, red: string): Scoreboard | "blank" | "bad" {
  const [b, r] = [blue.trim(), red.trim()]
  if (!b && !r) return "blank"
  if (!/^\d{1,3}$/.test(b) || !/^\d{1,3}$/.test(r)) return "bad"
  const board = { blue: Number(b), red: Number(r) }
  return board.blue > MAX_SCORE || board.red > MAX_SCORE ? "bad" : board
}

/** The lives of a fight as read from the scoreboard at its two ends, and what stops them being read. */
export type Tally = {
  score: Scoreboard | null
  blueKills: number | null
  redKills: number | null
  problem: string | null
}

/**
 * The lives each team took, as the scoreboard grew from the start of the fight to its end. Without the end nothing is
 * counted but what was `kept` from before; without the start the end is kept to start the next fight from.
 */
export function tallyFight(
  start: Scoreboard | "blank" | "bad",
  end: Scoreboard | "blank" | "bad",
  kept: { blue: number | null; red: number | null } | null = null,
): Tally {
  const none = { score: null, blueKills: kept?.blue ?? null, redKills: kept?.red ?? null }
  if (end === "bad") return { ...none, problem: "Gõ đủ tỉ số của hai đội lúc kết thúc, mỗi bên tối đa 200." }
  if (start === "bad") return { ...none, problem: "Gõ đủ tỉ số của hai đội lúc bắt đầu, mỗi bên tối đa 200." }
  if (end === "blank") return { ...none, problem: null }
  if (start === "blank") return { score: end, blueKills: null, redKills: null, problem: null }
  const [blue, red] = [end.blue - start.blue, end.red - start.red]
  if (blue < 0 || red < 0)
    return { score: end, blueKills: null, redKills: null, problem: "Tỉ số lúc kết thúc nhỏ hơn lúc bắt đầu." }
  if (blue > MAX_FIGHT_KILLS || red > MAX_FIGHT_KILLS)
    return { score: end, blueKills: null, redKills: null, problem: "Một giao tranh tối đa 30 mạng mỗi đội." }
  return { score: end, blueKills: blue, redKills: red, problem: null }
}
