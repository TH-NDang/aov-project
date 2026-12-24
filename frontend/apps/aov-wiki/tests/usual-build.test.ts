import assert from "node:assert/strict"
import { test } from "node:test"
import { usualBuilds, type MarketBuilds, type PieceCatalog } from "../src/lib/usual-build.ts"
import type { PublicBuild } from "../src/lib/hero-api.ts"

const GROUPS: Record<string, string> = {
  boots: "toc-chay",
  "other-boots": "toc-chay",
  hunt: "di-rung",
  aid: "phu-tro",
}
/** Enchantments are named by branch and tier, "gold1b" being another tier I of gold; stones by colour, "red-crit". */
const catalog: PieceCatalog = {
  groupOf: (id) => GROUPS[id] ?? "cong",
  branchOf: (id) => id.replace(/\d.*/, ""),
  colorOf: (id) => id.split("-")[0],
}

/** A build by the names of its parts; every id is its own code. */
function build(
  items: string,
  { spell = "flicker", set = "gold1,gold2,gold3,blue1,blue2", arcana = "red-crit*10", places = [1] } = {},
) {
  return {
    contentKey: `${items}|${spell}|${set}|${arcana}`,
    positions: places,
    items: items.split(" ").map((id, at) => ({ slot: at + 1, itemId: id, code: id })),
    enchantments: set.split(",").map((id, at) => ({ slot: at + 1, enchantmentId: id, code: id })),
    arcanaPageId: null,
    arcana: arcana.split(",").map((entry) => {
      const [id, count] = entry.split("*") as [string, string]
      return { arcanaId: id, code: id, quantity: Number(count) }
    }),
    arcanaPageUse: null,
    spellId: spell,
    spellCode: spell,
  } satisfies PublicBuild
}
const market = (regionCode: string, ...builds: PublicBuild[]): MarketBuilds => ({ regionCode, builds })
const ids = (choices: readonly { id: string }[]) => choices.map((choice) => choice.id)

test("nothing is usual while no market has a build", () => {
  assert.deepEqual(usualBuilds([], catalog), [])
  assert.deepEqual(usualBuilds([market("VN")], catalog), [])
})

test("the six most held items are added up over the markets and stand in buying order", () => {
  const [usual] = usualBuilds(
    [
      market("VN", build("sword boots bow axe spear shield"), build("sword boots bow axe spear cape")),
      market("TH", build("sword boots bow axe spear cape"), build("boots sword bow axe spear cape")),
    ],
    catalog,
  )

  assert.equal(usual!.players, 4)
  assert.deepEqual(ids(usual!.items), ["sword", "boots", "bow", "axe", "spear", "cape"])
  assert.deepEqual(
    usual!.items.map((item) => item.players),
    [4, 4, 4, 4, 4, 3],
  )
})

test("a build several players hold counts once for each of them", () => {
  const [usual] = usualBuilds(
    [
      market(
        "VN",
        build("sword boots bow axe spear shield", { places: [1, 3] }),
        build("sword boots bow axe spear cape"),
      ),
    ],
    catalog,
  )

  assert.equal(usual!.players, 3)
  assert.equal(usual!.items.at(-1)!.id, "shield")
  assert.equal(usual!.items.at(-1)!.players, 2)
})

test("only one pair of boots is usual, and the other pair goes in its place", () => {
  const [usual] = usualBuilds(
    [
      market(
        "VN",
        build("sword boots bow axe spear shield", { places: [1, 2, 3] }),
        build("sword other-boots bow axe spear shield", { places: [4, 5] }),
      ),
    ],
    catalog,
  )

  assert.deepEqual(ids(usual!.items), ["sword", "boots", "bow", "axe", "spear", "shield"])
  assert.deepEqual(usual!.items[1]!.instead, [{ id: "other-boots", players: 2 }])
})

test("an item goes under the one its holders are without", () => {
  const [usual] = usualBuilds(
    [
      market(
        "VN",
        build("sword boots bow axe spear shield", { places: [1, 2, 3] }),
        build("sword boots cape axe spear shield", { places: [4, 5] }),
      ),
    ],
    catalog,
  )

  assert.deepEqual(ids(usual!.items.find((item) => item.id === "bow")!.instead), ["cape"])
})

