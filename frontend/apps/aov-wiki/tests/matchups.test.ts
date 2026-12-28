import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import { boardRacks } from "../src/features/matchups/model/hero-racks.ts"
import type { HeroRow, ItemRow, LaneRow, MatchupFile } from "../src/features/matchups/model/matchup-file.ts"
import { guards, itemIdeas, rolesOf } from "../src/features/matchups/model/matchup-items.ts"
import {
  cardSide,
  figureDays,
  isContested,
  mainCount,
  matchupModel,
  otherHero,
  partnersOf,
  sideOf,
} from "../src/features/matchups/model/matchup-model.ts"
import { placedHeroes, stepName, tierLines, TIER_STEPS } from "../src/features/matchups/model/matchup-tiers.ts"
import {
  CHANGE_WORDS,
  EFFECT_WORDS,
  IDEA_WORDS,
  PHASES,
  REASON_WORDS,
  sideTitle,
  weaknessOf,
} from "../src/features/matchups/model/matchup-words.ts"

const lane = (at: LaneRow[0], step: number, score: number, players = step, listed = players): LaneRow => [
  at,
  step,
  score,
  step,
  step,
  players,
  listed,
]
const hero = (code: string, lanes: LaneRow[], more: Partial<HeroRow> = {}): HeroRow => ({
  code,
  difficulty: 2,
  lanes,
  markets: [],
  events: [-1, [0, 0, 0, 0], [0, 0, 0, 0]],
  phase: [null, [], 0],
  games: 0,
  picks: [],
  ...more,
})
const items: ItemRow[] = [
  { code: "orb", hot: 9, guard: [86, 2], roles: [["MAGE", 9]] },
  { code: "plate", hot: 20, roles: [["TANK", 20]] },
  { code: "cloak", hot: 30, roles: [["SUPPORT", 30]] },
  { code: "rare", hot: 1 },
]
const file: MatchupFile = {
  counted: { latestEvent: "AIC 2026" } as MatchupFile["counted"],
  heroes: [
    hero("murad", [lane("TOP", 7, 1.6), lane("JUNGLE", 11, 0.8)]),
    hero("hayate", [lane("DRAGON", 7, 1.9, 5, 4)], {
      builds: { orb: 2, plate: 12 },
      counted: [["cloak", 30, 20]],
      ideas: [
        ["physical", "", 0, 90, ["orb", "plate", "cloak", "rare"]],
        ["control", "1", 0, 60, ["plate"]],
      ],
    }),
    hero("taara", [lane("TOP", 3, 2.4)]),
    hero("omega", [lane("SUPPORT", 14, 0.1)]),
    hero("gone", [lane("MID", 0, 9)]),
  ],
  items,
  matchups: [
    ["murad", "hayate", 3, 5, 1, 1.4, 3, 3, ["TOP"], [36, 26, 55, 46], ["VN"]],
    ["taara", "hayate", 0, 1, 0, 1, 0, 0, [], [], [], [0, "omega"]],
    ["hayate", "taara", 2, 3, 2, 2.1, 0, 0],
    ["hayate", "murad", 1, 9, 0, 1, 1, 1],
    ["hayate", "gone", 3, 9, 3, 3, 3, 3],
  ],
  kits: [
    ["hayate", "taara", 4, ["trueArmor", "0", ""]],
    ["hayate", "omega", 5, ["trueArmor", "0", ""]],
    ["taara", "murad", 2, ["guard", "2", "3"]],
  ],
  partners: [
    ["hayate", "omega", 20, 8],
    ["gone", "hayate", 90, 8],
  ],
}
const model = matchupModel(file, (code) => code !== "gone")
const hayate = model.heroes.get("hayate")!

test("only the heroes of the catalog stand on the page", () => {
  assert.equal(model.heroes.has("gone"), false)
  assert.deepEqual(
    hayate.beats.map(({ under }) => under),
    ["taara", "murad", "omega"],
  )
  assert.deepEqual(partnersOf(model, "hayate"), [{ hero: "omega", games: 20, usual: 8 }])
})

