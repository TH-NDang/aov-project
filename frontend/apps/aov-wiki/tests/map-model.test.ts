import assert from "node:assert/strict"
import { test } from "node:test"
import type { MapContent, MapObject } from "@aov/ui/lib/battle-map"
import { buildModel } from "../src/features/modes/map/relief/model/build-model.ts"
import { castOf, giantOf, isModelled, lateKey } from "../src/features/modes/map/relief/model/cast.ts"
import { BUILDINGS } from "../src/features/modes/map/relief/model/buildings.ts"
import { CREATURES } from "../src/features/modes/map/relief/model/creatures.ts"
import { buildSoldiers } from "../src/features/modes/map/relief/model/soldiers.ts"
import { buildFields, readField } from "../src/features/modes/map/relief/model/fields.ts"
import { heightAt, levelled } from "../src/features/modes/map/relief/relief-ground.ts"

const object = (code: string, rest: Partial<MapObject> = {}): MapObject => ({
  code,
  name: code,
  category: "MONSTER",
  tags: [],
  sections: [],
  positions: [],
  ...rest,
})
const map = (rest: Partial<MapContent> = {}): MapContent => ({
  objects: [],
  areas: [],
  lanes: [],
  tempo: [],
  sources: [],
  terrain: [],
  ...rest,
})
const square = (x: number, y: number, half: number) => [
  { x: x - half, y: y - half },
  { x: x + half, y: y - half },
  { x: x + half, y: y + half },
  { x: x - half, y: y + half },
]

test("every figure is made of triangles over its own points", () => {
  for (const [name, make] of Object.entries({ ...BUILDINGS, ...CREATURES })) {
    const { points, normals, colors, paints, triangles } = make()
    const count = paints.length
    assert.ok(count > 0 && triangles.length > 0, `${name} has a shape`)
    assert.equal(points.length, count * 3, name)
    assert.equal(normals.length, count * 3, name)
    assert.equal(colors.length, count * 4, name)
    assert.equal(triangles.length % 3, 0, name)
    assert.ok(
      triangles.every((at) => at >= 0 && at < count),
      `${name} names only its own points`,
    )
    assert.ok([...points, ...normals].every(Number.isFinite), `${name} has no broken number`)
  }
})

test("an object is cast by its code, one with an unknown code by its symbol", () => {
  assert.equal(giantOf(object("caesar"))?.figure, "caesar")
  assert.equal(giantOf(object("king-kong", { glyph: "KONG" }))?.figure, "kong")
  assert.equal(castOf(object("tru-ngoai"), true)[0]!.figure, "redTower")
  assert.equal(giantOf(object("boss-moi", { glyph: "BOSS" }))?.figure, "tyrantCaesar")
  assert.equal(giantOf(object("tru-ngoai", { glyph: "TOWER" })), null, "a tower stays through the match")
  assert.equal(castOf(object("tru-moi", { glyph: "TOWER" }), false)[0]!.figure, "blueTower")
  assert.deepEqual(castOf(object("quai-moi", { glyph: "MONSTER" }), false), [])
  assert.ok(isModelled(object("bui-co", { glyph: "BUSH" })))
  assert.ok(!isModelled(object("quai-moi", { glyph: "MONSTER" })), "its icon stays on the board")
})

test("the ground knows how far it is from the water and from the lanes", () => {
  const fields = buildFields(
    map({
      terrain: [{ kind: "RIVER", outline: square(50, 50, 10) }],
      lanes: [
        {
          code: "duong-giua",
          name: "Đường giữa",
          sections: [],
          heroSlugs: [],
          positions: [],
          path: [
            { x: 10, y: 80 },
            { x: 90, y: 80 },
          ],
        },
      ],
    }),
  )
  assert.ok(readField(fields, "ground", 0, 50, 50) < -8, "deep in the river")
  assert.ok(readField(fields, "ground", 0, 65, 50) > 4, "on the bank")
  assert.ok(readField(fields, "ground", 1, 50, 80) < 0.3, "on the lane")
  assert.ok(Math.abs(readField(fields, "ground", 1, 50, 85) - 5) < 0.3, "five steps beside it")
})

test("the model puts a figure on every place and packs it for the graphics card", () => {
  const terrain = [{ kind: "WALL" as const, outline: square(30, 30, 3) }]
  const bare = buildModel(map({ terrain }))
  const full = buildModel(
    map({
      terrain,
      objects: [
        object("caesar", { category: "EPIC", glyph: "CAESAR", positions: [{ x: 33, y: 28 }] }),
        object("tru-ngoai", {
          category: "STRUCTURE",
          glyph: "TOWER",
          positions: [
            { key: "xanh-giua", side: "BLUE", x: 39, y: 58 },
            { key: "do-giua", side: "RED", x: 61, y: 42 },
          ],
        }),
      ],
    }),
  )
  // The ground is the same: what can come and go is packed apart from it, each round its own foot.
  assert.equal(full.things.triangles.length, bare.things.triangles.length)
  const figures = { ...BUILDINGS, ...CREATURES }
  const packed = new Map(full.figures.map(({ key, things }) => [key, things]))
  assert.equal(packed.get("caesar")!.triangles.length, figures.caesar().triangles.length)
  assert.deepEqual(
    full.settled.map(({ ref, tower, key }) => [ref, tower, packed.get(key)!.triangles.length]),
    [
      ["tru-ngoai.xanh-giua", true, figures.blueTower().triangles.length],
      ["tru-ngoai.do-giua", true, figures.redTower().triangles.length],
    ],
  )
  for (const { points, triangles } of packed.values()) {
    assert.equal(points.byteLength % 20, 0)
    assert.ok(triangles.every((at) => at < points.byteLength / 20))
  }
  assert.deepEqual(bare.figures, [])
})

