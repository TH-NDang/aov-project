import assert from "node:assert/strict"
import { test } from "node:test"
import { standingAt } from "../src/lib/battle-map.ts"
import { comeBy, hasCome } from "../src/lib/map-presence.ts"
import {
  contested,
  departures,
  farthest,
  frontOf,
  guardOf,
  guards,
  meetings,
  pressTower,
  strongest,
  towerOf,
  walked,
  waveLanes,
  waveOf,
} from "../src/lib/map-waves.ts"
import { content, lanesLost, object } from "./fixtures/lanes-map.mjs"

const lanes = waveLanes(content)
const [top, mid] = lanes
const standing = new Set()

test("a lane knows its towers from the front one back to the base", () => {
  assert.deepEqual(
    top.towers.BLUE.map(({ ref }) => ref),
    ["outer.blue-top", "inner.blue-top"],
  )
  assert.deepEqual(
    mid.towers.RED.map(({ ref }) => ref),
    ["outer.red-mid", "inner.red-mid"],
  )
})

test("only a tower that guards a lane can be broken", () => {
  assert.equal(towerOf(lanes, "outer.blue-mid").side, "BLUE")
  assert.equal(towerOf(lanes, "outer"), null)
  assert.equal(towerOf(lanes, "base.red"), null)
})

test("breaking a tower breaks those before it, and raising it raises those behind it", () => {
  const broken = pressTower(lanes, standing, "inner.red-mid")
  assert.deepEqual([...broken].sort(), ["inner.red-mid", "outer.red-mid"])
  assert.deepEqual([...pressTower(lanes, broken, "outer.red-mid")], [])
  assert.deepEqual([...pressTower(lanes, broken, "inner.red-mid")], ["outer.red-mid"])
})

test("waves set out every 33 seconds from 0:10, and every 30 from the first one after 4:00", () => {
  assert.deepEqual(departures(content, 9, 5), [])
  assert.deepEqual(departures(content, 80, 5), [76, 43, 10])
  assert.deepEqual(departures(content, 275, 4), [271, 241, 208, 175])
})

test("a wave has two shooters at first, and from 4:00 one of them gives way to a crossbow", () => {
  const codes = (seconds) => waveOf(lanes, top, "BLUE", seconds, standing).map(({ code, count }) => `${count} ${code}`)
  assert.deepEqual(codes(10), ["1 linh-can-chien", "2 linh-danh-xa"])
  assert.deepEqual(codes(240), ["1 linh-can-chien", "1 linh-danh-xa", "1 no-cong-thanh"])
  assert.deepEqual(codes(480), ["1 linh-can-chien", "1 linh-danh-xa", "1 phao-cong-thanh"])
})

test("each lane a side has lost brings the other side one super minion a wave there", () => {
  assert.deepEqual(strongest(lanes, "BLUE", 600, standing), { common: 0, enhanced: 0 })
  assert.deepEqual(strongest(lanes, "BLUE", 600, lanesLost(lanes, "RED", 1)), { common: 1, enhanced: 0 })
  assert.deepEqual(strongest(lanes, "BLUE", 600, lanesLost(lanes, "RED", 2)), { common: 2, enhanced: 0 })
  assert.deepEqual(strongest(lanes, "RED", 600, lanesLost(lanes, "RED", 2)), { common: 0, enhanced: 0 })
})

test("a super minion takes the place of the one that breaks towers", () => {
  const codes = waveOf(lanes, top, "BLUE", 600, lanesLost(lanes, "RED", 1)).map(({ code }) => code)
  assert.deepEqual(codes, ["linh-sieu-cap", "linh-can-chien", "linh-danh-xa"])
})

test("with all three lanes lost the middle one gets the enhanced super minion", () => {
  assert.deepEqual(strongest(lanes, "BLUE", 600, lanesLost(lanes, "RED", 3)), { common: 2, enhanced: 1 })
  assert.equal(waveOf(lanes, mid, "BLUE", 600, lanesLost(lanes, "RED", 3))[0].code, "linh-sieu-cap-cuong-hoa")
})

test("the outer tower alone brings nothing stronger", () => {
  const fallen = pressTower(lanes, standing, "outer.red-top")
  assert.deepEqual(strongest(lanes, "BLUE", 600, fallen), { common: 0, enhanced: 0 })
})

test("two even sides meet half way down the lane", () => {
  assert.deepEqual(frontOf(mid, standing), { at: mid.length / 2, ahead: null, tower: null })
  const [first] = meetings(lanes, standing)
  assert.deepEqual([first.x, first.y], [4, 4])
})

test("a side with super minions holds the other where its last tower stood, unless both have them", () => {
  const lost = lanesLost(lanes, "RED", 3)
  const { at, ahead } = frontOf(mid, lost)
  assert.equal(ahead, "BLUE")
  assert.equal(at, mid.towers.RED.at(-1).at)
  assert.equal(frontOf(mid, new Set([...lost, ...lanesLost(lanes, "BLUE", 3)])).ahead, null)
})

test("soldiers whose enemies are cleared walk on to the first tower that still stands", () => {
  const blue = new Map([["top", "BLUE"]])
  assert.equal(frontOf(top, standing, blue).tower.ref, "outer.red-top")
  const fallen = pressTower(lanes, standing, "outer.red-top")
  assert.equal(frontOf(top, fallen, blue).tower.ref, "inner.red-top")
  assert.ok(frontOf(top, fallen, blue).at > frontOf(top, standing, blue).at)
})