test("a reason in the abilities joins the figures of its pair, or makes a pair without marks", () => {
  const taara = model.matchups.get("hayate>taara")!
  assert.equal(taara.level, 2)
  assert.deepEqual(taara.kit?.answers, [{ reason: "trueArmor", over: "0", under: "" }])
  assert.equal(model.matchups.get("hayate>omega")!.level, -1)
  assert.deepEqual(model.matchups.get("taara>hayate")!.guess, { alike: "under", heroes: ["omega"] })
  assert.deepEqual(model.matchups.get("murad>hayate")!.year, {
    picked: 36,
    pickedUsual: 26,
    banned: 55,
    bannedUsual: 46,
  })
})

test("a side lists the clearest first and only those its source speaks of", () => {
  const names = (side: "beats" | "beatenBy", source?: Parameters<typeof sideOf>[2]) =>
    sideOf(hayate, side, source).map((matchup) => otherHero(matchup, side))
  assert.deepEqual(names("beats"), ["taara", "murad"])
  assert.deepEqual(names("beatenBy"), ["murad", "taara"])
  assert.deepEqual(names("beatenBy", "ranked"), ["murad"])
  assert.deepEqual(names("beats", "players"), ["murad"])
  assert.equal(mainCount(sideOf(hayate, "beats"), "all"), 4)
})

test("a card leaves out the hero it was opened from, and a guess where the abilities give a reason", () => {
  const card = (without?: string) => cardSide(hayate, "beats", without).map(({ under }) => under)
  assert.deepEqual(card(), ["taara", "murad", "omega"])
  assert.deepEqual(card("taara"), ["murad", "omega"])
  assert.equal(isContested(model, model.matchups.get("hayate>murad")!), true)
  assert.equal(isContested(model, model.matchups.get("hayate>omega")!), false)
})

test("the page says which day a source reaches, and when a newer version is out", () => {
  const counted = { until: "2026-12-27", rankedWeek: ["2026-12-13", "2026-12-19"], listed: "2026-11-07" }
  const days = { ...file.counted, ...counted, adjusted: "2026-12-10" } as MatchupFile["counted"]
  assert.deepEqual(figureDays(days, "all", { code: "2026-12-10" }), {
    until: "2026-12-27",
    adjusted: "2026-12-10",
    missing: undefined,
  })
  assert.equal(figureDays(days, "ranked").until, "2026-12-19")
  assert.equal(figureDays(days, "players").until, "2026-11-07")
  assert.equal(figureDays(days, "events", { code: "2027-01-14" }).missing, "2027-01-14")
})

test("a tier is written with the sign of its step", () => {
  assert.deepEqual([0, 1, 2, 3, 14].map(stepName), ["T0+", "T0", "T0−", "T1+", "T4−"])
})

test("a hero stands once in the ranking of all lanes, and in each of its lanes", () => {
  const codes = (at?: "TOP" | "JUNGLE") => placedHeroes(model, "all", at).map(({ hero }) => hero.code)
  assert.deepEqual(codes(), ["taara", "hayate", "murad", "omega"])
  assert.deepEqual(codes("TOP"), ["taara", "murad"])
  assert.deepEqual(codes("JUNGLE"), ["murad"])
  const lines = tierLines([placedHeroes(model, "all")], "all")
  assert.deepEqual(
    lines.map(({ step, leads }) => [stepName(step), leads]),
    [
      ["T1+", true],
      ["T2", true],
      ["T4−", true],
    ],
  )
})

test("ideas follow what is hot, or what the chosen hero builds", () => {
  const told = (player?: typeof hayate) => itemIdeas(model, hayate, player).map(({ items }) => items)
  // The item with a counted percentage stands above already, and a rare one is no advice.
  assert.deepEqual(told(), [["plate", "orb"]])
  assert.deepEqual(told(hayate), [["plate"]])
  assert.equal(guards(items[0]!), true)
  assert.equal(guards(items[0]!, true), false)
  assert.deepEqual(rolesOf(items[0]!), [["MAGE", 9]])
})

