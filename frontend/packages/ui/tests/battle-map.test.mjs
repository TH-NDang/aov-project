import assert from "node:assert/strict"
import { test } from "node:test"
import {
  CATEGORIES,
  centre,
  clock,
  crossed,
  epicCalls,
  frameWallPath,
  familyOf,
  grownAt,
  heroLaneOf,
  inside,
  laterAt,
  markers,
  momentAt,
  objectiveIcons,
  objectsIn,
  patrolForms,
  picturesOf,
  placeCallouts,
  railAt,
  railStops,
  railTime,
  resolveRef,
  roundedPath,
  spawnClock,
  alongPath,
  standingAt,
  standingTimes,
  terrainOf,
  timingText,
} from "../src/lib/battle-map.ts"

const object = (code, extra = {}) => ({
  code,
  name: code,
  category: "EPIC",
  tags: [],
  sections: [],
  positions: [],
  ...extra,
})

/** @type {import("../src/lib/battle-map.ts").MapContent} */
const map = {
  name: "Bách khoa chiến trường",
  objects: [
    object("caesar", { positions: [{ x: 32.9, y: 28.1 }] }),
    object("caesar-hac-am", { family: "caesar" }),
    object("caesar-bao-chua", {
      positions: [
        { key: "caesar", x: 32.9, y: 28.1 },
        { key: "rong", x: 67.1, y: 71.9 },
      ],
    }),
    object("tru-ngoai", {
      category: "STRUCTURE",
      positions: [
        { key: "xanh-giua", side: "BLUE", x: 39.1, y: 58.3 },
        { key: "do-giua", side: "RED", x: 60.9, y: 41.7 },
      ],
    }),
  ],
  areas: [
    {
      code: "hang-caesar",
      name: "Hang Caesar",
      outline: [
        { x: 28, y: 22 },
        { x: 38, y: 22 },
        { x: 38, y: 34 },
        { x: 28, y: 34 },
      ],
    },
  ],
  lanes: [{ code: "duong-giua", name: "Đường giữa", heroCodes: [], positions: [], path: [] }],
  tempo: [
    { seconds: 0, phase: "Đầu trận", callouts: [], steps: [] },
    { seconds: 120, callouts: [], steps: [] },
    { seconds: 240, phase: "Giữa trận", callouts: [], steps: [] },
  ],
  sources: [],
}

test("a reference names an object, one of its places, an area or a lane", () => {
  assert.equal(resolveRef(map, "tru-ngoai.do-giua")?.kind, "object")
  const place = resolveRef(map, "tru-ngoai.do-giua")
  assert.equal(place?.kind === "object" && place.spot?.side, "RED")
  assert.equal(resolveRef(map, "hang-caesar")?.kind, "area")
  assert.equal(resolveRef(map, "duong-giua")?.kind, "lane")
  assert.equal(resolveRef(map, "tru-ngoai.xanh-rong"), null)
  assert.equal(resolveRef(map, "khong-co"), null)
})

test("a form resolves to itself with its family head", () => {
  const form = resolveRef(map, "caesar-hac-am")
  assert.equal(form?.kind === "object" && form.head.code, "caesar")
  assert.deepEqual(
    familyOf(map, map.objects[1]).map((member) => member.code),
    ["caesar", "caesar-hac-am"],
  )
})

test("markers on one place are grouped so they can be fanned out", () => {
  const drawn = markers(map, new Set(CATEGORIES))
  const pit = drawn.filter((marker) => marker.spot.x === 32.9)
  assert.deepEqual(
    pit.map((marker) => [marker.ref, marker.stack, marker.stackSize]),
    [
      ["caesar", 0, 2],
      ["caesar-bao-chua.caesar", 1, 2],
    ],
  )
  assert.equal(drawn.length, 5)
  assert.equal(markers(map, new Set(["STRUCTURE"])).length, 2)
})

test("an area holds the objects standing inside it", () => {
  assert.deepEqual(
    objectsIn(map, map.areas[0]).map((found) => found.code),
    ["caesar", "caesar-bao-chua"],
  )
  assert.equal(inside({ x: 50, y: 50 }, map.areas[0].outline), false)
  assert.deepEqual(centre(map.areas[0].outline), { x: 33, y: 28 })
})

