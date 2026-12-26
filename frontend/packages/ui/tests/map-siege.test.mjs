import assert from "node:assert/strict"
import { test } from "node:test"
import { besiegedOf, mend, wear } from "../src/lib/map-siege.ts"
import { waveLanes } from "../src/lib/map-waves.ts"
import { content } from "./fixtures/lanes-map.mjs"

const lanes = waveLanes(content)
const base = lanes[0].bases.RED
const outer = lanes[1].towers.RED[0]

/** Lanes at a time of the match that have taken this much from a building, each with its last blow then. */
const taken = (building, seconds, blows) =>
  new Map(
    blows.map(([lane, share, at]) => {
      const worn = new Map()
      wear(worn, building, share, at)
      return [lane, { time: seconds, BLUE: [], RED: [], worn }]
    }),
  )
const left = (march, { ref }) =>
  besiegedOf({ lanes, fallen: new Set() }, march).find(({ tower }) => tower.ref === ref)?.left ?? 1
const near = (value, wanted) => assert.ok(Math.abs(value - wanted) < 1e-9, `${value} is not ${wanted}`)

test("a base wins nothing back for a while after the last blow", () => {
  const march = taken(base, 607, [["top", 0.5, 600]])
  mend(lanes, march, 607)
  near(left(march, base), 0.5)
})

test("a base that is left alone wins back 36 of its 9000 lives a second", () => {
  const march = taken(base, 618, [["top", 0.5, 600]])
  mend(lanes, march, 618)
  near(left(march, base), 0.5 + (10 * 36) / 9000)
})

test("a base wins as much back in many short moments as in a long one", () => {
  const march = taken(base, 600, [["top", 0.5, 600]])
  for (let seconds = 600.25; seconds <= 618; seconds += 0.25) {
    const before = new Map([...march].map(([lane, state]) => [lane, { ...state }]))
    for (const state of march.values()) state.time = seconds
    mend(lanes, march, seconds, before)
  }
  near(left(march, base), 0.54)
})

test("a base under attack in one lane wins nothing back of what another took", () => {
  const blows = [
    ["top", 0.2, 500],
    ["mid", 0.1, 599],
  ]
  const march = taken(base, 600, blows)
  mend(lanes, march, 600)
  near(left(march, base), 0.7)
})

test("a base that has won everything back is not in a siege any more", () => {
  const march = taken(base, 700, [["top", 0.01, 600]])
  mend(lanes, march, 700)
  assert.deepEqual(besiegedOf({ lanes, fallen: new Set() }, march), [])
})

test("a tower wins nothing back, however long it is left alone", () => {
  const march = taken(outer, 900, [["mid", 0.5, 600]])
  mend(lanes, march, 900)
  near(left(march, outer), 0.5)
})
