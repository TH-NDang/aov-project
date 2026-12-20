import assert from "node:assert/strict"
import { test } from "node:test"
import type { BuildPart, HeroBuild } from "@aov/community-contracts"
import { itemShops, usualBuild, type ItemShop } from "../src/lib/usual-build.ts"

const part = (id: string, tier = 3): BuildPart => ({ id, name: id, tier })
/** Parts by place: two pairs of boots, a jungle item and the one it becomes, a sword and its long blade, a shield. */
const items = [
  part("mage-boots", 2),
  part("tough-boots", 2),
  part("hunter-blade", 2),
  part("soul-sword"),
  part("long-blade", 2),
  part("sky-sword"),
  part("lance"),
  part("guard"),
]
const recipes: [string, string, string[]][] = [
  ["mage-boots", "toc-chay", []],
  ["tough-boots", "toc-chay", []],
  ["hunter-blade", "di-rung", []],
  ["soul-sword", "di-rung", ["hunter-blade", "long-blade"]],
  ["long-blade", "cong", []],
  ["sky-sword", "cong", ["long-blade"]],
  ["lance", "cong", []],
]
/** The shop of the parts: the hunter blade goes into the soul sword alone, the long blade into both swords. */
const shops: Map<string, ItemShop> = itemShops({
  items: recipes.map(([id, category, components]) => ({
    id,
    code: id,
    name: id,
    components,
    shop: { category, row: 0, column: 0 },
  })),
})
const build = (gameId: string, core: number[], protective: number[] = [], sold: number[] = []): HeroBuild => ({
  gameId,
  items: core,
  protective,
  sold,
})
const builds = [
  build("g1", [0, 6, 3, 5], [], [0]),
  build("g2", [1, 6, 3, 5], [7]),
  build("g3", [0, 2, 6, 4]),
  build("g4", [0, 6, 3, 5]),
]
const names = (steps: ReturnType<typeof usualBuild>["steps"]) =>
  steps.map((step) => step.parts.map(({ part, from }) => [part.name, ...from.map((lesser) => `<${lesser.part.name}`)]))

test("the pairs of boots of every build make one stop, the most built first, with the builds that sold them", () => {
  const usual = usualBuild({ builds, items }, ["g1", "g2", "g3", "g4"], shops)
  assert.deepEqual(usual.steps[0], {
    group: "toc-chay",
    parts: [
      { part: items[0], games: 3, from: [], sold: 1, soldFor: [], at: 0, component: false },
      { part: items[1], games: 1, from: [], sold: 0, soldFor: [], at: 0, component: false },
    ],
    games: 4,
    at: 0,
  })
})

test("a part of a group sold in a build names the parts of its group bought after it there", () => {
  const swapped = [build("g5", [0, 6, 1, 3], [], [0]), build("g6", [0, 1, 6], [], [0]), build("g7", [0, 6], [], [])]
  const usual = usualBuild({ builds: swapped, items }, ["g5", "g6", "g7"], shops)
  const boots = usual.steps.find((step) => step.group === "toc-chay")!
  assert.deepEqual(
    boots.parts.map(({ part, sold, soldFor, at }) => [part.name, sold, soldFor, at]),
    [
      ["mage-boots", 2, [{ part: items[1], games: 2 }], 0],
      ["tough-boots", 0, [], 1.5],
    ],
  )
})

test("an item some builds stopped short of sits under the one item it goes into, one of several stands alone", () => {
  const usual = usualBuild({ builds, items }, ["g1", "g2", "g3", "g4"], shops)
  assert.deepEqual(names(usual.steps), [
    [["mage-boots"], ["tough-boots"]],
    [["lance"]],
    [["soul-sword", "<hunter-blade"]],
    [["sky-sword"]],
    [["long-blade"]],
  ])
  assert.equal(usual.steps[4]!.parts[0]!.component, true)
})

test("stops come by the mean of their first place in the builds that show them", () => {
  const usual = usualBuild({ builds, items }, ["g1", "g2", "g3", "g4"], shops)
  assert.deepEqual(
    usual.steps.map(({ at }) => at),
    [0, 1.25, 1.75, 3, 3],
  )
})

test("a lesser item built more often than anything it goes into stays a stop of its own", () => {
  const usual = usualBuild({ builds, items }, ["g3"], shops)
  assert.deepEqual(names(usual.steps), [[["mage-boots"]], [["hunter-blade"]], [["lance"]], [["long-blade"]]])
})

test("protective items are counted apart against every build that shows items", () => {
  const usual = usualBuild({ builds, items }, ["g1", "g2", "g3", "g4"], shops)
  assert.deepEqual(usual.protective, [
    { part: items[7], games: 1, from: [], sold: 0, soldFor: [], at: null, component: false },
  ])
  assert.equal(usual.of, 4)
})

test("without the shop of the game every item stands alone in its usual order", () => {
  const usual = usualBuild({ builds, items }, ["g1", "g4"], new Map())
  assert.deepEqual(names(usual.steps), [[["mage-boots"]], [["lance"]], [["soul-sword"]], [["sky-sword"]]])
})

test("the shop of a catalogue gives each item its group, its recipe and the items it goes into", () => {
  const shop = itemShops({
    items: [
      { id: "x", code: "x", name: "X", components: ["y"], shop: { category: "toc-chay", row: 0, column: 1 } },
      { id: "y", code: "y", name: "Y" },
    ],
  })
  assert.deepEqual(shop.get("x"), { group: "toc-chay", components: ["y"], into: [] })
  assert.deepEqual(shop.get("y"), { group: null, components: [], into: ["x"] })
})
