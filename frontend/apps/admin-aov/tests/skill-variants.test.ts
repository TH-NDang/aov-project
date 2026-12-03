import assert from "node:assert/strict"
import { test } from "node:test"
import { markChangedWords } from "@aov/ui/lib/rich-text-diff"
import { applySkillSettings, slotKind } from "../src/features/publishing/model/skills/hero-skills"
import type { Skill } from "@/lib/hero-types"
import {
  entryFace,
  formCondition,
  heroForms,
  kitEntries,
  showsUpgrades,
  variantChangeText,
  variantDifferences,
  variantSameText,
  type VariantSkill,
} from "@aov/ui/lib/skill-variants"

const skill = (skillKey: string, displayOrder: number, extra: Partial<VariantSkill> = {}): VariantSkill => ({
  skillKey,
  kind: skillKey.startsWith("skill-0-") ? "PASSIVE" : "ACTIVE",
  displayOrder,
  ...extra,
})

const table = (rows: [string, (string | number)[]][], cooldown?: string) => ({
  effects: [
    {
      effectType: "SOURCE_SNAPSHOT",
      metadata: {
        energyCost: cooldown === undefined ? undefined : { display: "N.lượng: 0" },
        levelTable: {
          column_labels: rows[0]?.[1].map((_, n) => `Lv ${n + 1}`) ?? [],
          rows: rows.map(([label, values]) => ({ label, display_values: values })),
        },
      },
    },
  ],
})

test("a slot's kind comes from an editor's choice, otherwise from its form names", () => {
  const entries = kitEntries([
    skill("skill-0-1", 0),
    skill("skill-1-1", 1, { formKey: "Khởi đầu" }),
    skill("skill-1-2", 2, { formKey: "Cường hóa" }),
    skill("skill-2-1", 3, { formKey: "Lần 1" }),
    skill("skill-2-2", 4, { formKey: "Lần 2" }),
    skill("skill-3-1", 5, { formKey: "Thường" }),
    skill("skill-3-2", 6, { formKey: "Phi hành" }),
    skill("skill-4-1", 7, { formKey: "Thường" }),
    skill("skill-4-2", 8, { formKey: "Phi hành", variantKind: "ENHANCED" }),
  ])
  assert.deepEqual(
    entries.map((entry) => entry.kind),
    [null, "ENHANCED", "RECAST", "FORM", "ENHANCED"],
  )
  assert.deepEqual(entries.map(showsUpgrades), [false, true, true, false, true])
})

test("forms are shared across slots and switch every slot that has them", () => {
  const entries = kitEntries([
    skill("skill-0-1", 0, { formKey: "Dạng người", condition: " " }),
    skill("skill-0-2", 1, { formKey: "Quang minh" }),
    skill("skill-1-1", 2, { formKey: "dạng người " }),
    skill("skill-1-2", 3, { formKey: "Quang minh", condition: "Học Quang minh hóa thân" }),
    skill("skill-2-1", 4),
  ])
  const forms = heroForms(entries)
  assert.deepEqual(
    forms.map((form) => [form.key, form.name, form.skills.map((one) => one.skillKey)]),
    [
      ["dạng người", "Dạng người", ["skill-0-1", "skill-1-1"]],
      ["quang minh", "Quang minh", ["skill-0-2", "skill-1-2"]],
    ],
  )
  assert.equal(formCondition(forms[1]), "Học Quang minh hóa thân")
  assert.equal(formCondition(forms[0]), null)
  assert.equal(entryFace(entries[1]!, "quang minh").skillKey, "skill-1-2")
  assert.equal(entryFace(entries[1]!, "hắc ám").skillKey, "skill-1-1", "a slot without the form shows its first")
  assert.equal(entryFace(entries[2]!, "quang minh").skillKey, "skill-2-1")
})