test("times read as the game writes them", () => {
  assert.equal(clock(0), "0:00")
  assert.equal(clock(125.7), "2:05")
  assert.equal(clock(900), "15:00")
  assert.equal(timingText({ seconds: 120, note: "Phút thứ 2" }), "Phút thứ 2")
  assert.equal(timingText({ seconds: 180 }), "3:00")
  assert.equal(timingText(null), null)
  assert.equal(spawnClock({ seconds: 30, note: "Giây thứ 30" }), "0:30")
  assert.equal(spawnClock({ note: "Khi nhà lính bị phá" }), null)
})

test("the clock passes each mark of the timeline once and never going back", () => {
  assert.deepEqual(
    crossed(map.tempo, 100, 260).map((moment) => moment.seconds),
    [120, 240],
  )
  assert.deepEqual(crossed(map.tempo, 260, 100), [])
  assert.equal(momentAt(map.tempo, 200)?.seconds, 120)
})

test("a callout stands on the marker it names, and stays where it is when none is near", () => {
  const near = { label: "Caesar tiến hóa", objectCode: "caesar-hac-am", x: 30, y: 31 }
  const far = { label: "Caesar", objectCode: "caesar", x: 60, y: 80 }
  const keyed = { label: "Trụ", objectCode: "tru-ngoai", spotKey: "do-giua", x: 40, y: 58 }
  const free = { label: "Kết thúc bảo hộ rừng", x: 20, y: 28 }
  assert.deepEqual(
    placeCallouts(map, [near, far, keyed, free]).map(({ x, y, ref }) => [x, y, ref]),
    [
      [32.9, 28.1, "caesar"],
      [60, 80, null],
      [60.9, 41.7, "tru-ngoai.do-giua"],
      [20, 28, null],
    ],
  )
})

test("a lane named after a hero lane wears that lane's mark", () => {
  assert.equal(heroLaneOf({ glyph: "SUPPORT", positions: [{ x: 50, y: 86 }], path: [] }), "SUPPORT")
  assert.equal(heroLaneOf({ glyph: "DRAGON", positions: [{ x: 3, y: 44 }], path: [] }), "DRAGON")
})

test("an old side lane is the Caesar lane above the middle diagonal and the dragon lane below it", () => {
  assert.equal(heroLaneOf({ glyph: "LANE", positions: [{ x: 3.5, y: 44 }], path: [] }), "TOP")
  assert.equal(heroLaneOf({ glyph: "LANE", positions: [{ x: 60, y: 96.5 }], path: [] }), "DRAGON")
  assert.equal(heroLaneOf({ glyph: null, positions: [], path: [{ x: 90, y: 95 }] }), "DRAGON")
})

const rail = railStops(
  [0, 120, 240, 900].map((seconds) => ({ seconds, callouts: [], steps: [] })),
  1050,
)

test("the marks of the rail stand an even step apart however far apart their times are", () => {
  const [first, second, third, last] = [0, 120, 240, 900].map((seconds) => railAt(seconds, rail))
  assert.equal(first, 0)
  assert.ok(Math.abs(second - (third - second)) < 1e-9)
  assert.ok(Math.abs(last - third - second) < 1e-9)
})

test("a time between two marks sits between them and maps back to the same time", () => {
  assert.ok(railAt(570, rail) > railAt(240, rail) && railAt(570, rail) < railAt(900, rail))
  for (const seconds of [0, 60, 240, 570, 1000])
    assert.equal(Math.round(railTime(railAt(seconds, rail), rail)), seconds)
})

test("a time past the end stays at the end of the rail", () => {
  assert.equal(railAt(5000, rail), 1)
  assert.equal(railTime(1, rail), 1050)
})

test("terrain is drawn by kind and skips shapes that are not yet an outline", () => {
  const wall = {
    kind: "WALL",
    outline: [
      { x: 1, y: 1 },
      { x: 3, y: 1 },
      { x: 2, y: 3 },
    ],
  }
  const started = { kind: "WALL", outline: [{ x: 5, y: 5 }] }
  const river = { kind: "RIVER", outline: wall.outline }
  assert.deepEqual(terrainOf({ terrain: [wall, started, river] }, "WALL"), [wall])
  assert.deepEqual(terrainOf({}, "WALL"), [])
})