test("jungle and lane are told apart, and a way of one player is left out", () => {
  const usual = usualBuilds(
    [
      market(
        "VN",
        build("boots sword bow axe spear shield", { places: [1, 2, 3] }),
        build("hunt boots sword bow axe spear", { spell: "trung-tri", places: [4, 5] }),
        build("aid boots sword bow axe spear", { places: [6] }),
      ),
    ],
    catalog,
  )

  assert.deepEqual(
    usual.map(({ way, players }) => [way, players]),
    [
      ["LANE", 3],
      ["JUNGLE", 2],
    ],
  )
  assert.equal(usual[1]!.items[0]!.id, "hunt")
})

const SIX = "sword boots bow axe spear shield"
const swaps = (pieces: readonly { id: string; instead: readonly { id: string; players: number }[] }[]) =>
  pieces.map((piece) => [piece.id, ...piece.instead.map((other) => `${other.id} ${other.players}`)].join(" < "))

test("the arcana page nearest to the others is the usual one, and only other stones are told, each by its colour", () => {
  const [usual] = usualBuilds(
    [
      market(
        "VN",
        build(SIX, { arcana: "red-crit*10,green-speed*10" }),
        build(SIX, { arcana: "red-crit*8,red-life*2,green-speed*10" }),
        build(SIX, { arcana: "red-crit*7,red-life*3,green-speed*10" }),
        build(SIX, { arcana: "red-crit*8,red-life*2,green-armour*10" }),
        build(SIX, { arcana: "red-crit*8,red-life*2,green-armour*9,green-speed*1" }),
      ),
    ],
    catalog,
  )

  assert.deepEqual(
    usual!.arcana.map(({ id, quantity, players }) => [id, quantity, players]),
    [
      ["red-crit", 8, 5],
      ["red-life", 2, 4],
      ["green-speed", 10, 4],
    ],
  )
  assert.deepEqual(swaps(usual!.arcana), ["red-crit", "red-life", "green-speed < green-armour 2"])
  assert.equal(usual!.arcana[2]!.instead[0]!.quantity, 10)
})

test("a set that differs in one enchantment tells only that one", () => {
  const [usual] = usualBuilds(
    [
      market(
        "VN",
        build(SIX, { places: [1, 2, 3] }),
        build(SIX, { set: "gold1,gold2,gold3b,blue1,blue2", places: [4, 5] }),
        build(SIX, { set: "gold1,gold2,gold3,blue1,red1", places: [6, 7] }),
      ),
    ],
    catalog,
  )

  assert.deepEqual(swaps(usual!.enchantments), ["gold1", "gold2", "gold3 < gold3b 2", "blue1", "blue2 < red1 2"])
  assert.deepEqual(
    usual!.enchantments.map((entry) => entry.players),
    [7, 7, 5, 7, 5],
  )
})

test("the usual set is one the game allows, whatever sets of another main branch hold", () => {
  const [usual] = usualBuilds(
    [
      market(
        "VN",
        build(SIX, { places: [1, 2, 3] }),
        build(SIX, { set: "red1,red2,red3,gold1,gold2", places: [4] }),
        build(SIX, { set: "red1,red2,red3,gold1,gold2", places: [5] }),
      ),
    ],
    catalog,
  )

  assert.deepEqual(
    usual!.build.enchantments.map((entry) => entry.code),
    ["gold1", "gold2", "gold3", "blue1", "blue2"],
  )
  // Gold is the main branch here, so it is never named for a side slot.
  assert.deepEqual(swaps(usual!.enchantments), ["gold1 < red1 2", "gold2 < red2 2", "gold3 < red3 2", "blue1", "blue2"])
})

test("the most common talent is the usual one, and one a single player takes is left out", () => {
  const [usual] = usualBuilds(
    [
      market(
        "VN",
        build(SIX, { places: [1, 2, 3] }),
        build(SIX, { spell: "sprint", places: [4, 5] }),
        build(SIX, { spell: "heal", places: [6] }),
      ),
    ],
    catalog,
  )

  assert.deepEqual(swaps([usual!.spell!]), ["flicker < sprint 2"])
  assert.equal(usual!.build.spellCode, "flicker")
})

test("what one market holds and the others hardly do is named for it", () => {
  const [usual] = usualBuilds(
    [
      market("VN", build("sword boots bow axe spear shield", { places: [1, 2, 3] })),
      market("ID", build("sword boots bow axe spear cape", { places: [1, 2, 3] })),
    ],
    catalog,
  )

  assert.deepEqual(
    usual!.markets.map(({ regionCode, items, spells }) => [regionCode, ids(items), ids(spells)]),
    [
      ["VN", ["shield"], []],
      ["ID", ["cape"], []],
    ],
  )
})
