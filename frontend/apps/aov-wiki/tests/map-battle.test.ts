import assert from "node:assert/strict"
import { test } from "node:test"
import type { LaneTower, WaveLane } from "@aov/ui/lib/map-waves"
import { brought, cleared, fallenBy, lostBy, pressed, UNTOUCHED } from "../src/features/modes/map/use-battle.ts"

const tower = (ref: string, side = "RED", glyph = "TOWER") => ({ ref, side, object: { glyph } }) as unknown as LaneTower
const [outer, inner, base] = [tower("outer.red"), tower("inner.red"), tower("base.red", "RED", "BASE")]
const lane = {
  lane: { code: "mid", name: "mid", path: [] },
  length: 100,
  towers: { BLUE: [tower("outer.blue", "BLUE"), tower("inner.blue", "BLUE")], RED: [outer, inner] },
} as unknown as WaveLane

test("a tower that breaks leaves the soldiers where they are", () => {
  const broken = pressed(UNTOUCHED, [lane], "outer.red", 500)
  assert.deepEqual([...fallenBy(broken, 0)], ["outer.red"])
  assert.equal(broken.round, UNTOUCHED.round)
})

test("a tower that is raised begins the waves anew, so nobody is left behind it", () => {
  const broken = pressed(UNTOUCHED, [lane], "outer.red", 500)
  const raised = pressed(broken, [lane], "outer.red", 500)
  assert.equal(fallenBy(raised, 500).size, 0)
  assert.equal(raised.round, broken.round + 1)
})

test("a side clears the lanes it is given until nobody does, and the soldiers go on from where they are", () => {
  const pushing = cleared(UNTOUCHED, ["mid"], "BLUE", 500)
  assert.equal(pushing.clearers.get("mid"), "BLUE")
  assert.equal(pushing.round, UNTOUCHED.round)
  assert.equal(cleared(pushing, ["mid"], null, 500).clearers.size, 0)
})

test("a tower that soldiers break is down from that time of the match on and stands before it", () => {
  const made = brought(UNTOUCHED, [outer], 520)
  assert.equal(fallenBy(made, 519).size, 0)
  assert.deepEqual([...fallenBy(made, 520)], ["outer.red"])
  assert.equal(made.round, UNTOUCHED.round)
})

test("a tower breaks once, however often it is told", () => {
  const made = brought(UNTOUCHED, [outer], 520)
  assert.equal(brought(made, [outer], 521), made)
})

test("a match played again from an earlier time knows nothing of what broke later", () => {
  const made = brought(brought(UNTOUCHED, [outer], 520), [inner], 560)
  const again = brought(made, [tower("outer.blue", "BLUE")], 540)
  assert.deepEqual([...fallenBy(again, 600)].sort(), ["outer.blue", "outer.red"])
})

test("a tower that soldiers broke can be raised again", () => {
  const made = brought(brought(UNTOUCHED, [outer], 520), [inner], 560)
  const raised = pressed(made, [lane], "inner.red", 570)
  assert.deepEqual([...fallenBy(raised, 600)], ["outer.red"])
  assert.equal(raised.round, made.round + 1)
})

test("a base that breaks ends the match, and it goes on once the reader changes something", () => {
  const over = brought(UNTOUCHED, [base], 700)
  assert.equal(lostBy(over, 699), null)
  assert.equal(lostBy(over, 700)?.base, "RED")
  assert.equal(fallenBy(over, 700).size, 0)
  const on = cleared(over, ["mid"], "RED", 710)
  assert.equal(lostBy(on, 710), null)
  assert.equal(on.round, over.round + 1)
})
