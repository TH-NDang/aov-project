import assert from "node:assert/strict"
import { test } from "node:test"
import type { HeroPublishReadiness } from "@/lib/api/publishing-api"
import type { Revision } from "@/lib/hero-types"
import type { PublicHero } from "@/lib/public-heroes"
import { countScopes, filterHeroRows, heroListRows } from "../src/features/publishing/model/hero-list"

const revision = (heroId: string, id: string, state: Revision["state"], rulesetId = "rules"): Revision => ({
  id,
  heroId,
  rulesetId,
  revisionNo: 1,
  state,
  version: 1,
  cause: "CONTENT_CORRECTION",
  sections: {} as Revision["sections"],
  publicationSequence: null,
  publishedAt: null,
  sourceRevisionId: null,
  effectiveFromPatchVariantId: null,
})
const hero = (id: string, name: string, more: Partial<HeroPublishReadiness> = {}): HeroPublishReadiness => ({
  id,
  code: id,
  names: [{ locale: "vi-VN", name }],
  headUrl: null,
  holderId: null,
  formKey: null,
  formIds: [],
  revisions: [revision(id, `${id}-1`, "PUBLISHED")],
  drafts: [],
  ...more,
})
const draft = (id: string) => ({
  revisions: [revision(id, `${id}-1`, "PUBLISHED"), revision(id, `${id}-2`, "DRAFT")],
  drafts: [
    {
      revisionId: `${id}-2`,
      observedStats: false,
      skinsSaved: false,
      profile: null,
      overviewRatings: null,
      combatStats: null,
      skills: null,
      mediaBindings: null,
    },
  ],
})
const change = (heroId: string, overallKind = "BUFF") =>
  ({ id: `change-${heroId}`, heroId, overallKind, changes: [] }) as unknown as NonNullable<
    Parameters<typeof heroListRows>[0]["changes"]
  >[number]
const rowsOf = (sources: Partial<Parameters<typeof heroListRows>[0]>) =>
  heroListRows({ heroes: [], overview: { variants: [] }, locale: "vi-VN", ...sources })
const everyone = { scope: "all", roles: [], positions: [] } as const

test("heroes are sorted by name as Vietnamese reads it", () => {
  const rows = rowsOf({ heroes: [hero("z", "Zuka"), hero("d", "Điêu Thuyền"), hero("e", "Eland"), hero("a", "Ánh")] })
  assert.deepEqual(
    rows.map(({ name }) => name),
    ["Ánh", "Điêu Thuyền", "Eland", "Zuka"],
  )
})

test("a hero with data in two rulesets is listed once, with the draft of either", () => {
  const revisions = [revision("a", "a-1", "PUBLISHED"), revision("a", "a-2", "DRAFT", "other")]
  const rows = rowsOf({ heroes: [hero("a", "Airi", { ...draft("a"), revisions })] })
  assert.equal(rows.length, 1)
  assert.equal(rows[0]!.published, true)
  assert.ok(rows[0]!.draft!.missing > 0)
})

test("the hero that holds forms has no row, and its patch change counts for each form", () => {
  const rows = rowsOf({
    heroes: [hero("flow", "Flowborn", { formIds: ["mage", "tank"] }), hero("mage", "Pháp"), hero("tank", "Đỡ")],
    changes: [change("flow", "NERF"), change("tank", "BUFF")],
  })
  assert.deepEqual(Object.fromEntries(rows.map(({ id, changed }) => [id, changed])), { mage: "NERF", tank: "BUFF" })
})

test("edits count for the version that is worked on, not for one left behind", () => {
  const heroes = [hero("a", "Airi", draft("a")), hero("b", "Batman")]
  const rows = rowsOf({ heroes, unsaved: ["a:a-1", "b:b-1"] })
  assert.deepEqual(
    rows.map(({ unsaved }) => unsaved),
    [false, true],
  )
})

test("the groups count what the patch changed and what is being edited", () => {
  const heroes = [hero("a", "Airi", draft("a")), hero("b", "Batman"), hero("c", "Capheny")]
  const rows = rowsOf({ heroes, changes: [change("c")], unsaved: ["b:b-1"] })
  assert.deepEqual(countScopes(rows), { patch: 1, editing: 2 })
  assert.deepEqual(
    filterHeroRows(rows, { ...everyone, scope: "editing" }, "").map(({ id }) => id),
    ["a", "b"],
  )
})

test("the filters narrow together, and a search ignores accents and reads codes", () => {
  const published = [
    { id: "a", roles: ["ASSASSIN"], positions: ["JUNGLE"] },
    { id: "d", roles: ["MAGE"], positions: ["MID"] },
  ] as unknown as PublicHero[]
  const rows = rowsOf({ heroes: [hero("a", "Airi"), hero("d", "Điêu Thuyền", { code: "diaochan" })], published })
  const found = (...[filter, query]: [Partial<Parameters<typeof filterHeroRows>[1]>, string]) =>
    filterHeroRows(rows, { ...everyone, ...filter }, query).map(({ id }) => id)
  assert.deepEqual(found({ roles: ["MAGE", "ASSASSIN"], positions: ["MID"] }, ""), ["d"])
  assert.deepEqual(found({}, "dieu thuyen"), ["d"])
  assert.deepEqual(found({}, "diaochan"), ["d"])
  assert.deepEqual(found({ warned: new Set(["a"]) }, ""), ["a"])
})
