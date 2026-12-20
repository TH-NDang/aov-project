import assert from "node:assert/strict"
import { test } from "node:test"
import type {
  ArcanaAllocation,
  EnchantmentAllocation,
  HeroBuilds,
  Participant,
  PublishedGame,
} from "@aov/community-contracts"
import { kitGames, partsCatalog, playerKit } from "../src/lib/player-kit.ts"
import { catalogOf, participant, reference } from "./fixtures/loadout.ts"

const emblem = (id: string, primary: boolean, tier: number): EnchantmentAllocation => ({
  selection: { id },
  primary,
  tier,
})
const stone = (id: string, count: number, color: ArcanaAllocation["color"] = "RED"): ArcanaAllocation => ({
  selection: { id },
  count,
  color,
})

/** A game of which only the seats and the catalogue matter, the player's seat on the blue side. */
const game = (id: string, seat: Partial<Participant>, other: Partial<Participant> = {}): PublishedGame =>
  ({
    id,
    catalog: catalogOf({ enchantments: [reference("war", 3, `War of ${id}`)] }),
    content: {
      sides: [
        { side: "BLUE", teamId: "a", bans: [], participants: [participant({ playerId: "p", ...seat })] },
        { side: "RED", teamId: "b", bans: [], participants: [participant({ playerId: "q", ...other })] },
      ],
    },
  }) as unknown as PublishedGame

const whole = (main: string): Partial<Participant> => ({
  enchantments: {
    status: "KNOWN",
    entries: [emblem(main, true, 3), emblem("b", true, 2), emblem("a", true, 1), emblem("d", false, 1)],
  },
})

const builds = (...games: [string, number | null][]): HeroBuilds => ({
  spells: [],
  enchantments: [],
  items: [],
  builds: games.map(([gameId, enchantment]) => ({ gameId, enchantment, items: [] })),
})

test("the emblems and arcana of a player are read from their newest games whose builds show an emblem", () => {
  const shown = builds(["g1", 0], ["g2", null], ["g3", 0], ["g4", 0], ["other", 0])

  assert.deepEqual(kitGames(shown, ["g4", "g3", "g2", "g1"]), ["g4", "g3", "g1"])
  assert.deepEqual(kitGames(shown, ["g4", "g3", "g2", "g1"], 2), ["g4", "g3"])
})

test("the same emblem set in two games is one choice of two games, named as the newest game names it", () => {
  const kit = playerKit([game("new", whole("war")), game("old", whole("war")), game("odd", whole("calm"))], "p")

  assert.deepEqual(
    kit.sets.map(({ value, games }) => [value.main[0]?.selection.id, games]),
    [
      ["war", 2],
      ["calm", 1],
    ],
  )
  assert.equal(kit.sets[0]?.catalog.enchantments[0]?.name, "War of new")
  assert.equal(kit.setGames, 3)
})

test("a game that recorded only the main emblem is not taken for a whole set with that emblem", () => {
  const older: Partial<Participant> = { enchantments: { status: "PARTIAL", entries: [emblem("war", true, 3)] } }
  const kit = playerKit([game("new", whole("war")), game("old", older)], "p")

  assert.deepEqual(
    kit.sets.map(({ value, games }) => [value.whole, games]),
    [
      [true, 1],
      [false, 1],
    ],
  )
})

test("an arcana page is the same page only with the same stones the same number of times", () => {
  const page = (...stones: ArcanaAllocation[]): Partial<Participant> => ({
    arcana: { status: "KNOWN", entries: stones },
  })
  const kit = playerKit(
    [
      game("g1", page(stone("edge", 10), stone("haste", 10, "PURPLE"))),
      game("g2", page(stone("haste", 10, "PURPLE"), stone("edge", 10))),
      game("g3", page(stone("edge", 6), stone("blood", 4), stone("haste", 10, "PURPLE"))),
      game("g4", {}),
    ],
    "p",
  )

  assert.deepEqual(
    kit.pages.map(({ value, games }) => [value.map(({ selection, count }) => `${selection.id}×${count}`), games]),
    [
      [["edge×10", "haste×10"], 2],
      [["edge×6", "blood×4", "haste×10"], 1],
    ],
  )
  assert.equal(kit.pageGames, 3)
})

test("only the player's own seat counts, and a game they are not in counts for nothing", () => {
  const kit = playerKit([game("g1", {}, whole("war")), game("g2", { playerId: "x" }, whole("war"))], "p")

  assert.deepEqual([kit.sets, kit.setGames, kit.pageGames], [[], 0, 0])
})

test("parts of a hero's builds named by id become a catalogue that draws them; those named alone stay out", () => {
  const catalog = partsCatalog({
    spells: [{ id: "flash", name: "Tốc biến" }],
    enchantments: [],
    items: [{ id: "boots", name: "Giày", iconUrl: "boots.png", tier: 2 }, { name: "Món lạ" }],
    builds: [],
  })

  assert.deepEqual(
    [catalog.items.map(({ id, iconUrl, tier }) => [id, iconUrl, tier]), catalog.spells.map(({ name }) => name)],
    [[["boots", "boots.png", 2]], ["Tốc biến"]],
  )
})
