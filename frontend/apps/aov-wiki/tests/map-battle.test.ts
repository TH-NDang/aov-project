import assert from "node:assert/strict"
import { test } from "node:test"
import type { WaveLane } from "@aov/ui/lib/map-waves"
import { cleared, pressed, UNTOUCHED } from "../src/features/modes/map/use-battle.ts"

const tower = (ref: string) => ({ ref, at: 0, reach: 0, covers: [0, 0], x: 0, y: 0 })
const lane = {
  lane: { code: "mid", name: "mid", path: [] },
  length: 100,
  towers: { BLUE: [tower("outer.blue"), tower("inner.blue")], RED: [tower("outer.red"), tower("inner.red")] },
} as unknown as WaveLane

test("a tower that breaks leaves the soldiers where they are", () => {
  const broken = pressed(UNTOUCHED, [lane], "outer.red")
  assert.ok(broken.fallen.has("outer.red"))
  assert.equal(broken.round, UNTOUCHED.round)
})

test("a tower that is raised begins the waves anew, so nobody is left behind it", () => {
  const broken = pressed(UNTOUCHED, [lane], "outer.red")
  const raised = pressed(broken, [lane], "outer.red")
  assert.ok(!raised.fallen.has("outer.red"))
  assert.equal(raised.round, broken.round + 1)
})

test("a side clears the lanes it is given until nobody does, and the soldiers go on from where they are", () => {
  const pushing = cleared(UNTOUCHED, ["mid"], "BLUE")
  assert.equal(pushing.clearers.get("mid"), "BLUE")
  assert.equal(pushing.round, UNTOUCHED.round)
  assert.equal(cleared(pushing, ["mid"], null).clearers.size, 0)
})
