import assert from "node:assert/strict"
import { test } from "node:test"
import { usualBuilds, type MarketBuilds } from "../src/lib/usual-build.ts"
import type { PublicBuild } from "../src/lib/hero-api.ts"

const GROUPS: Record<string, string> = {
  boots: "toc-chay",
  "other-boots": "toc-chay",
  hunt: "di-rung",
  aid: "phu-tro",
}
const groupOf = (id: string) => GROUPS[id] ?? "cong"

/** A build by the names of its parts; every id is its own code. */
function build(items: string, { spell = "flicker", set = "a,b,c,x,y", arcana = "red*10", places = [1] } = {}) {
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
  assert.deepEqual(usualBuilds([], groupOf), [])
  assert.deepEqual(usualBuilds([market("VN")], groupOf), [])
})

test("the six most held items are added up over the markets and stand in buying order", () => {
  const [usual] = usualBuilds(
    [
      market("VN", build("sword boots bow axe spear shield"), build("sword boots bow axe spear cape")),
      market("TH", build("sword boots bow axe spear cape"), build("boots sword bow axe spear cape")),
    ],
    groupOf,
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
    groupOf,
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
    groupOf,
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
    groupOf,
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
    groupOf,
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

test("the arcana page nearest to the others is the usual one", () => {
  const six = "sword boots bow axe spear shield"
  const [usual] = usualBuilds(
    [
      market(
        "VN",
        build(six, { arcana: "red*10" }),
        build(six, { arcana: "red*8,ruby*2" }),
        build(six, { arcana: "red*7,ruby*3" }),
        build(six, { arcana: "jade*10" }),
      ),
    ],
    groupOf,
  )

  assert.deepEqual(usual!.arcana, [
    { id: "red", quantity: 8, players: 3 },
    { id: "ruby", quantity: 2, players: 2 },
  ])
})

test("the usual side enchantments are those of the usual branch, so the set can be opened as a build", () => {
  const six = "sword boots bow axe spear shield"
  const [usual] = usualBuilds(
    [
      market(
        "VN",
        build(six, { set: "a,b,c,x,y", places: [1, 2] }),
        build(six, { set: "a,b,c,p,q", places: [3] }),
        build(six, { set: "p,o,r,a,b", places: [4] }),
        build(six, { set: "p,s,t,a,b", places: [5] }),
        build(six, { set: "p,u,v,a,b", places: [6] }),
      ),
    ],
    groupOf,
  )

  assert.deepEqual(usual!.side[0]!.ids, ["x", "y"])
  assert.deepEqual(
    usual!.build.enchantments.map((entry) => entry.code),
    ["a", "b", "c", "x", "y"],
  )
  assert.equal(usual!.build.spellCode, "flicker")
})

test("what one market holds and the others hardly do is named for it", () => {
  const [usual] = usualBuilds(
    [
      market("VN", build("sword boots bow axe spear shield", { places: [1, 2, 3] })),
      market("ID", build("sword boots bow axe spear cape", { places: [1, 2, 3] })),
    ],
    groupOf,
  )

  assert.deepEqual(
    usual!.markets.map(({ regionCode, items, spells }) => [regionCode, ids(items), ids(spells)]),
    [
      ["VN", ["shield"], []],
      ["ID", ["cape"], []],
    ],
  )
})