test("the blades of the bushes are packed apart, so they can leave the map", () => {
  const terrain = [{ kind: "BUSH" as const, outline: square(30, 30, 2) }]
  for (const heights of [null, { size: 2, margin: 9, values: new Float32Array(4) }]) {
    const [without, model] = [buildModel(map(), heights), buildModel(map({ terrain }), heights)]
    assert.equal(model.things.triangles.length, without.things.triangles.length)
    assert.equal(without.grass.triangles.length, 0)
    assert.ok(model.grass.triangles.length > 0)
  }
})

test("the towers of a side share one figure", () => {
  const { figures, settled } = buildModel(
    map({
      objects: [
        object("tru-ngoai", {
          category: "STRUCTURE",
          glyph: "TOWER",
          positions: [
            { key: "a", side: "BLUE", x: 39, y: 58 },
            { key: "b", side: "BLUE", x: 20, y: 80 },
          ],
        }),
      ],
    }),
  )
  assert.equal(settled.length, 2)
  assert.equal(figures.length, 1)
})

test("a form that a camp changes to has a figure for each side, turned as that camp is", () => {
  const camp = { category: "EPIC" as const, glyph: "GIANT" as const }
  const { figures, settled } = buildModel(
    map({
      objects: [
        object("khong-lo-luc-si", { ...camp, positions: [{ key: "xanh", side: "BLUE", x: 53, y: 79 }] }),
        object("khong-lo-luc-si-cuong-hoa", { ...camp, family: "khong-lo-luc-si", firstSpawn: { seconds: 600 } }),
      ],
    }),
  )
  assert.deepEqual(
    settled.map(({ ref }) => ref),
    ["khong-lo-luc-si.xanh"],
  )
  const late = ["BLUE", "RED"].map((side) => {
    const found = figures.find(({ key }) => key === lateKey("khong-lo-luc-si-cuong-hoa", side))
    return new Uint8Array(found!.things.points)
  })
  assert.equal(late[0]!.length, late[1]!.length)
  assert.notDeepEqual(late[0], late[1])
})

test("both sides have a figure for every kind of soldier and for a fallen tower", () => {
  const soldiers = buildSoldiers()
  const kinds = (side: string) => soldiers.filter(({ key }) => key.endsWith(side)).map(({ key }) => key.split(".")[0])
  assert.deepEqual(kinds(".blue"), kinds(".red"))
  assert.ok(kinds(".blue").includes("linh-sieu-cap-cuong-hoa"))
  assert.ok(kinds(".blue").includes("ruin"))
  for (const { key, things } of soldiers) {
    const count = things.points.byteLength / 20
    assert.ok(things.triangles.length > 0 && things.triangles.every((at) => at < count), key)
    // Up to two hundred of them are drawn at once.
    assert.ok(things.triangles.length / 3 < 2600, `${key} is light: ${things.triangles.length / 3}`)
  }
})

test("a model on the pictured ground of the game builds only what stands on it", () => {
  const objects = [
    object("te-dan", {
      category: "STRUCTURE",
      glyph: "ALTAR",
      positions: [{ key: "xanh", side: "BLUE", x: 4, y: 96 }],
    }),
    object("tru-ngoai", {
      category: "STRUCTURE",
      glyph: "TOWER",
      positions: [{ key: "xanh", side: "BLUE", x: 39, y: 58 }],
    }),
  ]
  const terrain = [{ kind: "WALL" as const, outline: square(30, 30, 3) }]
  const heights = { size: 2, margin: 9, values: new Float32Array([1, 1, 1, 1]) }
  const { drawn, things, settled, figures } = buildModel(map({ terrain, objects }), heights)
  assert.equal(drawn, null)
  assert.equal(things.triangles.length, 0)
  assert.deepEqual(
    settled.map(({ ref }) => ref),
    ["tru-ngoai.xanh"],
  )
  assert.equal(figures[0]!.things.triangles.length, BUILDINGS.blueTower().triangles.length)
})

test("the ground under a building of our own lies flat where the picture had one", () => {
  const size = 20
  const heights = { size, margin: 0, values: new Float32Array(size * size).fill(3) }
  const flat = levelled(heights, [{ x: 50, y: 50, wide: 8 }])
  assert.equal(heightAt(flat, 50, 50), 0)
  assert.equal(heightAt(flat, 80, 50), 3)
  assert.equal(heightAt(heights, 50, 50), 3)
})
