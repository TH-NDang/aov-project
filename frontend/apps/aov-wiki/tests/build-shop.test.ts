import assert from "node:assert/strict"
import { test } from "node:test"
import type { ItemGrantedStat, ItemTextStat } from "@aov/ui/lib/item-description"
import type { UsualBuild, UsualPiece } from "../src/lib/usual-build.ts"
import { shelves, usualItems, wareStats, type WareStat } from "../src/features/warehouse/build/build-shop.ts"

const stat = (key: string, value: number) => ({ key, label: key, value, percent: false }) as ItemTextStat
const grant = (key: string, value: number, more: Partial<ItemGrantedStat> = {}) =>
  ({
    key,
    label: key,
    value,
    maxValue: null,
    percent: false,
    growth: null,
    scalings: [],
    durationSeconds: null,
    active: false,
    ...more,
  }) as unknown as ItemGrantedStat

test("an item tells each kind of stat once, in the order of the filters", () => {
  const read = wareStats({
    stats: [stat("maxHealth", 500), stat("healthRegen", 20), stat("physicalAttack", 80)],
    granted: [grant("criticalChance", 25)],
  })
  assert.deepEqual(
    read.map(({ filter, stat }) => [filter.key, stat?.value]),
    [
      ["physical", 80],
      ["crit", 25],
      ["health", 500],
    ],
  )
})

test("a stat an effect gives only for a while is named without an amount", () => {
  const read = wareStats({ stats: [], granted: [grant("movementSpeed", 45, { durationSeconds: 2 })] })
  assert.deepEqual(
    read.map(({ filter, stat }) => [filter.key, stat]),
    [["movement", null]],
  )
})

const ware = (id: string, price: number, tier = 3) => ({ id, content: { price, tier } })
const gives = (amounts: Record<string, Record<string, number | null>>) => (id: string) =>
  Object.entries(amounts[id] ?? {}).map(
    ([key, value]) => ({ filter: { key }, stat: value === null ? null : { value } }) as unknown as WareStat,
  )

test("the shop shelves finished items first and the parts apart, the dearest first", () => {
  const { finished, parts } = shelves([ware("cheap", 1800), ware("sword", 900, 2), ware("dear", 2900)], {
    parts: new Set(["sword"]),
    stat: null,
    statsOf: () => [],
  })
  assert.deepEqual(
    finished.map(({ id }) => id),
    ["dear", "cheap"],
  )
  assert.deepEqual(
    parts.map(({ id }) => id),
    ["sword"],
  )
})

test("with a stat chosen, the items that give the most of it come first and the others leave", () => {
  const { finished } = shelves([ware("some", 2900), ware("none", 2800), ware("most", 1800), ware("at times", 3000)], {
    parts: new Set(),
    stat: "lifesteal",
    statsOf: gives({
      some: { lifesteal: 10 },
      none: { crit: 20 },
      most: { lifesteal: 25 },
      "at times": { lifesteal: null },
    }),
  })
  assert.deepEqual(
    finished.map(({ id }) => id),
    ["most", "some", "at times"],
  )
})

const piece = (id: string, players: number, instead: Record<string, number> = {}): UsualPiece => ({
  id,
  players,
  instead: Object.entries(instead).map(([other, count]) => ({ id: other, players: count })),
})
const way = (name: UsualBuild["way"], players: number, items: UsualPiece[]) =>
  ({ way: name, players, items }) as UsualBuild

test("every item top players hold is told with the share of them who do", () => {
  const usual = [way("LANE", 12, [piece("bow", 9, { spear: 3 }), piece("blade", 8, { spear: 3, shield: 1 })])]
  assert.deepEqual(usualItems(usual, []), [
    { id: "bow", share: 75 },
    { id: "blade", share: 67 },
    { id: "spear", share: 50 },
    { id: "shield", share: 8 },
  ])
})

test("of several ways to play a hero the one closest to the build is told", () => {
  const usual = [way("LANE", 9, [piece("bow", 9)]), way("JUNGLE", 3, [piece("hunt", 3), piece("claw", 2)])]
  assert.deepEqual(
    usualItems(usual, ["hunt"]).map(({ id }) => id),
    ["hunt", "claw"],
  )
  assert.equal(usualItems(usual, [])[0]!.id, "bow")
  assert.deepEqual(usualItems([], ["hunt"]), [])
})
