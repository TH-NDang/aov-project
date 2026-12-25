import assert from "node:assert/strict"
import { test } from "node:test"
import { sharedArcana, usualBuilds, type MarketBuilds, type PieceCatalog } from "../src/lib/usual-build.ts"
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

test("each colour of the arcana tells how its ten places are filled, pairs whole", () => {
  const [usual] = usualBuilds(
    [
      market(
        "VN",
        build(SIX, { arcana: "red-crit*10,green-speed*10", places: [1, 2, 3] }),
        build(SIX, { arcana: "red-life*4,red-crit*6,green-speed*10" }),
        build(SIX, { arcana: "red-crit*6,red-life*4,green-armour*10" }),
        build(SIX, { arcana: "red-crit*7,red-life*3,green-speed*10" }),
        build(SIX, { arcana: "red-crit*5,red-life*4,red-armour*1,green-speed*10", places: [4, 5] }),
      ),
    ],
    catalog,
  )

  assert.deepEqual(usual!.arcana, [
    {
      color: "red",
      stones: [{ id: "red-crit", quantity: 10 }],
      players: 3,
      instead: [
        {
          stones: [
            { id: "red-crit", quantity: 6 },
            { id: "red-life", quantity: 4 },
          ],
          players: 3,
        },
        {
          stones: [
            { id: "red-crit", quantity: 5 },
            { id: "red-life", quantity: 4 },
            { id: "red-armour", quantity: 1 },
          ],
          players: 2,
        },
      ],
    },
    {
      color: "green",
      stones: [{ id: "green-speed", quantity: 10 }],
      players: 7,
      instead: [{ stones: [{ id: "green-armour", quantity: 10 }], players: 1 }],
    },
  ])
  assert.deepEqual(
    usual!.build.arcana.map((entry) => [entry.code, entry.quantity]),
    [
      ["red-crit", 10],
      ["green-speed", 10],
    ],
  )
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
  assert.deepEqual(swaps(usual!.enchantments), [
    "gold1 < red1 2",
    "gold2 < red2 2",
    "gold3 < red3 2",
    "blue1 < gold1 2",
    "blue2 < gold2 2",
  ])
})

test("sets that differ in one enchantment are told once, place by place, and every place adds up to all players", () => {
  const [usual] = usualBuilds(
    [
      market(
        "VN",
        build(SIX, { places: [1, 2, 3, 4] }),
        build(SIX, { set: "red1,red2,red3,blue1,blue2", places: [5] }),
        build(SIX, { set: "red1,red2,red3,blue1,green1", places: [6] }),
        build(SIX, { set: "gold1,gold2,gold3,red1,green1", places: [7] }),
        build(SIX, { set: "gold1,gold2,gold3,green1,red1", places: [8] }),
        build(SIX, { set: "gold1,gold2,gold3,green1,blue1" }),
      ),
    ],
    catalog,
  )

  // A pair of side ones is the same in either order, so green1 is told in one place only.
  assert.deepEqual(swaps(usual!.enchantments), [
    "gold1 < red1 2",
    "gold2 < red2 2",
    "gold3 < red3 2",
    "blue1 < red1 2",
    "blue2 < green1 4",
  ])
  for (const place of usual!.enchantments) {
    assert.equal(
      place.instead.reduce((sum, other) => sum + other.players, place.players),
      usual!.players,
    )
  }
})

test("of the sets the game allows the usual one holds what most players have in each place", () => {
  const [usual] = usualBuilds(
    [
      market(
        "VN",
        build(SIX, { set: "gold1,gold2,gold3,blue1,blue2" }),
        build(SIX, { set: "gold1b,gold2,gold3,blue1,blue2" }),
        build(SIX, { set: "gold1c,gold2b,gold3,blue1,blue2" }),
        build(SIX, { set: "red1,red2,red3,blue1,blue2", places: [4, 5, 6] }),
      ),
    ],
    catalog,
  )

  // As many main in gold as in red, but no two of those agree on the first.
  assert.deepEqual(
    usual!.enchantments.map(({ id, players }) => [id, players]),
    [
      ["red1", 3],
      ["red2", 3],
      ["red3", 3],
      ["blue1", 6],
      ["blue2", 6],
    ],
  )
})

test("each player counts once in the place of an item, however many items they change", () => {
  const [usual] = usualBuilds(
    [
      market(
        "VN",
        build("sword boots bow axe spear shield", { places: [1, 2, 3, 4] }),
        build("sword boots cape axe spear helm", { places: [5, 6] }),
        build("sword boots cape axe spear shield"),
      ),
    ],
    catalog,
  )

  // Three hold the cape and two of them the helm as well: never both under the bow.
  assert.deepEqual(swaps(usual!.items), ["sword", "boots", "bow < cape 3", "axe", "spear", "shield < helm 2"])
  for (const item of usual!.items) {
    assert.equal(
      item.instead.reduce((sum, other) => sum + other.players, item.players),
      usual!.players,
    )
  }
})

test("a second copy of a usual item is told in the place it fills", () => {
  const [usual] = usualBuilds(
    [market("VN", build(SIX, { places: [1, 2] }), build("sword boots bow axe axe shield"))],
    catalog,
  )

  assert.deepEqual(swaps(usual!.items), ["sword", "boots", "bow", "axe", "spear < axe 1", "shield"])
})

test("of equal choices the one more players of the hero take in other ways comes first", () => {
  const support = "aid boots sword bow axe spear"
  const [, usual] = usualBuilds(
    [
      market(
        "VN",
        build(SIX, { spell: "sprint", places: [1, 2, 3, 4] }),
        build(support, { spell: "heal" }),
        build(support, { spell: "sprint", set: "gold1,gold2,gold3b,blue1,blue2" }),
        build(support, { spell: "flicker" }),
      ),
    ],
    catalog,
  )

  assert.equal(usual!.way, "SUPPORT")
  assert.deepEqual(swaps([usual!.spell!]), ["sprint < heal 1 < flicker 1"])
  assert.equal(usual!.enchantments[2]!.players, 2)
  assert.deepEqual(swaps(usual!.enchantments.slice(2, 3)), ["gold3 < gold3b 1"])
})

test("arcana every way fills alike is told once for everyone, and not where a way differs", () => {
  const ways = (jungle: string) => [
    market(
      "VN",
      build(SIX, { arcana: "red-crit*10,green-speed*10", places: [1, 2, 3] }),
      build(SIX, { spell: "trung-tri", arcana: `red-crit*10,${jungle}*10`, places: [4, 5] }),
    ),
  ]

  assert.deepEqual(
    sharedArcana(ways("green-speed"), catalog)?.map(({ color, players }) => [color, players]),
    [
      ["red", 5],
      ["green", 5],
    ],
  )
  assert.equal(sharedArcana(ways("green-armour"), catalog), null)
  assert.equal(sharedArcana([market("VN", build(SIX, { places: [1, 2] }))], catalog), null)
  assert.equal(sharedArcana([], catalog), null)
})