test("a rounded outline cuts each corner by the radius or half of a short side", () => {
  const square = [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 10 },
    { x: 0, y: 10 },
  ]
  assert.equal(roundedPath(square, 2), "M2 0L8 0Q10 0 10 2L10 8Q10 10 8 10L2 10Q0 10 0 8L0 2Q0 0 2 0Z")
  const small = [
    { x: 0, y: 0 },
    { x: 2, y: 0 },
    { x: 1, y: 2 },
  ]
  assert.match(roundedPath(small, 5), /^M1 0L1 0Q2 0 1\.5 1/)
  assert.equal(roundedPath([{ x: 1, y: 1 }], 2), "M1 1Z")
})

test("big monster calls keep the marks and callouts that name one, never the opening", () => {
  const content = {
    objects: [
      object("caesar", { glyph: "CAESAR" }),
      object("rong", { glyph: "DRAGON" }),
      object("tru", { category: "STRUCTURE" }),
    ],
    tempo: [
      { seconds: 0, callouts: [{ label: "Caesar", objectCode: "caesar", x: 1, y: 1 }], steps: [] },
      {
        seconds: 120,
        callouts: [
          { label: "Trụ", objectCode: "tru", x: 1, y: 1 },
          { label: "Caesar xuất hiện", objectCode: "caesar", x: 1, y: 1 },
          { label: "Rồng tiến hóa", objectCode: "rong", x: 1, y: 1 },
        ],
        steps: [],
      },
      { seconds: 240, callouts: [{ label: "Trụ", objectCode: "tru", x: 1, y: 1 }], steps: [] },
    ],
  }
  assert.deepEqual(epicCalls(content), [
    { seconds: 120, labels: ["Caesar xuất hiện", "Rồng tiến hóa"], glyph: "CAESAR" },
  ])
})

test("the frame wall is the square's edge with a rounded opening inside it", () => {
  const frame = frameWallPath(1.5, 2)
  assert.match(frame, /^M0 0H100V100H0Z/)
  assert.match(frame.slice("M0 0H100V100H0Z".length), /^M3\.5 1\.5L96\.5 1\.5Q98\.5 1\.5 98\.5 3\.5/)
  assert.equal((frame.match(/Q/g) ?? []).length, 4)
})

test("each recorded objective takes the icon uploaded for its object, and none where the map has none", () => {
  const content = {
    objects: [
      object("caesar", { iconAssetId: "a1" }),
      object("rong", { iconAssetId: "missing" }),
      object("tru-ngoai", { category: "STRUCTURE", iconAssetId: "a3" }),
      object("nha-chinh", { category: "STRUCTURE" }),
    ],
  }
  const images = { a1: { url: "https://img/caesar.png" }, a3: { url: "https://img/tru.png" } }
  assert.deepEqual(objectiveIcons(content, images), {
    DARK_SLAYER: "https://img/caesar.png",
    TURRET: "https://img/tru.png",
  })
})

test("Caesar and the dragon grow from the first spawn of a later form of their family", () => {
  const content = {
    objects: [
      object("caesar", { firstSpawn: { seconds: 120 } }),
      object("caesar-hac-am", { family: "caesar", firstSpawn: { seconds: 540 } }),
      object("rong", { firstSpawn: { seconds: 120 } }),
    ],
  }
  assert.equal(grownAt("DARK_SLAYER", content), 540)
})

test("an objective grows from the 8th minute where the map is not read", () => {
  assert.equal(grownAt("ABYSSAL_DRAGON", null), 480)
})

test("towers and the base do not grow", () => {
  assert.equal(grownAt("TURRET", null), null)
  assert.equal(grownAt("BASE", null), null)
})

const pits = {
  ...map,
  objects: [
    object("caesar", { firstSpawn: { seconds: 120 }, positions: [{ x: 32.9, y: 28.1 }] }),
    object("caesar-hac-am", { family: "caesar", firstSpawn: { seconds: 480 } }),
    object("rong", { firstSpawn: { seconds: 120 }, positions: [{ x: 67.1, y: 71.9 }] }),
    object("caesar-bao-chua", {
      firstSpawn: { seconds: 900 },
      positions: [
        { key: "caesar", x: 32.9, y: 28.1 },
        { key: "rong", x: 67.1, y: 71.9 },
      ],
    }),
    object("king-kong", { family: "caesar-bao-chua", firstSpawn: { seconds: 900 } }),
  ],
}
const shown = (seconds, chosen) =>
  standingAt(pits, seconds, chosen).map(({ ref, forms, certain }) => [ref, forms.map(({ code }) => code), certain])

