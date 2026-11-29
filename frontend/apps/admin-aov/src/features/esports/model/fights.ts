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

/** The lives each team took, the team that came out ahead first, as "4–0"; null when none were counted. */
export function fightScore(fight: Pick<Fight, "favoured" | "blueKills" | "redKills">): string | null {
  const { blueKills: blue, redKills: red } = fight
  if (blue == null && red == null) return null
  const [first, second] = fight.favoured === "RED" ? [red, blue] : [blue, red]
  return `${first ?? 0}–${second ?? 0}`
}

/** A count of lives one step up or down: an unknown count goes up to one, and below none it is unknown again. */
export function stepKills(count: number | null | undefined, step: 1 | -1): number | null {
  if (step === 1) return Math.min(MAX_FIGHT_KILLS, (count ?? 0) + 1)
  return count == null || count === 0 ? null : count - 1
}
