import assert from "node:assert/strict"
import { test } from "node:test"
import { markers, standingAt, type Category, type MapContent, type MapObject } from "@aov/ui/lib/battle-map"
import {
  AREAS,
  countLayers,
  isNamedBy,
  keysOf,
  LANES,
  lanesOf,
  layerGroups,
  layerOf,
  minuteName,
  momentName,
  signsOf,
  SOLDIERS,
} from "../src/features/modes/map/map-layer-model.ts"

const object = (code: string, category: Category, over: Partial<MapObject> = {}): MapObject => ({
  code,
  name: code,
  category,
  tags: [],
  sections: [],
  positions: [{ x: 10, y: 10 }],
  ...over,
})
const at = (seconds: number) => ({ firstSpawn: { seconds } })
const patrol = {
  seconds: 1200,
  path: [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
  ],
}
const content = {
  objects: [
    object("altar", "STRUCTURE", { glyph: "ALTAR", positions: [{ x: 4, y: 96 }] }),
    object("base", "STRUCTURE", { glyph: "BASE", positions: [{ x: 9, y: 91 }] }),
    object("inner", "STRUCTURE", { glyph: "TOWER", positions: [{ x: 20, y: 80 }] }),
    object("outer", "STRUCTURE", { glyph: "TOWER", positions: [{ x: 40, y: 60 }] }),
    object("melee", "MINION", { positions: [{ x: 50, y: 50 }], ...at(10) }),
    object("monkey", "MONSTER", { positions: [{ x: 60, y: 20 }], ...at(30) }),
    object("boss", "EPIC", { positions: [{ key: "pit", x: 30, y: 30 }], patrol, ...at(900) }),
    object("kong", "EPIC", { family: "boss", positions: [], ...at(900) }),
    object("dragon", "EPIC", { positions: [{ x: 70, y: 70 }], ...at(120) }),
    object("heal", "MECHANIC", { glyph: "HEAL", positions: [{ x: 80, y: 10 }] }),
    object("bush", "MECHANIC", { glyph: "BUSH", positions: [{ x: 40, y: 40 }] }),
  ],
  areas: [],
  lanes: [],
  tempo: [],
} as unknown as MapContent
const every = markers(content, new Set<Category>(["STRUCTURE", "MINION", "MONSTER", "MECHANIC"]))
const giants = standingAt(content, 1200)

test("the big monsters are listed as the match brings them, the one on patrol last", () => {
  const epics = layerGroups(content).find(({ key }) => key === "epics")
  assert.deepEqual(
    epics!.layers.map(({ key, mark, seconds }) => [key, mark, seconds]),
    [
      ["dragon", null, 120],
      ["boss", "random", 900],
      ["boss.patrol", "patrol", 1200],
    ],
  )
})

test("soldiers, what stands on the lanes and how far the towers shoot are one layer each", () => {
  const field = layerGroups(content).find(({ key }) => key === "field")
  assert.deepEqual(
    field!.layers.map(({ key }) => key),
    [SOLDIERS, "towers", "reach", "heal"],
  )
})

test("a map without monsters of the jungle has no group for them", () => {
  const without = { ...content, objects: content.objects.filter(({ category }) => category !== "MONSTER") }
  assert.deepEqual(
    layerGroups(without).map(({ key }) => key),
    ["ground", "epics", "field"],
  )
})

test("each small mechanic is a layer of its own, so the heal packs can be turned off", () => {
  const groups = layerGroups(content)
  const keys = (group: string) => groups.find(({ key }) => key === group)!.layers.map(({ key }) => key)
  assert.ok(keys("field").includes("heal"))
  assert.deepEqual(keys("ground"), ["bush"])
  assert.equal(layerOf(every.find((marker) => marker.object.code === "heal")!), "heal")
})

test("towers and bases are counted together, and an altar is not counted beside its base", () => {
  const counts = countLayers(content, every)
  assert.equal(counts.get("towers"), 3)
})