test("each pit shows the monster that came last, in the form it has by then", () => {
  assert.deepEqual(standingTimes(pits), [120, 480, 900])
  assert.deepEqual(shown(null), [
    ["caesar", ["caesar"], true],
    ["rong", ["rong"], true],
  ])
  assert.deepEqual(shown(60), [
    ["caesar", ["caesar"], false],
    ["rong", ["rong"], false],
  ])
  assert.deepEqual(shown(480), [
    ["caesar", ["caesar-hac-am"], true],
    ["rong", ["rong"], true],
  ])
})

test("monsters that come at the same time in the same pits are one random group", () => {
  assert.deepEqual(shown(900), [
    ["caesar-bao-chua.caesar", ["caesar-bao-chua", "king-kong"], false],
    ["caesar-bao-chua.rong", ["caesar-bao-chua", "king-kong"], false],
  ])
})

test("a chosen monster takes its places whatever the time is, a random one both without being certain", () => {
  const kong = pits.objects.at(-1)
  assert.deepEqual(shown(null, kong), [
    ["caesar-bao-chua.caesar", ["king-kong"], false],
    ["caesar-bao-chua.rong", ["king-kong"], false],
  ])
  assert.deepEqual(shown(900, pits.objects[1])[0], ["caesar", ["caesar-hac-am"], true])
})

test("a random group yet to come is told at each pit it may come to, until it holds them", () => {
  const later = (seconds, chosen) => laterAt(pits, standingAt(pits, seconds, chosen, { everything: true }), seconds)
  assert.deepEqual(
    later(null).map((marker) => [marker.ref, marker.later, marker.forms.length, marker.certain]),
    [
      ["caesar-bao-chua.caesar", 900, 2, false],
      ["caesar-bao-chua.rong", 900, 2, false],
    ],
  )
  assert.equal(later(480).length, 2)
  assert.deepEqual(later(900), [])
  assert.deepEqual(later(null, pits.objects.at(-1)), [], "a reader has it open, so it stands in both")
})

test("a pit is empty from the time its monster goes away by itself until the next one comes", () => {
  const leaving = {
    ...pits,
    objects: pits.objects.map((object) =>
      object.code === "caesar-hac-am" ? { ...object, leaves: { seconds: 840 } } : object,
    ),
  }
  const refs = (seconds, chosen) => standingAt(leaving, seconds, chosen).map(({ ref }) => ref)
  assert.deepEqual(standingTimes(leaving), [120, 480, 840, 900])
  assert.deepEqual(refs(839), ["caesar", "rong"])
  assert.deepEqual(refs(840), ["rong"])
  assert.deepEqual(refs(900), ["caesar-bao-chua.caesar", "caesar-bao-chua.rong"])
  assert.deepEqual(refs(840, leaving.objects[1]), ["caesar", "rong"], "a reader looks at it")
})

test("monsters on patrol leave their pits for one place on their way", () => {
  const path = [
    { x: 0, y: 0 },
    { x: 60, y: 0 },
    { x: 60, y: 40 },
  ]
  const walking = {
    ...pits,
    objects: pits.objects.map((object) =>
      object.code === "caesar-bao-chua" ? { ...object, patrol: { seconds: 1200, path } } : object,
    ),
  }
  const before = standingAt(walking, 900)
  assert.equal(before.length, 2)
  assert.ok(before.every(({ patrol }) => !patrol))
  const [walker, ...others] = standingAt(walking, 1200)
  assert.deepEqual(others, [])
  assert.deepEqual([walker.ref, walker.certain, walker.spot.x, walker.spot.y], ["caesar-bao-chua.patrol", true, 60, 35])
  assert.deepEqual(standingTimes(walking), [120, 480, 900, 1200])
  const call = { label: "", objectCode: "king-kong", x: 50, y: 50 }
  assert.deepEqual(
    placeCallouts(walking, [call], [walker]).map(({ x, y, ref }) => [x, y, ref]),
    [[60, 35, "caesar-bao-chua.patrol"]],
  )
  assert.deepEqual(alongPath(path, 0.8), { x: 60, y: 20 })
})