test("a variant lists what it changes in numbers and what it keeps", () => {
  const base = skill("skill-2-1", 1, {
    ...table(
      [
        ["Sát thương gốc", [40, 48]],
        ["Hồi máu", [70, 84]],
        ["Hồi chiêu", ["6", "5.8"]],
      ],
      "0",
    ),
  })
  const enhanced = skill("skill-2-2", 2, {
    ...table(
      [
        ["Sát thương gốc", [40, 48]],
        ["Hất tung", ["0.75", "0.75"]],
        ["Hồi chiêu", ["3", "2.8"]],
      ],
      "0",
    ),
  })
  const { changes, same } = variantDifferences(base, enhanced)
  assert.deepEqual(changes, [
    { type: "cooldown", from: "6s", to: "3s" },
    { type: "added", label: "Hất tung" },
    { type: "removed", label: "Hồi máu" },
  ])
  assert.deepEqual(same, [{ type: "cost" }, { type: "row", label: "Sát thương gốc" }])

  // Admin and the Wiki word the chips the same way; the Wiki can also translate the rank rows.
  const vi = { say: (text: string) => text }
  assert.deepEqual(
    changes.map((change) => variantChangeText(change, vi)),
    ["Hồi chiêu 6s → 3s", "Thêm: Hất tung", "Bỏ: Hồi máu"],
  )
  assert.equal(variantSameText(same, vi), "Giống: Năng lượng, Sát thương gốc")
  const en = { say: (_vi: string, text: string) => text, rankLabel: (label: string) => `[${label}]` }
  assert.equal(variantChangeText(changes[1]!, en), "Added: [Hất tung]")
  assert.equal(variantSameText(same, en), "Same: Cost, [Sát thương gốc]")
})

test("the words a variant changes are marked, never across a colour or through a name", () => {
  const base =
    "Gây 200 <color=#C6633E>(+100% công vật lý)</color> sát thương lên <ref=hero:abc>Charlotte</ref> và làm chậm."
  const next =
    "Gây 260 <color=#C6633E>(+100% công vật lý)</color> sát thương lên mọi kẻ địch quanh <ref=hero:abc>Charlotte</ref> và hất tung."
  assert.equal(
    markChangedWords(next, base),
    "Gây <mark>260</mark> <color=#C6633E>(+100% công vật lý)</color> sát thương lên <mark>mọi kẻ địch quanh</mark> " +
      "<ref=hero:abc>Charlotte</ref> và <mark>hất tung.</mark>",
  )
  assert.equal(markChangedWords("Một câu khác hẳn về chiêu khác", base), null, "different texts are not marked")
  assert.equal(markChangedWords(base, base), base)
  assert.equal(
    markChangedWords("Đâm 6 lần,\nmỗi lần hồi 70 máu", "Đâm 6 lần,\nmỗi lần gây 40 máu"),
    "Đâm 6 lần,\nmỗi lần <mark>hồi 70</mark> máu",
  )
})

test("a kind chosen in a skill's settings goes to every variant of its slot", () => {
  const admin = (skillKey: string, displayOrder: number, formKey: string | null = null): Skill => ({
    skillKey,
    displayOrder,
    formKey,
    kind: "ACTIVE",
    iconAssetId: null,
    translations: [],
    effects: [],
  })
  const skills = [admin("skill-1-1", 1), admin("skill-2-1", 2, "Khởi đầu"), admin("skill-2-2", 3, "Cường hóa")]
  assert.deepEqual(slotKind(skills[1]!, skills), { kind: "ENHANCED", set: false })
  assert.equal(slotKind(skills[0]!, skills), null)

  const settings = { skillKey: "skill-2-2", kind: "ACTIVE", formKey: "Lần 2", variantKind: "RECAST" } as const
  const recast = applySkillSettings(skills, skills[2]!, settings)
  assert.deepEqual(
    recast.map((skill) => skill.variantKind ?? null),
    [null, "RECAST", "RECAST"],
  )
  assert.equal(recast[2]!.formKey, "Lần 2")
  assert.deepEqual(slotKind(recast[1]!, recast), { kind: "RECAST", set: true })

  // Settings that keep the kind leave the other variants untouched.
  const renamed = applySkillSettings(recast, recast[1]!, { ...settings, skillKey: "skill-2-1", formKey: "Lần 1" })
  assert.equal(renamed[2], recast[2])
  assert.equal(renamed[1]!.formKey, "Lần 1")
})
