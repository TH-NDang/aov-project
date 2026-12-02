import assert from "node:assert/strict"
import { test } from "node:test"
import type { Reference, SuggestedPart } from "@aov/community-contracts"
import {
  arcanaPage,
  emblemSet,
  firstCombo,
  sameEntries,
  suggested,
  suggestionSource,
} from "../src/features/esports/model/suggestions"

const ref = (id: string, name: string, more: Partial<Reference> = {}): Reference => ({ id, code: id, name, ...more })
const HEROES = [ref("valhein", "Valhein"), ref("violet", "Violet"), ref("yorn", "Yorn")]
const part = (more: Partial<SuggestedPart> = {}): SuggestedPart => ({
  basis: "HERO",
  games: 3,
  heroes: [],
  picks: [{ id: "flicker", games: 3 }],
  ...more,
})
const valhein = { name: "Valhein", roles: ["MARKSMAN"], lane: "DRAGON" as const }

test("the source of a suggestion says whose games it reads", () => {
  assert.equal(suggestionSource(part(), valhein, HEROES), "3 trận của Valhein")
  assert.equal(
    suggestionSource(part({ basis: "RELATED", heroes: ["violet", "yorn", "valhein", "gone"] }), valhein, HEROES),
    "Tướng giống: Violet, Yorn +1",
  )
  assert.equal(suggestionSource(part({ basis: "RELATED", heroes: ["gone"] }), valhein, HEROES), "Tướng giống")
  assert.equal(suggestionSource(part({ basis: "NATURE" }), valhein, HEROES), "Theo vai trò: Xạ thủ · Đường Rồng")
  assert.equal(suggestionSource(part({ basis: "NATURE" }), { name: "?", roles: [] }, HEROES), "Theo vai trò")
})

test("a part with nothing to suggest has no source", () => {
  assert.equal(suggestionSource(undefined, valhein, HEROES), null)
  assert.equal(suggestionSource(part({ picks: [] }), valhein, HEROES), null)
  assert.equal(suggestionSource(part({ basis: "NONE" }), valhein, HEROES), null)
})

test("suggestions keep their order, skip what the catalogue lacks or the caller leaves out, and stop at the limit", () => {
  const items = [ref("bow", "Cung", { tier: 3 }), ref("claw", "Vuốt", { tier: 3 }), ref("blade", "Lưỡi", { tier: 2 })]
  const picks = ["gone", "claw", "blade", "bow"].map((id, at) => ({ id, games: 4 - at }))
  const ids = (limit: number, keep?: (pick: { id: string }, item: Reference) => boolean) =>
    suggested(part({ picks }), items, limit, keep).map(({ reference }) => reference.id)

  assert.deepEqual(ids(5), ["claw", "blade", "bow"])
  assert.deepEqual(ids(2), ["claw", "blade"])
  assert.deepEqual(
    ids(5, (_, item) => item.tier === 3),
    ["claw", "bow"],
  )
  assert.deepEqual(suggested(undefined, items, 3), [])
})

test("a whole set of emblems is made of what the catalogue holds and the game allows, or of nothing", () => {
  const emblems = [
    ref("main-1", "Chính I", { tier: 1, branchCode: "abyss" }),
    ref("main-2", "Chính II", { tier: 2, branchCode: "abyss" }),
    ref("main-3", "Chính III", { tier: 3, branchCode: "abyss" }),
    ref("main-1b", "Chính I khác", { tier: 1, branchCode: "abyss" }),
    ref("side-1", "Phụ I", { tier: 1, branchCode: "forest" }),
    ref("side-1b", "Phụ I cùng nhánh", { tier: 1, branchCode: "forest" }),
    ref("side-2", "Phụ II", { tier: 2, branchCode: "forest" }),
    ref("light-1", "Phụ I khác nhánh", { tier: 1, branchCode: "light" }),
    ref("light-2", "Phụ II khác nhánh", { tier: 2, branchCode: "light" }),
  ]
  const main = [
    { id: "main-1", games: 2, primary: true, tier: 1 },
    { id: "main-2", games: 2, primary: true, tier: 2 },
    { id: "main-3", games: 2, primary: true, tier: 3 },
  ]
  const combo = (...side: string[]) => ({
    games: 2,
    picks: [...main, ...side.map((id) => ({ id, games: 2, primary: false }))],
  })
  assert.deepEqual(emblemSet(combo("side-1", "side-2"), emblems)?.slice(3), [
    { selection: { id: "side-1", name: "Phụ I" }, primary: false, tier: 1, branchCode: "forest" },
    { selection: { id: "side-2", name: "Phụ II" }, primary: false, tier: 2, branchCode: "forest" },
  ])
  assert.equal(emblemSet(combo("side-1", "gone"), emblems), null, "the catalogue lacks one")
  assert.equal(emblemSet(combo("side-1", "light-1"), emblems)?.length, 5, "tier I of two branches make a set")
  assert.equal(emblemSet(combo("side-1", "side-1b"), emblems), null, "two tier I of one branch never make a set")
  assert.equal(emblemSet(combo("side-2", "light-2"), emblems), null, "two tier II never make a set")
  assert.equal(emblemSet(combo("side-1", "light-2"), emblems), null, "a tier II goes with the tier I of its branch")
  assert.equal(emblemSet(combo("main-1b", "side-1"), emblems), null, "no secondary pick of the main branch")
  assert.equal(emblemSet(combo("side-1"), emblems), null, "a set has both secondary places filled")
})

test("a whole page of arcana needs a colour and a count for every stone", () => {
  const stones = [ref("red", "Đỏ", { color: "RED" }), ref("odd", "Lạ", { color: "BLUE" })]
  assert.deepEqual(arcanaPage({ games: 2, picks: [{ id: "red", games: 2, count: 10 }] }, stones), [
    { selection: { id: "red", name: "Đỏ" }, color: "RED", count: 10 },
  ])
  assert.equal(arcanaPage({ games: 2, picks: [{ id: "red", games: 2 }] }, stones), null, "no count")
  assert.equal(arcanaPage({ games: 2, picks: [{ id: "odd", games: 2, count: 10 }] }, stones), null, "no colour")
  assert.equal(arcanaPage({ games: 2, picks: [{ id: "gone", games: 2, count: 10 }] }, stones), null, "no stone")
})

test("the first combo the catalogue holds all of is the one offered", () => {
  const stones = [ref("red", "Đỏ", { color: "RED" })]
  const combos = [
    { games: 3, picks: [{ id: "gone", games: 3, count: 10 }] },
    { games: 2, picks: [{ id: "red", games: 2, count: 10 }] },
  ]
  const found = firstCombo(part({ combos }), (combo) => arcanaPage(combo, stones))
  assert.equal(found?.combo.games, 2)
  assert.equal(
    firstCombo(part(), (combo) => arcanaPage(combo, stones)),
    null,
  )
})

test("two lists hold the same entries whatever their order", () => {
  const key = (entry: { id: string }) => entry.id
  assert.ok(sameEntries([{ id: "a" }, { id: "b" }], [{ id: "b" }, { id: "a" }], key))
  assert.ok(!sameEntries([{ id: "a" }], [{ id: "a" }, { id: "b" }], key))
  assert.ok(!sameEntries([{ id: "a" }, { id: "b" }], [{ id: "a" }, { id: "c" }], key))
})