test("with no tower left they come to the base at the end of the lane", () => {
  const { at, tower } = frontOf(top, lanesLost(lanes, "RED", 1), new Map([["top", "BLUE"]]))
  assert.equal(tower, null)
  assert.equal(at, top.length)
})

test("a side that clears super minions pushes back although it has lost every tower of the lane", () => {
  const { at, ahead } = frontOf(top, lanesLost(lanes, "RED", 1), new Map([["top", "RED"]]))
  assert.equal(ahead, "RED")
  assert.equal(at, top.towers.BLUE[0].at)
})

test("a tower covers the stretch of its lane within its reach, round a corner too", () => {
  const [tower] = mid.towers.RED
  const [from, to] = tower.covers
  assert.ok(Math.abs(tower.at - from - tower.reach) < 0.2 && Math.abs(to - tower.at - tower.reach) < 0.2)
  const near = { ...content.objects[1], positions: [{ key: "corner", side: "BLUE", x: 6, y: 6 }] }
  const [bent] = waveLanes({ ...content, objects: [near] })[0].towers.BLUE
  assert.ok(bent.covers[1] - bent.covers[0] > 2 * 7)
})

test("the front tower that stands guards a lane, then those behind it, then the base for every lane at once", () => {
  assert.equal(guardOf(mid, "RED", standing).ref, "outer.red-mid")
  assert.equal(guardOf(mid, "RED", pressTower(lanes, standing, "outer.red-mid")).ref, "inner.red-mid")
  assert.equal(guards(lanes, standing).length, 6)
  const lost = lanesLost(lanes, "RED", 3)
  assert.deepEqual(
    guards(lanes, lost).flatMap(({ side, ref }) => (side === "RED" ? [ref] : [])),
    ["base.red"],
  )
})

test("even waves meet out of reach of every tower, and a wave that walks on comes into it", () => {
  assert.ok(meetings(lanes, standing).every(({ covered }) => !covered))
  const cleared = meetings(lanes, standing, new Map([["mid", "BLUE"]]))
  assert.deepEqual(
    cleared.map(({ covered }) => covered),
    [false, true, false],
  )
})

test("a clearer in one lane changes nothing in the others", () => {
  assert.deepEqual(frontOf(mid, standing, new Map([["top", "BLUE"]])), frontOf(mid, standing))
})

test("the stretch where soldiers can meet grows with every tower that falls", () => {
  const long = (fallen) => farthest(top, "BLUE", fallen).at - farthest(top, "RED", fallen).at
  assert.ok(long(pressTower(lanes, standing, "outer.red-top")) > long(standing))
  const line = contested(mid, standing)
  assert.ok(Math.abs(line[0].x - 40) < 1 && Math.abs(line.at(-1).x - 60) < 1)
})

test("a wave walks as far in two parts as in one, across the times it gets faster", () => {
  assert.ok(Math.abs(walked(mid, 200, 500) - walked(mid, 200, 300) - walked(mid, 300, 500)) < 1e-9)
})

test("the soldiers of the middle lane take less time to its middle than those of a side lane, above all from minute 12", () => {
  const half = (lane, seconds) => lane.length / 2 / walked(lane, seconds, seconds + 1)
  assert.ok(half(mid, 600) < half(top, 600))
  assert.ok(half(top, 780) - half(mid, 780) > half(top, 600) - half(mid, 600))
})

test("before the last tower of a long lane a wave meets the enemy's next one, unless its soldiers are fast", () => {
  const long = {
    ...top,
    middle: true,
    towers: { ...top.towers, RED: [{ ...top.towers.RED[0], at: top.length * 0.92 }] },
  }
  const front = (lane, seconds) => frontOf(lane, standing, new Map([["top", "BLUE"]]), seconds)
  assert.ok(front(long, 600).short && front(long, 600).at < long.length * 0.9)
  assert.ok(!front(long, 780).short && front(long, 780).at === long.length * 0.92)
  assert.ok(front({ ...long, middle: false }, 780).short)
})

test("a thing stands from its first second until it leaves for good, and an eye once its side has lost the front tower of the middle", () => {
  const camp = { object: object("camp", { category: "MONSTER", firstSpawn: { seconds: 30 } }), spot: { x: 1, y: 1 } }
  assert.equal(hasCome(camp, 29, lanes, standing), false)
  assert.equal(hasCome(camp, 30, lanes, standing), true)
  const gate = { ...camp, object: object("gate", { firstSpawn: { seconds: 60 }, leaves: { seconds: 480 } }) }
  assert.deepEqual(
    [59, 60, 479, 480].map((seconds) => hasCome(gate, seconds, lanes, standing)),
    [false, true, true, false],
  )
  const eye = { object: object("eye", { category: "MECHANIC", glyph: "EYE" }), spot: { x: 1, y: 1, side: "RED" } }
  assert.equal(hasCome(eye, 900, lanes, standing), false)
  assert.equal(hasCome(eye, 900, lanes, new Set(["outer.blue-mid"])), false)
  assert.equal(hasCome(eye, 0, lanes, new Set(["outer.red-mid"])), true)
})

test("a pit is empty until its first monster has come", () => {
  const pit = object("caesar", { category: "EPIC", firstSpawn: { seconds: 120 }, positions: [{ x: 33, y: 28 }] })
  const map = { ...content, objects: [pit] }
  assert.equal(comeBy(standingAt(map, 0), 0).length, 0)
  assert.equal(comeBy(standingAt(map, 120), 120).length, 1)
})
