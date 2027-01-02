import type { Fight, GameContent, Side, TimelineEvent } from "@aov/community-contracts"

/** A teamfight of a game as its page tells it. */
export type FightRow = {
  kind: "FIGHT"
  fight: Fight
  /** Its place among the fights of the game, in the order they began. */
  number: number
  /** The side that came out ahead; null for an even fight. */
  ahead: Side | null
  /** Skills traded and nothing came of it: nobody died, nothing was taken, neither side came out ahead. */
  trade: boolean
  /** The objectives taken while it lasted, both ends counted. */
  objectives: TimelineEvent[]
  /** The lives each side took in it, where they were counted. */
  lives: Record<Side, number> | null
  /** The kills of each side on the broadcast's scoreboard when it ended, where they were read. */
  board: Record<Side, number> | null
}

/** A moment outside every fight: an objective no fight took, or a note of a game recorded before fights were. */
export type MomentRow = { kind: "MOMENT"; event: TimelineEvent; side: Side | null }

export type StoryRow = FightRow | MomentRow

export type FightStory = { rows: StoryRow[]; fights: number; highlights: number }

const inside = (fight: Pick<Fight, "fromSeconds" | "toSeconds">, second: number) =>
  second >= fight.fromSeconds && second <= fight.toSeconds

/**
 * The moments of a game that are told, in time order: the objectives, by the team that took each, and the notes. Kills
 * written down one by one before fights were recorded are not: a game tells how its fights went, never who took a life.
 */
export function toldEvents(content: Pick<GameContent, "timeline">): TimelineEvent[] {
  return (content.timeline?.events ?? [])
    .filter((event) => event.kind !== "KILL")
    .sort((a, b) => a.atSeconds - b.atSeconds)
}

/**
 * How a game went, from its start to its end: each fight where it began, with what it took, and every other moment
 * that is told where it happened. Fights are numbered in the order they began.
 */
export function fightStory(content: Pick<GameContent, "timeline">): FightStory {
  const fights = [...(content.timeline?.fights ?? [])].sort(
    (a, b) => a.fromSeconds - b.fromSeconds || a.toSeconds - b.toSeconds || a.id.localeCompare(b.id),
  )
  const events = toldEvents(content)
  const timed: { at: number; row: StoryRow }[] = fights.map((fight, index) => {
    const objectives = events.filter((event) => event.kind === "OBJECTIVE" && inside(fight, event.atSeconds))
    const { blueKills: blue, redKills: red, blueScore, redScore } = fight
    return {
      at: fight.fromSeconds,
      row: {
        kind: "FIGHT",
        fight,
        number: index + 1,
        ahead: fight.favoured ?? null,
        trade: fight.favoured == null && blue === 0 && red === 0 && objectives.length === 0,
        objectives,
        lives: blue == null && red == null ? null : { BLUE: blue ?? 0, RED: red ?? 0 },
        board: blueScore != null && redScore != null ? { BLUE: blueScore, RED: redScore } : null,
      },
    }
  })
  for (const event of events) {
    if (event.kind === "OBJECTIVE" && fights.some((fight) => inside(fight, event.atSeconds))) continue
    timed.push({ at: event.atSeconds, row: { kind: "MOMENT", event, side: event.side ?? null } })
  }
  // A fight comes before a moment of the same second: whatever happened then happened in it.
  const rows = timed.sort((a, b) => a.at - b.at).map(({ row }) => row)
  return { rows, fights: fights.length, highlights: fights.filter((fight) => fight.highlight).length }
}

/** The second a fight is watched from: a little before it began, so its opening is seen. */
export const fightAt = (fight: Pick<Fight, "fromSeconds">) => Math.max(0, fight.fromSeconds - 5)

/** How a fight went for the side that came out ahead: won where it took more lives, else ahead by what came of it. */
export const aheadWords = (lives: readonly [own: number, other: number] | null): readonly [string, string] =>
  lives && lives[0] > lives[1] ? ["thắng", "won"] : ["có lợi", "came out ahead"]
/** What a fight is called that left neither side ahead. */
export const EVEN_WORDS = ["Hòa", "Even"] as const
