import assert from "node:assert/strict"
import test from "node:test"
import { HERO_STAT_TERMS } from "@aov/ui/lib/hero-stat-terms"
import { HERO_RULES } from "../src/lib/stat-limits/hero-rules.ts"
import { namesIn, piecesOf, plainNamesIn } from "../src/lib/stat-limits/piece-names.ts"
import { sharedPassives } from "../src/lib/stat-limits/shared-passives.ts"
import { STAT_LIMITS, statLimitPath } from "../src/lib/stat-limits/stat-limits.ts"
import { STAT_SUMS } from "../src/lib/stat-limits/stat-sums.ts"
import { statLimitsBody } from "../src/lib/seo/stat-limits-body.ts"

const pieces = new Map([
  ["item:quy-kiem", { name: "Quỷ kiếm", id: "85df7a0b" }],
  ["hero:thorne", { name: "Thorne" }],
])

test("a line names its items and heroes as the catalog does, as a reference where the name opens a card", () => {
  const line = "{item:quy-kiem} trên {hero:thorne}, không phải {item:mon-da-bo}"
  assert.equal(namesIn(line, pieces), "<ref=item:85df7a0b>Quỷ kiếm</ref> trên Thorne, không phải mon da bo")
  assert.equal(plainNamesIn(line, pieces), "Quỷ kiếm trên Thorne, không phải mon da bo")
  assert.deepEqual(piecesOf(line), ["item:quy-kiem", "hero:thorne", "item:mon-da-bo"])
})

const effect = (key: string, unique = true) => ({ key, unique, activation: "PASSIVE" as const })
const item = (code: string, categoryCode: string, effects: ReturnType<typeof effect>[], tier = 3) => ({
  code,
  content: { tier, categoryCode, effects },
})

test("a passive is shared when two finished items a hero can hold together carry it", () => {
  const shared = sharedPassives([
    item("kiem-muramasa", "cong", [effect("xuyen-thau")]),
    item("diet-than-cung", "cong", [effect("xuyen-thau"), effect("linh-tien")]),
    // Built into the two above, never beside them at the end.
    item("huyet-cung", "cong", [effect("xuyen-thau")], 2),
    // A hero holds one jungle item, so these never meet.
    item("guom-loki", "di-rung", [effect("lung-diet"), effect("suc-manh-nguyen-to")]),
    item("riu-leviathan", "di-rung", [effect("lung-diet")]),
    item("guom-tan-the", "phep", [effect("suc-manh-nguyen-to")]),
    // Not unique: both work.
    item("a", "thu", [effect("te-tai", false)]),
    item("b", "thu", [effect("te-tai", false)]),
  ])
  assert.deepEqual(
    shared.map(({ key, items }) => [key, items.map(({ code }) => code)]),
    [
      ["xuyen-thau", ["kiem-muramasa", "diet-than-cung"]],
      ["suc-manh-nguyen-to", ["guom-loki", "guom-tan-the"]],
    ],
  )
})

test("every row has its own anchor, a term of the glossary and both languages naming the same things", () => {
  const ids = [...STAT_LIMITS, ...STAT_SUMS].map(({ id }) => id)
  assert.equal(new Set(ids).size, ids.length)
  const terms = new Set(Object.values(HERO_STAT_TERMS))
  for (const term of STAT_LIMITS.flatMap((limit) => limit.terms)) assert.ok(terms.has(term), term)
  const lines = [...STAT_LIMITS, ...STAT_SUMS].flatMap((row) => row.lines)
  for (const { words } of [...lines, ...HERO_RULES.map(({ line }) => line)])
    assert.deepEqual(piecesOf(words[0]).sort(), piecesOf(words[1]).sort(), words[1])
  assert.equal(new Set(HERO_RULES.map(({ hero }) => hero)).size, HERO_RULES.length)
  assert.equal(statLimitPath("attack-speed"), "/stat-limits#attack-speed")
})

test("the page in plain words carries the figures and the heroes the catalog has", () => {
  const body = statLimitsBody("vi-VN", pieces)
  assert.match(body, /<h2>Tốc đánh<\/h2><p>Tối đa: 200%<\/p>/)
  assert.match(body, /<a href="\/hero\/thorne">Thorne<\/a>: /)
  assert.doesNotMatch(body, /[{}]|<ref/)
})
