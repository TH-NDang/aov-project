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
const shops = new Map<string, ItemShop>([
  ["mage-boots", { group: "toc-chay", components: [] }],
  ["tough-boots", { group: "toc-chay", components: [] }],
  ["hunter-blade", { group: "di-rung", components: [] }],
  ["soul-sword", { group: "di-rung", components: ["hunter-blade", "long-blade"] }],
  ["long-blade", { group: "cong", components: [] }],
  ["sky-sword", { group: "cong", components: ["long-blade"] }],
  ["lance", { group: "cong", components: [] }],
])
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
      { part: items[0], games: 3, from: [], sold: 1 },
      { part: items[1], games: 1, from: [], sold: 0 },
    ],
    games: 4,
    at: 0,
  })
})

test("an item some builds stopped short of sits under the one it becomes, of its own group first", () => {
  const usual = usualBuild({ builds, items }, ["g1", "g2", "g3", "g4"], shops)
  assert.deepEqual(names(usual.steps), [
    [["mage-boots"], ["tough-boots"]],
    [["lance"]],
    [["soul-sword", "<hunter-blade"]],
    [["sky-sword", "<long-blade"]],
  ])
})

test("stops come by the mean of their first place in the builds that show them", () => {
  const usual = usualBuild({ builds, items }, ["g1", "g2", "g3", "g4"], shops)
  assert.deepEqual(
    usual.steps.map(({ at }) => at),
    [0, 1.25, 1.75, 3],
  )
})

test("a lesser item built more often than anything it goes into stays a stop of its own", () => {
  const usual = usualBuild({ builds, items }, ["g3"], shops)
  assert.deepEqual(names(usual.steps), [[["mage-boots"]], [["hunter-blade"]], [["lance"]], [["long-blade"]]])
})

test("protective items are counted apart against every build that shows items", () => {
  const usual = usualBuild({ builds, items }, ["g1", "g2", "g3", "g4"], shops)
  assert.deepEqual(usual.protective, [{ part: items[7], games: 1, from: [], sold: 0 }])
  assert.equal(usual.of, 4)
})

test("without the shop of the game every item stands alone in its usual order", () => {
  const usual = usualBuild({ builds, items }, ["g1", "g4"], new Map())
  assert.deepEqual(names(usual.steps), [[["mage-boots"]], [["lance"]], [["soul-sword"]], [["sky-sword"]]])
})

test("the shop of a catalogue gives each item its group and recipe", () => {
  const shop = itemShops({
    items: [{ id: "x", code: "x", name: "X", components: ["y"], shop: { category: "toc-chay", row: 0, column: 1 } }],
  })
  assert.deepEqual(shop.get("x"), { group: "toc-chay", components: ["y"] })
})