test("a boss on patrol answers to its own name and not to that of its pit", () => {
  const walker = giants.find((standing) => standing.patrol)!
  assert.ok(isNamedBy(walker, "boss.patrol"))
  assert.ok(!isNamedBy(walker, "boss"))
  const [inPit] = standingAt(content, 900)
  assert.ok(isNamedBy(inPit!, "boss"))
  assert.ok(!isNamedBy(inPit!, "boss.patrol"))
})

test("a tower is lit by the name of its layer and by its own", () => {
  const outer = every.find((marker) => marker.object.code === "outer")!
  assert.ok(isNamedBy(outer, "towers"))
  assert.ok(isNamedBy(outer, "outer"))
  assert.ok(!isNamedBy(outer, "inner"))
})

const drawn = {
  ...content,
  lanes: [{ code: "top" }, { code: "jungle" }],
  areas: [{ code: "river" }],
} as unknown as MapContent

test("the lanes and the areas come first in the list", () => {
  assert.deepEqual(
    layerGroups(drawn)[0]!.layers.map(({ key }) => key),
    [LANES, AREAS, "bush"],
  )
})

test("lanes and areas are counted apart, the roles that roam among the lanes", () => {
  const counts = countLayers(drawn, [])
  assert.equal(counts.get(LANES), 2)
  assert.equal(counts.get(AREAS), 1)
})

test("the bushes are counted on the ground, as only a few of them wear a sign", () => {
  const outline = [0, 1, 2].map((corner) => ({ x: corner, y: corner % 2 }))
  const terrain = ["BUSH", "WALL", "BUSH", "BUSH"].map((kind) => ({ kind, outline }))
  assert.equal(countLayers({ ...content, terrain } as unknown as MapContent, every).get("bush"), 3)
  assert.equal(countLayers(content, every).get("bush"), 1)
})

test("a mark of the match wears the big monsters it speaks of, one sign for a boss of either pit", () => {
  const pits = [
    { key: "one", x: 30, y: 30 },
    { key: "two", x: 70, y: 70 },
  ]
  const field = {
    ...content,
    objects: content.objects.map((each) => (each.code === "boss" ? { ...each, positions: pits } : each)),
  }
  const signs = (seconds: number, ...codes: string[]) =>
    signsOf(field, {
      seconds,
      steps: [],
      callouts: codes.map((objectCode) => ({ objectCode, label: "", x: 0, y: 0 })),
    }).map(({ key, mark }) => [key, mark])
  assert.deepEqual(signs(120, "melee", "dragon"), [["dragon", null]])
  assert.deepEqual(signs(900, "boss", "boss"), [["boss", "random"]])
  assert.deepEqual(signs(1200, "boss"), [["boss.patrol", "patrol"]])
})

test("a mark without a big monster wears the first thing it speaks of", () => {
  const callouts = ["outer", "melee"].map((objectCode) => ({ objectCode, label: "", x: 0, y: 0 }))
  const signs = signsOf(content, { seconds: 240, steps: [], callouts })
  assert.deepEqual(
    signs.map(({ key }) => key),
    ["outer"],
  )
})

test("a time of the match is named by its minute, and by its second where it falls between two", () => {
  assert.deepEqual(
    [900, 0, 30, 270].map((seconds) => minuteName(seconds)[0]),
    ["Phút 15", "Phút 0", "Giây 30", "Phút 4 giây 30"],
  )
})

test("the card on a time says that it is one of the match", () => {
  assert.deepEqual(momentName(900), ["Phút 15 của trận", "Minute 15 of the match"])
  assert.deepEqual(momentName(270), ["Phút 4 giây 30 của trận", "Minute 4, second 30 of the match"])
  assert.deepEqual(momentName(0), ["Lúc trận bắt đầu", "As the match starts"])
})

test("the lanes are turned on and off with the part of each side, every other layer alone", () => {
  const [lanes, areas] = layerGroups(drawn)[0]!.layers
  assert.deepEqual(keysOf(lanes!), [LANES, lanesOf("BLUE"), lanesOf("RED")])
  assert.deepEqual(keysOf(areas!), [AREAS])
})