test("the board keeps the order asked for", () => {
  const nameOf = (code: string) =>
    ({ murad: "Murad", hayate: "Hayate", taara: "Taara", omega: "Đại Omega" })[code] ?? code
  const racks = (order: "tier" | "name", word = "", at: "TOP" | null = null) =>
    boardRacks(model, { order, lane: at, word, locale: "vi-VN", nameOf }).map(({ name, heroes }) => [name, ...heroes])
  assert.deepEqual(racks("tier"), [
    ["T1", "taara"],
    ["T2", "hayate", "murad"],
    ["T4", "omega"],
  ])
  assert.deepEqual(racks("name", "", "TOP"), [
    ["M", "murad"],
    ["T", "taara"],
  ])
  // Where the word stands earliest comes first.
  assert.deepEqual(racks("tier", "a"), [["", "taara", "hayate", "omega", "murad"]])
  assert.deepEqual(racks("tier", "nobody"), [])
})

test("words name the side, and where a hero hides", () => {
  const vietnamese = (vi: string) => vi
  assert.equal(sideTitle("beatenBy", "Hayate", vietnamese), "Khắc chế Hayate")
  assert.equal(sideTitle("beats", "Hayate", vietnamese), "Hayate khắc chế")
  assert.equal(
    weaknessOf("reveal", "1", "sinestrea", vietnamese),
    "Tàng hình (chiêu 1), khi lướt tới hoặc đứng yên 2,5 giây",
  )
})

test("the figures of the page hold together", () => {
  const real = JSON.parse(
    readFileSync(new URL("../src/features/matchups/matchups.json", import.meta.url), "utf8"),
  ) as MatchupFile
  const heroes = new Map(real.heroes.map((entry) => [entry.code, entry]))
  const known = new Set(real.items.map(({ code }) => code))
  const shields = new Set(real.items.filter(({ effect }) => effect?.endsWith("Shield")).map(({ code }) => code))
  const pairs = [...real.matchups, ...real.kits].map(([over, under]) => [over, under])
  assert.equal(heroes.size, real.heroes.length)
  for (const [over, under] of pairs) {
    assert.ok(heroes.has(over!) && heroes.has(under!) && over !== under, `${over} > ${under}`)
  }
  assert.equal(new Set(real.matchups.map(([over, under]) => `${over}>${under}`)).size, real.matchups.length)
  // Of two heroes only one beats the other by the figures.
  const sure = new Set(real.matchups.filter(([, , level]) => level > 0).map(([over, under]) => `${over}>${under}`))
  for (const pair of sure) assert.ok(!sure.has(pair.split(">").reverse().join(">")), pair)
  for (const { code, lanes, phase, ideas = [], counted = [], changes = [], steals } of real.heroes) {
    assert.ok(lanes.length, code)
    for (const [, ...row] of lanes) for (const step of [row[0], ...row.slice(2)]) assert.ok(step! < TIER_STEPS, code)
    if (phase[0]) assert.ok(PHASES[phase[0]], code)
    for (const [, kind] of changes) assert.ok(CHANGE_WORDS[kind], code)
    for (const [item] of counted) assert.ok(known.has(item), `${code}: ${item}`)
    for (const [kind, , , , all] of ideas) {
      assert.ok(IDEA_WORDS[kind], `${code}: ${kind}`)
      for (const item of all) assert.ok(known.has(item), `${code}: ${item}`)
    }
    const kinds = ideas.map(([kind]) => kind)
    // True damage goes through shields, and items against healing do nothing to stolen life.
    if (kinds.includes("trueDamage")) {
      assert.ok(!kinds.includes("health"), code)
      for (const [, , , , all] of ideas) assert.ok(!all.some((item) => shields.has(item)), code)
    }
    if (steals) assert.ok(!kinds.includes("healing"), code)
  }
  for (const { code, effect } of real.items) if (effect) assert.ok(EFFECT_WORDS[effect], code)
  for (const [, , , ...reasons] of real.kits) for (const [reason] of reasons) assert.ok(REASON_WORDS[reason], reason)
})
