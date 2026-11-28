import assert from "node:assert/strict"
import { test } from "node:test"
import type { TraitTierHero } from "../src/features/trait-tiers/trait-tiers-api"
import {
  acceptSuggestions,
  kitSummary,
  pickTier,
  shownTier,
  tierChanges,
  tierCounts,
  untiered,
} from "../src/features/trait-tiers/trait-tiers-model"

const hero = (id: string, tier: number | null, suggestedTier: number, extra: Partial<TraitTierHero> = {}) =>
  ({
    id,
    code: id,
    tier,
    suggestedTier,
    rank: null,
    skills: 1,
    passive: false,
    control: null,
    cooldown: null,
    ...extra,
  }) satisfies TraitTierHero

test("a pick shows over the saved tier and is dropped when it matches it again", () => {
  const florentino = hero("florentino", 4, 5)
  const picked = pickTier(new Map(), florentino, 5)

  assert.equal(shownTier(florentino, picked), 5)
  assert.equal(pickTier(picked, florentino, 4).size, 0)
  assert.equal(shownTier(florentino, pickTier(picked, florentino, null)), null)
})

test("accepting suggestions fills only the heroes that still have no tier", () => {
  const heroes = [hero("a", 3, 5), hero("b", null, 4), hero("c", null, 2)]
  const edits = acceptSuggestions(heroes, new Map([["c", 1]]))

  assert.deepEqual(
    [...edits],
    [
      ["c", 1],
      ["b", 4],
    ],
  )
  assert.equal(untiered(heroes, edits), 0)
})

test("the changes sent name the tier the editor read and skip picks that change nothing", () => {
  const heroes = [hero("a", 3, 5), hero("b", null, 4), hero("c", 2, 2)]
  const edits = new Map<string, number | null>([
    ["a", null],
    ["b", 4],
    ["c", 2],
  ])

  assert.deepEqual(tierChanges(heroes, edits), [
    { heroId: "a", tier: null, previousTier: 3 },
    { heroId: "b", tier: 4, previousTier: null },
  ])
})

test("the counts follow the picks, strongest tier first", () => {
  const heroes = [hero("a", 5, 5), hero("b", null, 4), hero("c", 2, 2)]

  assert.deepEqual(
    tierCounts(heroes, new Map([["b", 5]])).map((entry) => entry.count),
    [2, 0, 0, 1, 0],
  )
})

test("the kit summary names the skills, a passive, the control and the cooldown it has", () => {
  assert.equal(
    kitSummary(hero("a", null, 3, { skills: 2, passive: true, control: 1.5, cooldown: 6 })),
    "2 chiêu · bị động · khống 1.5 giây · hồi 6 giây",
  )
  assert.equal(kitSummary(hero("b", null, 3)), "1 chiêu")
})
