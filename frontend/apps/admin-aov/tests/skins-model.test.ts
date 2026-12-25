import assert from "node:assert/strict"
import { describe, it } from "node:test"
import type { ReleaseDate } from "../src/lib/api/publishing-api"
import {
  editorPath,
  groupRows,
  groupsInView,
  knownEnglish,
  sheetGroups,
  viewCounts,
  type SkinSheet,
} from "../src/features/skins/skins-model"

const hero = (
  id: string,
  name: string,
  more: { holderId?: string; formIds?: string[]; state?: string } = {},
): Parameters<typeof sheetGroups>[0][number] => ({
  id,
  code: id,
  names: [{ locale: "vi-VN", name }],
  headUrl: null,
  holderId: more.holderId ?? null,
  formIds: more.formIds ?? [],
  revisions: [{ state: more.state ?? "PUBLISHED" }],
})
const heroes = [
  hero("valhein", "Valhein"),
  hero("flowborn", "Flowborn", { formIds: ["flowborn-ad", "flowborn-mid"] }),
  hero("flowborn-mid", "Flowborn Pháp sư", { holderId: "flowborn" }),
  hero("flowborn-ad", "Flowborn Xạ thủ", { holderId: "flowborn" }),
]
const skin = (heroId: string, skinKey: string, name: string, english?: string, rarityCode?: string) => ({
  heroId,
  skinKey,
  rarityCode,
  names: [{ locale: "vi-VN", name }, ...(english ? [{ locale: "en-US", name: english }] : [])],
})
const sheet: SkinSheet = {
  skins: [
    skin("valhein", "valhein-2", "Thợ săn", "Hunter", "a"),
    skin("valhein", "valhein-1", "Chiến thần", undefined, "ss"),
    skin("flowborn-ad", "flowborn-ad-1", "Dạ hội", "Dạ hội"),
  ],
  badges: [
    { code: "a", name: "Bậc A" },
    { code: "ss", name: "Bậc SS" },
  ],
}
const release = (heroId: string, skinKey: string | null, reviewedAt: string | null = null): ReleaseDate => ({
  heroId,
  skinKey,
  releasedOn: "2026-04-08",
  datePrecision: "DAY",
  sources: [],
  reviewedAt,
  version: 0,
  updatedAt: "2026-12-10T00:00:00Z",
})
const titles = (groups: ReturnType<typeof sheetGroups>) => groups.flatMap(groupRows).map((row) => row.title)

describe("the sheet of skins", () => {
  it("lists heroes by name, each with its own date and its skins in the order of the hero's page", () => {
    const groups = sheetGroups(heroes, sheet, [])

    assert.deepEqual(
      groups.map((group) => group.name),
      ["Flowborn", "Valhein"],
    )
    assert.deepEqual(titles(groups.slice(1)), ["Valhein", "Thợ săn", "Chiến thần"])
  })

  it("dates a hero with forms form by form, never the hero holding them", () => {
    const [flowborn] = sheetGroups(heroes, sheet, [])

    assert.deepEqual(
      flowborn!.heroes.map((row) => row.heroId),
      ["flowborn-ad", "flowborn-mid"],
    )
    assert.deepEqual(
      flowborn!.skins.map((row) => row.title),
      ["Dạ hội"],
    )
  })

  it("leaves out a hero readers cannot see yet", () => {
    const groups = sheetGroups([hero("draft", "Bản nháp", { state: "DRAFT" })], { skins: [], badges: [] }, [])

    assert.deepEqual(groups, [])
  })

  it("keeps a recorded release whose skin is not on the Wiki, so it can still be reviewed", () => {
    const groups = sheetGroups(heroes, sheet, [release("valhein", "valhein-hidden")])

    assert.deepEqual(titles(groupsInView(groups, "wait", "")), ["valhein-hidden"])
  })

  it("counts what each view still has to do", () => {
    const groups = sheetGroups(heroes, sheet, [
      release("valhein", "valhein-1"),
      release("flowborn-ad", null, "2026-12-10T08:00:00Z"),
    ])

    assert.deepEqual(viewCounts(groups, ""), { date: 4, wait: 1, english: 2, badge: 1, all: 3 })
  })

  it("takes a Vietnamese name repeated in English as one still to translate", () => {
    const groups = sheetGroups(heroes, sheet, [])

    assert.deepEqual(titles(groupsInView(groups, "english", "")), ["Dạ hội", "Chiến thần"])
  })

  it("finds lines by hero, badge or either name without accents", () => {
    const groups = sheetGroups(heroes, sheet, [])
    const found = (query: string) => titles(groupsInView(groups, "all", query))

    assert.deepEqual(found("bac ss"), ["Chiến thần"])
    assert.deepEqual(found("hunter"), ["Thợ săn"])
    assert.equal(found("valhein").length, 3)
  })

  it("knows the English of a name from another skin that has it", () => {
    assert.deepEqual([...knownEnglish(sheetGroups(heroes, sheet, []))], [["Thợ săn", "Hunter"]])
  })

  it("opens a skin on the hero's skins tab at that skin", () => {
    assert.equal(editorPath({ heroId: "valhein", skinKey: "valhein-1" }), "/hero/valhein?tab=skins&skin=valhein-1")
    assert.equal(editorPath({ heroId: "valhein", skinKey: null }), "/hero/valhein")
  })
})