test("a map that shows everything has the monster on patrol beside the ones in the pits, at any time", () => {
  const path = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
  ]
  const walking = {
    ...pits,
    objects: pits.objects.map((object) => {
      if (object.code !== "caesar-bao-chua") return object
      return { ...object, leaves: { seconds: 1140 }, patrol: { seconds: 1200, path } }
    }),
  }
  const all = (seconds, chosen) =>
    standingAt(walking, seconds, chosen, { everything: true }).map(({ ref, forms, certain }) => [
      ref,
      forms.map(({ code }) => code),
      certain,
    ])
  const trio = ["caesar-bao-chua", "king-kong"]
  assert.deepEqual(all(null), [
    ["caesar", ["caesar"], true],
    ["rong", ["rong"], true],
    ["caesar-bao-chua.patrol", trio, true],
  ])
  assert.deepEqual(all(480)[2], ["caesar-bao-chua.patrol", trio, false], "it has yet to set out")
  assert.deepEqual(
    all(1200).map(([ref]) => ref),
    ["caesar-bao-chua.caesar", "caesar-bao-chua.rong", "caesar-bao-chua.patrol"],
  )
  assert.deepEqual(all(null, walking.objects.at(-1))[2], ["caesar-bao-chua.patrol", ["king-kong"], true])
})

test("a note about a monster in its pit stays there while the same one is shown on patrol ahead of its time", () => {
  const walking = {
    ...pits,
    objects: pits.objects.map((object) =>
      object.code === "caesar-bao-chua"
        ? {
            ...object,
            patrol: {
              seconds: 1200,
              path: [
                { x: 0, y: 0 },
                { x: 100, y: 0 },
              ],
            },
          }
        : object,
    ),
  }
  const call = { label: "", objectCode: "caesar-bao-chua", x: 32, y: 28 }
  const [note] = placeCallouts(walking, [call], standingAt(walking, 900, null, { everything: true }))
  assert.equal(note.ref, "caesar-bao-chua.caesar")
})

test("a monster left out of the pits makes room for the next one that comes there", () => {
  const refs = (without) =>
    standingAt(pits, null, null, { everything: true, without: new Set(without) }).map(({ ref }) => ref)
  assert.deepEqual(refs(["caesar"]), ["caesar-bao-chua.caesar", "rong"])
  assert.deepEqual(refs(["caesar", "caesar-bao-chua"]), ["rong"])
})

test("a reference names a monster on its way only when it goes on patrol", () => {
  const patrol = {
    seconds: 1200,
    path: [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ],
  }
  const walking = {
    ...pits,
    objects: pits.objects.map((object) => (object.code === "caesar-bao-chua" ? { ...object, patrol } : object)),
  }
  assert.equal(resolveRef(walking, "caesar-bao-chua.patrol").patrol, patrol)
  assert.equal(resolveRef(walking, "caesar-bao-chua.caesar").patrol, null)
  assert.equal(resolveRef(walking, "caesar.patrol"), null)
})

test("the forms that go on patrol are the latest a family has by then", () => {
  const patrol = { seconds: 1200, path: [] }
  const objects = pits.objects.map((object) => (object.code === "caesar-bao-chua" ? { ...object, patrol } : object))
  const forms = (code) =>
    patrolForms(
      { ...pits, objects },
      objects.find((object) => object.code === code),
    ).map(({ code }) => code)
  assert.ok(forms("caesar-bao-chua").length > 1)
  assert.deepEqual(forms("king-kong"), forms("caesar-bao-chua"))
  assert.deepEqual(forms("caesar"), [])
})

test("a tower shows the picture of its own side, a soldier of either side shows both", () => {
  const object = { pictureAssetId: "blue", redPictureAssetId: "red" }
  assert.deepEqual(picturesOf(object, "RED"), ["red"])
  assert.deepEqual(picturesOf(object, "BLUE"), ["blue"])
  assert.deepEqual(picturesOf(object), ["blue", "red"])
})

test("an object with one picture shows it for either side", () => {
  assert.deepEqual(picturesOf({ pictureAssetId: "one" }, "RED"), ["one"])
  assert.deepEqual(picturesOf({ pictureAssetId: "one" }), ["one"])
  assert.deepEqual(picturesOf({}, "BLUE"), [])
})
