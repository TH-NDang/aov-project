import assert from "node:assert/strict"
import test from "node:test"
import { givenStats, itemShelves, partsOf, type GivenStat } from "../src/features/warehouse/items/item-shelves-model.ts"
import { itemReaderContent, ITEM_STAT_FILTERS } from "@aov/ui/lib/item-description"

const item = (id: string, price: number | null, ...parts: string[]) => ({
  id,
  code: id,
  content: { price, components: parts.map((itemId) => ({ itemId })) },
})
const codes = (shelves: ReturnType<typeof itemShelves<ReturnType<typeof item>>>) =>
  shelves.map(({ key, items }) => [key, items.map(({ code }) => code)])

const SHOP = [
  item("dagger", 290),
  item("sword", 250),
  item("bow", 1100, "dagger", "sword"),
  item("longbow", 2980, "bow", "dagger"),
  item("boots", 250),
  item("greaves", 700, "boots"),
]

test("the finished items lead, then the way there, then what a recipe starts from, each from the dearest", () => {
  assert.deepEqual(codes(itemShelves(SHOP, { parts: partsOf(SHOP) })), [
    ["finished", ["longbow", "greaves"]],
    ["upgraded", ["bow"]],
    ["basic", ["dagger", "boots", "sword"]],
  ])
})

test("where an item stands is read from every group's recipes, and an empty shelf is left out", () => {
  const group = SHOP.filter(({ code }) => code === "bow" || code === "dagger")
  assert.deepEqual(codes(itemShelves(group, { parts: partsOf(SHOP) })), [
    ["upgraded", ["bow"]],
    ["basic", ["dagger"]],
  ])
})

test("with a stat filtered on, a shelf runs from the most of it, and what is given only at times follows", () => {
  const filter = ITEM_STAT_FILTERS.find(({ key }) => key === "armor")!
  const gives: Record<string, Omit<GivenStat, "filter">> = {
    plate: { amount: "+300", value: 300, always: true },
    shield: { amount: "+360", value: 360, always: true },
    banner: { amount: "+400", value: 400, always: false },
  }
  const items = [item("plate", 1940), item("banner", 2600), item("shield", 2180)]
  const shelves = itemShelves(items, {
    parts: new Set(),
    stats: ["armor"],
    given: ({ code }) => [{ filter, ...gives[code] }],
  })
  assert.deepEqual(codes(shelves), [["finished", ["shield", "plate", "banner"]]])
})

test("each kind of stat is told once, an item's own figure before what an effect gives at times", () => {
  const reading = itemReaderContent(
    {
      stats: [{ key: "max-health", value: 1200, unit: null }],
      effects: [
        {
          key: "nguyen-luc",
          activation: "PASSIVE",
          grants: [
            { stat: "armor", value: 32, maxValue: 60, unit: null, growth: "LEVEL" },
            { stat: "max-health", value: 400, maxValue: 820, unit: null, growth: "LEVEL" },
          ],
        },
      ],
    } as Parameters<typeof itemReaderContent>[0],
    { description: "+1200 Máu tối đa\nNguyên lực: Tăng 32-60 giáp." },
  )
  assert.deepEqual(
    givenStats(reading).map(({ filter, amount, always }) => [filter.key, amount, always]),
    [
      ["health", "+1200", true],
      ["armor", "+32–60", false],
    ],
  )
})
