import assert from "node:assert/strict"
import { test } from "node:test"
import type { Fight, TimelineEvent } from "@aov/community-contracts"
import { fightAt, fightStory, type FightRow, type MomentRow } from "../src/lib/fight-story.ts"

const fight = (id: string, from: number, to: number, extra: Partial<Fight> = {}): Fight => ({
  id,
  fromSeconds: from,
  toSeconds: to,
  highlight: false,
  ...extra,
})
const objective = (id: string, at: number, side: "BLUE" | "RED", objective = "TURRET"): TimelineEvent =>
  ({ id, atSeconds: at, kind: "OBJECTIVE", objective, side }) as TimelineEvent

test("fights are told where they began, numbered in that order, with the objectives taken while they lasted", () => {
  const story = fightStory({
    timeline: {
      pauses: [],
      fights: [
        fight("late", 600, 640, { favoured: "RED", blueKills: 1, redKills: 4, blueScore: 6, redScore: 9 }),
        fight("early", 120, 135, { favoured: "BLUE", blueKills: 1, redKills: 0, highlight: true }),
      ],
      events: [
        objective("dragon", 134, "BLUE", "ABYSSAL_DRAGON"),
        objective("tower", 300, "RED"),
        objective("slayer", 640, "RED", "DARK_SLAYER"),
      ],
    },
  })
  assert.deepEqual(
    story.rows.map((row) => (row.kind === "FIGHT" ? `fight ${row.number}` : row.event.id)),
    ["fight 1", "tower", "fight 2"],
  )
  const [first, , second] = story.rows as [FightRow, MomentRow, FightRow]
  assert.deepEqual(
    first.objectives.map(({ id }) => id),
    ["dragon"],
  )
  assert.deepEqual(
    second.objectives.map(({ id }) => id),
    ["slayer"],
    "an objective at the second a fight ends is its own",
  )
  assert.equal(first.ahead, "BLUE")
  assert.deepEqual(second.lives, { BLUE: 1, RED: 4 })
  assert.deepEqual(second.board, { BLUE: 6, RED: 9 })
  assert.equal(first.board, null, "a scoreboard nobody read is not made up")
  assert.equal(story.fights, 2)
  assert.equal(story.highlights, 1)
})

test("an even fight where nobody died and nothing was taken is a trade of skills; one with lives is not", () => {
  const { rows } = fightStory({
    timeline: {
      pauses: [],
      fights: [
        fight("trade", 100, 110, { blueKills: 0, redKills: 0 }),
        fight("even", 200, 220, { blueKills: 1, redKills: 1 }),
        fight("uncounted", 300, 310),
      ],
      events: [],
    },
  })
  const fights = rows as FightRow[]
  assert.deepEqual(
    fights.map((row) => [row.trade, row.ahead]),
    [
      [true, null],
      [false, null],
      [false, null],
    ],
  )
  assert.equal(fights[2]!.lives, null, "lives nobody counted stay unknown")
})

test("a game recorded before fights tells its objectives and notes, and none of the kills written down one by one", () => {
  const { rows, fights } = fightStory({
    timeline: {
      pauses: [],
      events: [
        {
          id: "k2",
          atSeconds: 200,
          kind: "KILL",
          killer: { side: "RED", lane: "MID" },
          victim: { side: "BLUE", lane: "TOP" },
          assists: [{ side: "RED", lane: "JUNGLE" }],
        },
        {
          id: "t",
          atSeconds: 180,
          kind: "OBJECTIVE",
          objective: "TURRET",
          side: "RED",
          by: { side: "RED", lane: "MID" },
        },
        { id: "k1", atSeconds: 100, kind: "KILL", killer: { side: "BLUE", lane: "JUNGLE" } },
        { id: "n", atSeconds: 150, kind: "NOTE", title: "Đổi đường" },
      ],
    },
  })
  assert.equal(fights, 0)
  assert.deepEqual(
    (rows as MomentRow[]).map((row) => [row.event.id, row.side]),
    [
      ["n", null],
      ["t", "RED"],
    ],
  )
})

test("a fight is watched from a little before it began, never before the game", () => {
  assert.equal(fightAt({ fromSeconds: 391 }), 386)
  assert.equal(fightAt({ fromSeconds: 2 }), 0)
})
