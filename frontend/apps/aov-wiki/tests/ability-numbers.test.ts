import assert from "node:assert/strict"
import { test } from "node:test"
import { kitEntries } from "../../../packages/ui/src/lib/skill-variants.ts"
import type { SkillTextLine } from "../../../packages/ui/src/lib/skill-text.ts"
import { briefLines } from "../src/features/hero/model/ability-brief.ts"
import { cooldownOf, costOf, isReducible, rankTable } from "../src/features/hero/model/ability-numbers.ts"
import { abilityVersions } from "../src/features/hero/model/ability-versions.ts"
import type { PublicSkill } from "../src/lib/hero-api.ts"

type Source = NonNullable<NonNullable<PublicSkill["effects"]>[number]["metadata"]>
type Row = [label: string, ...values: string[]]

const skill = (skillKey: string, source: Source, rows: Row[] = [], more: Partial<PublicSkill> = {}): PublicSkill => ({
  skillKey,
  kind: "ACTIVE",
  displayOrder: 0,
  name: "Name",
  description: "",
  effects: [
    {
      effectType: "SOURCE_SNAPSHOT",
      metadata: {
        ...source,
        levelTable: {
          column_labels: ["1", "2", "3"],
          rows: rows.map(([label, ...display_values]) => ({ label, display_values })),
        },
      },
    },
  ],
  ...more,
})
const table = (skills: PublicSkill[], reduction = 0) => {
  const kit = kitEntries(skills)
  return rankTable(skills, reduction, abilityVersions(kit[0]!, kit, "en-US"))
}

test("a cooldown reads from its ranks, else from the line the game writes it in", () => {
  const ranked = skill("skill-1-1", { cooldown: { value: 10 } }, [["Hồi chiêu", "10", "9", "8"]])
  const written = skill("skill-1-2", { cooldown: { display: "<color=#D07649>H.chiêu: 0.4s</color>", value: null } })
  assert.match(cooldownOf(ranked, 0)!, /10.*8/)
  assert.match(cooldownOf(written, 0)!, /0\.4/)
  assert.equal(cooldownOf(skill("skill-1-1", {}), 0), null)
})

test("reduction changes the cooldowns of the table and nothing else in it", () => {
  const ability = skill("skill-1-1", { cooldown: { value: 10 } }, [
    ["Hồi chiêu", "10", "9", "8"],
    ["Sát thương", "100", "200", "300"],
  ])
  assert.equal(isReducible(ability), true)
  assert.deepEqual(
    table([ability], 40).shared.map((row) => row.values),
    [
      ["6", "5.4", "4.8"],
      ["100", "200", "300"],
    ],
  )
})

test("an ability that costs nothing has no cost to show", () => {
  assert.equal(costOf(skill("skill-1-1", { energyCost: { display: "N.lượng: 0" } }), "en-US"), null)
  assert.deepEqual(costOf(skill("skill-1-1", { energyCost: { display: "N.lượng: 60" } }), "en-US"), {
    label: "Mana",
    value: "60",
  })
})

test("rows all forms agree on are written once and the others name their form", () => {
  const form = (key: string, formKey: string, damage: string) =>
    skill(
      key,
      {},
      [
        ["Hồi chiêu", "8", "7", "6"],
        ["Sát thương", damage, damage, damage],
      ],
      { formKey, variantKind: "FORM", description: `Text of ${key}` },
    )
  const { shared, own } = table([form("skill-1-1", "Cận chiến", "100"), form("skill-1-2", "Đánh xa", "80")])
  assert.deepEqual(
    shared.map((row) => row.label),
    ["Hồi chiêu"],
  )
  assert.deepEqual(
    own.map((row) => [row.values[0], row.of]),
    [
      ["100", ["Melee"]],
      ["80", ["Ranged"]],
    ],
  )
})

test("a row every form repeats belongs to the form whose text tells its figure", () => {
  const rows: Row[] = [
    ["Lá chắn", "150", "200", "250"],
    ["Choáng", "15", "20", "25"],
  ]
  const { shared, own } = table([
    skill("skill-1-1", {}, rows, {
      formKey: "Cận chiến",
      variantKind: "FORM",
      description: "Gains a shield of 150.",
    }),
    skill("skill-1-2", {}, rows, { formKey: "Đánh xa", variantKind: "FORM", description: "Shoots three arrows far." }),
  ])
  assert.deepEqual(
    own.map((row) => [row.label, row.of]),
    [["Lá chắn", ["Melee"]]],
  )
  // 15 stands in "150" only as a part of it, so no form tells it.
  assert.deepEqual(
    shared.map((row) => row.label),
    ["Choáng"],
  )
})

const line = (text: string, detail = true): SkillTextLine => ({ lead: null, text, detail }) as SkillTextLine
const condition = (n: number) => line(`Condition ${n}: ${"some words on a side rule ".repeat(5)}`)

test("a text of ordinary length is shown whole", () => {
  const lines = [line("Dashes forward.", false), condition(1), condition(2)]
  assert.equal(briefLines(lines), lines)
})

test("a long text keeps back side conditions, never damage, control or words that differ", () => {
  const damage = line("Each hit deals 120 magic damage.")
  const control = line("Enemies are <color=#C36A84>stunned</color> for 1 second.")
  const differs = line("Lasts <mark>4</mark> seconds.")
  const lines = [line("Dashes forward.", false), ...[1, 2, 3, 4, 5, 6].map(condition), damage, control, differs]
  const brief = briefLines(lines)
  assert.ok(brief.length < lines.length)
  for (const kept of [lines[0]!, damage, control, differs]) assert.ok(brief.includes(kept))
  assert.deepEqual(
    brief,
    lines.filter((kept) => brief.includes(kept)),
  )
})

test("a form that speeds up without saying by how much shares the row, in every language", () => {
  const rows: Row[] = [["Tăng tốc chạy", "30%", "34%", "38%"]]
  // vi-only: the two forms as the Wiki's texts say them, matched and never shown.
  const said = [
    ["Tăng 30% tốc chạy trong 2 giây.", "Lướt đến đồng thời tăng tốc cho bản thân."],
    ["Grants 30% Movement Speed for 2 seconds.", "Dashes in while also speeding himself up."],
    ["增加30%跑速，持續2秒。", "衝刺並擊退0.5秒，同時加速自身。"],
    ["เพิ่มความเร็วเคลื่อนที่ 30% นาน 2 วินาที", "พุ่งเข้าไปพร้อมเพิ่มความเร็วให้ตัวเอง"],
    ["Menambah 30% Movement Speed selama 2 detik.", "Meluncur sekaligus mempercepat dirinya."],
  ]
  for (const [ground, air] of said) {
    const forms = table([
      skill("skill-2-1", {}, rows, { formKey: "Trên mặt đất", variantKind: "FORM", description: ground }),
      skill("skill-2-2", {}, rows, { formKey: "Phi hành", variantKind: "FORM", description: air }),
    ])
    assert.equal(forms.shared.length, 1, air)
  }
})
