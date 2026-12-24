import assert from "node:assert/strict"
import { test } from "node:test"
import { standingAt } from "../src/lib/battle-map.ts"
import { comeBy, hasCome } from "../src/lib/map-presence.ts"
import {
  contested,
  departures,
  farthest,
  frontOf,
  isLaneTower,
  lanesLost,
  meetings,
  pressTower,
  soldiersAt,
  steadyTime,
  strongest,
  walked,
  waveLanes,
  waveOf,
} from "../src/lib/map-waves.ts"

const object = (code, more = {}) => ({
  code,
  name: code,
  category: "MINION",
  tags: [],
  sections: [],
  positions: [],
  ...more,
})
const tower = (code, spots) =>
  object(code, {
    category: "STRUCTURE",
    glyph: "TOWER",
    positions: spots.map(([key, side, x, y]) => ({ key, side, x, y })),
  })

/** A map of one side lane along the bottom and the right, one along the left and the top, and the middle. */
const content = {
  objects: [
    tower("inner", [
      ["blue-top", "BLUE", 5, 75],
      ["blue-mid", "BLUE", 20, 80],
      ["blue-low", "BLUE", 25, 95],
      ["red-top", "RED", 75, 5],
      ["red-mid", "RED", 80, 20],
      ["red-low", "RED", 95, 25],
    ]),
    tower("outer", [
      ["blue-top", "BLUE", 5, 30],
      ["blue-mid", "BLUE", 40, 60],
      ["blue-low", "BLUE", 70, 95],
      ["red-top", "RED", 30, 5],
      ["red-mid", "RED", 60, 40],
      ["red-low", "RED", 95, 70],
    ]),
    object("linh-can-chien", { firstSpawn: { seconds: 10 }, respawn: { seconds: 33 } }),
    object("linh-danh-xa", { family: "linh-can-chien" }),
    object("no-cong-thanh", { family: "linh-can-chien", firstSpawn: { seconds: 240 }, respawn: { seconds: 30 } }),
  ],
  lanes: [
    {
      code: "top",
      glyph: "TOP",
      positions: [],
      heroCodes: [],
      name: "Top",
      path: [
        { x: 4, y: 88 },
        { x: 4, y: 4 },
        { x: 88, y: 4 },
      ],
    },
    {
      code: "mid",
      glyph: "MID",
      positions: [],
      heroCodes: [],
      name: "Mid",
      path: [
        { x: 12, y: 88 },
        { x: 88, y: 12 },
      ],
    },
    {
      code: "low",
      glyph: "DRAGON",
      positions: [],
      heroCodes: [],
      name: "Low",
      path: [
        { x: 12, y: 96 },
        { x: 96, y: 96 },
        { x: 96, y: 12 },
      ],
    },
  ],
}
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
  assert.ok(isLaneTower(lanes, "outer.blue-mid"))
  assert.ok(!isLaneTower(lanes, "outer"))
  assert.ok(!isLaneTower(lanes, "caesar"))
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

test("with no tower left they come to the gate of the base", () => {
  const { at, tower } = frontOf(top, lanesLost(lanes, "RED", 1), new Map([["top", "BLUE"]]))
  assert.equal(tower, null)
  assert.ok(at > top.towers.RED.at(-1).at && at < top.length)
})

test("a side that clears super minions pushes back although it has lost every tower of the lane", () => {
  const { at, ahead } = frontOf(top, lanesLost(lanes, "RED", 1), new Map([["top", "RED"]]))
  assert.equal(ahead, "RED")
  assert.equal(at, top.towers.BLUE[0].at)
})

test("a clearer in one lane changes nothing in the others", () => {
  assert.deepEqual(frontOf(mid, standing, new Map([["top", "BLUE"]])), frontOf(mid, standing))
})

test("cleared soldiers fall within seconds and those behind the clearer live on", () => {
  const clearers = new Map([["mid", "BLUE"]])
  const there = (side) =>
    soldiersAt(content, [mid], 65, standing, clearers).filter((one) => one.side === side && one.fighting).length
  assert.equal(there("RED"), 0)
  assert.ok(there("BLUE") > 0)
})

test("the stretch where soldiers can meet grows with every tower that falls", () => {
  const long = (fallen) => farthest(top, "BLUE", fallen).at - farthest(top, "RED", fallen).at
  assert.ok(long(pressTower(lanes, standing, "outer.red-top")) > long(standing))
  const line = contested(mid, standing)
  assert.ok(Math.abs(line[0].x - 40) < 1 && Math.abs(line.at(-1).x - 60) < 1)
})

test("soldiers walk from their base to the front and stop there", () => {
  const blue = (seconds) =>
    soldiersAt(content, [mid], seconds, standing).filter(
      ({ side, code }) => side === "BLUE" && code === "linh-can-chien",
    )
  assert.deepEqual(soldiersAt(content, lanes, 9, standing), [])
  const [early] = blue(15)
  const [later] = blue(20)
  assert.ok(later.stride > early.stride)
  assert.equal(early.fighting, false)
  const arrived = blue(40)
  assert.ok(arrived.every(({ stride }) => stride < mid.length / 2))
})

test("the first waves meet at 0:32 in every lane, however long it is", () => {
  const meets = (lane, seconds) => soldiersAt(content, [lane], seconds, standing).some(({ fighting }) => fighting)
  for (const lane of lanes) {
    assert.equal(meets(lane, 30), false)
    assert.equal(meets(lane, 33), true)
  }
})

test("both sides walk alike, so the lane mirrors itself", () => {
  const all = soldiersAt(content, [mid], 25, standing)
  const [blue, red] = ["BLUE", "RED"].map((side) => all.filter((one) => one.side === side))
  assert.equal(blue.length, red.length)
  for (const [index, { x, y }] of blue.entries()) {
    assert.ok(Math.abs(x + red[index].x - 100) < 0.01)
    assert.ok(Math.abs(y + red[index].y - 100) < 0.01)
  }
})

test("a wave walks as far in two parts as in one, across the times it gets faster", () => {
  assert.ok(Math.abs(walked(200, 500) - walked(200, 300) - walked(300, 500)) < 1e-9)
})

test("the steady picture of a fast clock always shows a fight in the middle lane", () => {
  for (const seconds of [80, 300, 700, 1000]) {
    const there = soldiersAt(content, [mid], steadyTime(content, seconds), standing)
    assert.ok(there.some(({ fighting }) => fighting))
  }
})

test("a monster has come once its time is there, and an eye once its side has lost the front tower of the middle", () => {
  const camp = { object: object("camp", { category: "MONSTER", firstSpawn: { seconds: 30 } }), spot: { x: 1, y: 1 } }
  assert.equal(hasCome(camp, 29, lanes, standing), false)
  assert.equal(hasCome(camp, 30, lanes, standing), true)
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
