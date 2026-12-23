import assert from "node:assert/strict"
import { test } from "node:test"
import type { RecordedChangeSet } from "../src/features/publishing/components/patch-changes/patch-change-lines"
import {
  aimLine,
  lineKind,
  lineTarget,
  nameLineField,
  newLine,
} from "../src/features/publishing/model/patch-changes/change-line-model"
import {
  changedParts,
  draftContent,
  draftKind,
  draftPreview,
  draftProblems,
  recordedDraft,
} from "../src/features/publishing/model/patch-changes/hero-draft"
import { heroGroups } from "../src/features/patch/hero-groups"
import type { Skill } from "../src/lib/hero-types"

const skill = (skillKey: string, kind: Skill["kind"], displayOrder: number): Skill => ({
  skillKey,
  kind,
  formKey: null,
  displayOrder,
  iconAssetId: null,
  translations: [],
  effects: [],
})
const skills = [skill("skill-0-1", "PASSIVE", 0), skill("skill-1-1", "ACTIVE", 1), skill("skill-2-1", "ACTIVE", 2)]

const change = (part: Partial<RecordedChangeSet> = {}): RecordedChangeSet => ({
  id: "change",
  heroId: "airi",
  heroCode: "airi",
  overallKind: "ADJUSTMENT",
  fromHeroRevisionId: null,
  toHeroRevisionId: null,
  summary: "Đổi chiêu 1",
  actualLocale: "vi-VN",
  reason: { text: "Dễ chơi hơn", locale: "vi-VN", version: 1 },
  changes: [
    {
      id: "damage",
      type: "HERO_SKILL_CHANGE",
      changeKind: "BUFF",
      skillKey: "skill-1-1",
      fieldKey: "cooldown",
      oldValue: "10",
      newValue: "8",
    },
    {
      id: "note",
      type: "HERO_MECHANIC_CHANGE",
      changeKind: "ADJUSTMENT",
      mechanicKey: "Chiêu 2",
      description: "Lướt xuyên tường",
      previous: "Không xuyên tường",
    },
  ],
  ...part,
})

test("a line about a skill compares a number once it is named and describes the skill until then", () => {
  const note = newLine("skill:skill-1-1", skills)
  assert.deepEqual([note.type, lineTarget(note, skills)], ["MECHANIC", "skill:skill-1-1"])
  const number = nameLineField(note, "cooldown", skills)
  assert.deepEqual([number.type, number.key, lineTarget(number, skills)], ["SKILL", "skill-1-1", "skill:skill-1-1"])
  assert.equal(nameLineField(number, "", skills).type, "MECHANIC")
})

test("what was typed on a line stays when it is turned to another skill", () => {
  const line = { ...nameLineField(newLine("skill:skill-1-1", skills), "cooldown", skills), oldValue: "10" }
  const moved = aimLine(line, "skill:skill-2-1", skills)
  assert.deepEqual([moved.key, moved.field, moved.oldValue], ["skill-2-1", "cooldown", "10"])
})

test("a line takes the label picked for it, then the one its numbers say, then the hero's", () => {
  const line = nameLineField(newLine("skill:skill-1-1", skills), "cooldown", skills)
  assert.equal(lineKind({ ...line, kind: "FIX", oldValue: "10", newValue: "8" }, "NERF"), "FIX")
  assert.equal(lineKind({ ...line, oldValue: "10", newValue: "8" }, "NERF"), "BUFF")
  assert.equal(lineKind(line, "NERF"), "NERF")
  assert.equal(lineKind(line, ""), "")
  assert.equal(lineKind(line, "RELEASE"), "OTHER", "A release is said of the hero, never of a line")
})

test("a hero without an assessment takes the label all its lines share", () => {
  const draft = { ...recordedDraft(change(), "vi-VN"), kind: "" }
  assert.equal(draftKind(draft), "")
  assert.equal(draftKind({ ...draft, rows: draft.rows.slice(0, 1) }), "BUFF")
})

test("a draft read from a recorded change differs from it in nothing, and an edit only in its own part", () => {
  const recorded = change()
  const draft = recordedDraft(recorded, "vi-VN")
  assert.deepEqual(changedParts(recorded, draft, "vi-VN"), { content: false, kind: false, reason: false })
  assert.deepEqual(changedParts(recorded, { ...draft, reason: "" }, "vi-VN"), {
    content: false,
    kind: false,
    reason: true,
  })
  assert.deepEqual(changedParts(recorded, { ...draft, kind: "NERF" }, "vi-VN"), {
    content: false,
    kind: true,
    reason: false,
  })
})

test("texts of another language are not taken for this one's", () => {
  const recorded = change({ actualLocale: "en-US", reason: { text: "Easier", locale: "en-US", version: 3 } })
  const draft = recordedDraft(recorded, "vi-VN")
  assert.deepEqual([draft.summary, draft.reason], ["", ""])
  assert.equal(changedParts(recorded, draft, "vi-VN").content, false, "Leaving them empty changes nothing")
})

test("a draft is saved with one sentence, at least one line and no line that says nothing", () => {
  const all = { content: true, kind: true, reason: true }
  const draft = recordedDraft(change(), "vi-VN")
  assert.equal(draftProblems(draft, all, "PATCH_NOTES"), null)
  const empty = draftProblems({ kind: "BUFF", summary: " ", rows: [], reason: "" }, all, "PATCH_NOTES")
  assert.ok(empty?.summary && empty.lines)
  const blank = { ...draft, rows: [...draft.rows, newLine("STAT", skills)] }
  assert.deepEqual([...draftProblems(blank, all, "PATCH_NOTES")!.rows.keys()], [blank.rows.at(-1)!.id])
})

test("the lines are sent with the labels they show", () => {
  const draft = recordedDraft(change(), "vi-VN")
  const line = { ...draft.rows[0]!, kind: "" as const }
  assert.deepEqual(draftContent({ ...draft, summary: " Giảm hồi ", rows: [line] }, "vi-VN"), {
    summaryTranslations: [{ locale: "vi-VN", summary: "Giảm hồi" }],
    changes: [
      {
        type: "SKILL",
        changeKind: "BUFF",
        skillKey: "skill-1-1",
        fieldKey: "cooldown",
        oldValue: "10",
        newValue: "8",
      },
    ],
  })
})

test("the preview keeps what a mechanic did before and leaves out lines that have no label yet", () => {
  const recorded = change()
  const draft = recordedDraft(recorded, "vi-VN")
  const unlabelled = { ...newLine("OTHER", skills), description: "Chưa rõ" }
  const shown = draftPreview(
    recorded,
    { id: "airi", code: "airi" },
    { ...draft, kind: "", rows: [...draft.rows, unlabelled] },
    "vi-VN",
  )
  assert.equal(shown.changes.length, 2)
  assert.equal(shown.changes[1]!.previous, "Không xuyên tường")
})

test("heroes are grouped by their saved assessment, the ones not saved first", () => {
  const rows = [
    change({ id: "1", heroId: "a", overallKind: "FIX" }),
    change({ id: "2", heroId: "b", overallKind: "BUFF" }),
    change({ id: "3", heroId: "c", overallKind: "FIX" }),
  ]
  assert.deepEqual(
    heroGroups(rows, ["new"]).map(({ title, heroes }) => [title, heroes.map((hero) => hero.heroId)]),
    [
      ["Chưa lưu", ["new"]],
      ["Tăng sức mạnh", ["b"]],
      ["Sửa lỗi", ["a", "c"]],
    ],
  )
})
