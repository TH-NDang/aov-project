import assert from "node:assert/strict"
import { test } from "node:test"
import { traitLadder, traitStandings } from "../src/features/hero/model/hero-trait-standing.ts"

const index = [
  {
    code: "DASH",
    heroes: [
      { id: "nakroth", code: "nakroth", rank: 1, tier: 5 },
      { id: "florentino", code: "florentino", rank: 2, tier: 5 },
      { id: "zuka", code: "zuka", rank: null, tier: null },
      { id: "murad", code: "murad", rank: null, tier: null },
    ],
  },
  {
    code: "HARD_CC",
    heroes: [
      { id: "florentino", code: "florentino", rank: 1, tier: 3 },
      { id: "nakroth", code: "nakroth", rank: 2, tier: 2 },
    ],
  },
  { code: "TRUE_DAMAGE", heroes: [{ id: "florentino", code: "florentino", rank: null, tier: null }] },
]

test("a hero's traits come by how high it stands among the heroes sharing each, unranked ones last", () => {
  const standings = traitStandings(
    [
      { code: "TRUE_DAMAGE", skillKeys: ["skill-2-1"] },
      { code: "DASH", skillKeys: ["skill-1-1", "skill-2-1"], detail: "Lướt hai lần" },
      { code: "HARD_CC", skillKeys: ["skill-1-1"] },
    ],
    index,
    "florentino",
  )

  assert.deepEqual(
    standings.map((standing) => [standing.code, standing.rank, standing.of, standing.tier]),
    [
      ["DASH", 2, 4, 5],
      ["HARD_CC", 1, 2, 3],
      ["TRUE_DAMAGE", null, 1, null],
    ],
  )
  assert.equal(standings[0]!.group, "MOBILITY")
  assert.equal(standings[0]!.detail, "Lướt hai lần")
})

test("a trait the index does not know yet still shows, without a place", () => {
  const [standing] = traitStandings([{ code: "SHIELD", skillKeys: [] }], undefined, "florentino")

  assert.equal(standing!.rank, null)
  assert.equal(standing!.of, 1)
})

test("an unknown trait code is left out", () => {
  assert.deepEqual(traitStandings([{ code: "FLYING", skillKeys: [] }], index, "florentino"), [])
})

test("the ladder keeps ranked heroes first and the others in the order the API sent them", () => {
  const ladder = traitLadder([
    { id: "zuka", code: "zuka", rank: null },
    { id: "florentino", code: "florentino", rank: 2 },
    { id: "murad", code: "murad", rank: null },
    { id: "nakroth", code: "nakroth", rank: 1 },
  ])

  assert.deepEqual(
    ladder.map((entry) => entry.id),
    ["nakroth", "florentino", "zuka", "murad"],
  )
})
