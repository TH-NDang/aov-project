import assert from "node:assert/strict"
import { test } from "node:test"
import type { PlannedMatch } from "@aov/community-contracts"
import { legStops } from "../src/lib/leg-stops.ts"

const STAGE = { code: "RR", format: "ROUND_ROBIN", legs: 1 } as const

/** A match of the league between two teams, every one numbered round 1 as imports do. */
const meet = (key: string, a: string, b: string, day: number): PlannedMatch => ({
  key,
  stageCode: "RR",
  round: 1,
  label: key,
  bestOf: 3,
  scheduledAt: `2026-11-${String(day).padStart(2, "0")}T05:00:00Z`,
  a: { type: "TEAM", teamId: a },
  b: { type: "TEAM", teamId: b },
})

/** Three teams meeting twice, one match a day. */
const matches = [
  meet("m1", "a", "b", 1),
  meet("m2", "a", "c", 2),
  meet("m3", "b", "c", 3),
  meet("m4", "b", "a", 4),
  meet("m5", "c", "a", 5),
  meet("m6", "c", "b", 6),
]
const step = (keys: string[], open = false) => ({ matches: keys, open })

test("a league whose pairs meet twice ends its first leg at the step of the last first meeting", () => {
  const steps = [step(["m1"]), step(["m2"]), step(["m3"]), step(["m4"]), step(["m5"]), step(["m6"])]

  assert.deepEqual(legStops(STAGE, matches, steps), [
    { leg: 1, count: 2, first: 0, last: 2, complete: true },
    { leg: 2, count: 2, first: 3, last: 5, complete: true },
  ])
})

test("a leg still being played is not complete", () => {
  const steps = [step(["m1"]), step(["m2"]), step(["m3"]), step(["m4", "m5"], true)]

  const stops = legStops(STAGE, matches, steps)
  assert.deepEqual(
    stops.map(({ leg, complete }) => [leg, complete]),
    [
      [1, true],
      [2, false],
    ],
  )
})

test("no stops where a step mixes two legs, where only one leg has begun, or for one leg or another format", () => {
  assert.deepEqual(legStops(STAGE, matches, [step(["m1", "m2"]), step(["m3", "m4"]), step(["m5", "m6"])]), [])
  assert.deepEqual(legStops(STAGE, matches, [step(["m1"]), step(["m2"])]), [])
  assert.deepEqual(legStops(STAGE, matches.slice(0, 3), [step(["m1"]), step(["m2"]), step(["m3"])]), [])
  assert.deepEqual(legStops({ ...STAGE, format: "SWISS" }, matches, [step(["m1"]), step(["m4"])]), [])
})
