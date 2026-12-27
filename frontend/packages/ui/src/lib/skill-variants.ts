import {
  groupSkillKit,
  isCooldownLabel,
  skillCooldownRanks,
  slotVariantKind,
  type KitSkill,
  type SkillKitGroup,
  type SkillVariantKind,
} from "./skill-kit.ts"

/** What a skill record carries for its variants to be read against each other. */
export interface VariantSkill extends KitSkill {
  /** One line on when this variant applies, as an editor wrote it. */
  condition?: string | null
}

/** One entry of the kit with how its variants come about; `kind` is null for a single skill. */
export type KitEntry<T extends VariantSkill> = SkillKitGroup<T> & { kind: SkillVariantKind | null }

/** A form of the hero, shared by every slot whose variants are forms, as the game switches the whole kit at once. */
export interface HeroForm<T extends VariantSkill> {
  key: string
  name: string
  /** The variants of this form, one per slot that has it, in kit order. */
  skills: T[]
}

/** A form name as forms are matched across slots: "Quang minh" and " quang minh" are one form. */
export const formKeyOf = (skill: VariantSkill) => skill.formKey?.trim().toLocaleLowerCase("vi") || null

export function kitEntries<T extends VariantSkill>(skills: readonly T[]): KitEntry<T>[] {
  return groupSkillKit(skills).map((entry) => ({ ...entry, kind: slotVariantKind(entry.skills) }))
}

/** True when an entry shows its other variants beside its first one rather than switching with the hero's form. */
export const showsUpgrades = (entry: KitEntry<VariantSkill> | undefined) =>
  !!entry && entry.skills.length > 1 && entry.kind !== "FORM"

/** The hero's forms, read from every slot whose variants are forms, in the order their variants are numbered. */
export function heroForms<T extends VariantSkill>(entries: readonly KitEntry<T>[]): HeroForm<T>[] {
  const forms: HeroForm<T>[] = []
  for (const entry of entries) {
    if (entry.kind !== "FORM") continue
    for (const skill of entry.skills) {
      const key = formKeyOf(skill)
      if (!key) continue
      const form = forms.find((known) => known.key === key)
      if (form) form.skills.push(skill)
      else forms.push({ key, name: skill.formKey!.trim(), skills: [skill] })
    }
  }
  return forms
}

/** The skill an entry shows for a form: its variant of that form, otherwise its first. */
export function entryFace<T extends VariantSkill>(entry: KitEntry<T>, form: string | null): T {
  if (entry.kind !== "FORM" || !form) return entry.skills[0]!
  return entry.skills.find((skill) => formKeyOf(skill) === form) ?? entry.skills[0]!
}

/** How to enter a form: the first condition an editor wrote on one of its variants. */
export const formCondition = (form: HeroForm<VariantSkill> | undefined) =>
  form?.skills.map((skill) => skill.condition?.trim()).find(Boolean) ?? null

export interface LevelTable {
  columns: string[]
  rows: { label: string; values: (string | number | null)[] }[]
}

type SourceSnapshot = {
  cooldown?: { display?: unknown; value?: unknown }
  energyCost?: { display?: unknown }
  levelTable?: { column_labels?: unknown; rows?: unknown }
}

const source = (skill: VariantSkill): SourceSnapshot | undefined =>
  (skill.effects?.find((effect) => effect.effectType === "SOURCE_SNAPSHOT")?.metadata as SourceSnapshot | null) ??
  undefined

/** A skill's level table as the game lists it, without empty rows. */
export function levelTable(skill: VariantSkill): LevelTable {
  const table = source(skill)?.levelTable
  const columns = Array.isArray(table?.column_labels) ? table.column_labels.map(String) : []
  const rows = (
    Array.isArray(table?.rows) ? (table.rows as { label?: unknown; display_values?: unknown }[]) : []
  ).flatMap((row) =>
    row?.label && Array.isArray(row.display_values) && row.display_values.length
      ? [{ label: String(row.label), values: row.display_values as (string | number | null)[] }]
      : [],
  )
  return { columns, rows }
}

/** A row label as rows are matched between two variants. */
export const rowKey = (label: string) =>
  label
    .replace(/<[^<>]*>/g, "")
    .trim()
    .toLocaleLowerCase("vi")
const cell = (value: unknown) => String(value ?? "").trim()

export type VariantChange =
  | { type: "cooldown" | "cost"; from: string; to: string }
  | { type: "row"; label: string; from: string; to: string }
  | { type: "added" | "removed"; label: string }

export type VariantSame = { type: "cooldown" | "cost" } | { type: "row"; label: string }

/** How a variant's difference chips are worded: the screen's language and, on the Wiki, the rank rows translated. */
export interface VariantWording {
  say: (vi: string, en: string) => string
  /** A rank row's name in the screen's language; left as written when not given. */
  rankLabel?: (label: string) => string
}

const plainText = (value: string) => value.replace(/<[^<>]*>/g, "").trim()

/** The name of what a difference or a likeness is about: a rank row, the cooldown or the cost. */
export function variantEntryLabel(entry: VariantChange | VariantSame, { say, rankLabel }: VariantWording) {
  if ("label" in entry) return rankLabel ? rankLabel(plainText(entry.label)) : plainText(entry.label)
  return entry.type === "cooldown" ? say("Hồi chiêu", "Cooldown") : say("Năng lượng", "Cost")
}

/** One difference as a short chip: the row, cooldown or cost with its old and new value, or that a row came or went. */
export function variantChangeText(change: VariantChange, wording: VariantWording) {
  const label = variantEntryLabel(change, wording)
  if ("from" in change) return `${label} ${plainText(change.from)} → ${plainText(change.to)}`
  return `${change.type === "added" ? wording.say("Thêm", "Added") : wording.say("Bỏ", "Removed")}: ${label}`
}

/** What a variant keeps from its base, as one line naming each row it shares. */
export function variantSameText(same: readonly VariantSame[], wording: VariantWording) {
  return `${wording.say("Giống", "Same")}: ${same.map((entry) => variantEntryLabel(entry, wording)).join(", ")}`
}

/** The first values of two lists that differ, as "from → to", or null when the lists agree. */
function firstDifference(from: readonly unknown[], to: readonly unknown[]) {
  for (let n = 0; n < Math.max(from.length, to.length); n++)
    if (cell(from[n]) !== cell(to[n])) return { from: cell(from[n]) || "—", to: cell(to[n]) || "—" }
  return null
}

function cooldownOf(skill: VariantSkill): string[] {
  const ranks = skillCooldownRanks(skill)
  if (ranks) return ranks.map((value) => `${value}s`)
  const value = source(skill)?.cooldown?.value
  if (value != null && value !== "" && Number.isFinite(Number(value))) return [`${Number(value)}s`]
  const display = String(source(skill)?.cooldown?.display ?? "").trim()
  return display ? [display] : []
}

const costOf = (skill: VariantSkill) => {
  const display = String(source(skill)?.energyCost?.display ?? "").trim()
  return display ? [display.replace(/^[^:]*:\s*/, "")] : []
}

/**
 * What a variant changes against the skill it varies: its cooldown and cost at the first rank that differs, the rows of
 * its level table that differ, gain or lose a row, and what stays the same. The cooldown row of the table is read as
 * the cooldown, so it is not listed twice.
 */
export function variantDifferences(base: VariantSkill, variant: VariantSkill) {
  const changes: VariantChange[] = []
  const same: VariantSame[] = []
  for (const [type, read] of [
    ["cooldown", cooldownOf],
    ["cost", costOf],
  ] as const) {
    const from = read(base)
    const to = read(variant)
    if (!from.length || !to.length) continue
    const difference = firstDifference(from, to)
    if (difference) changes.push({ type, ...difference })
    else same.push({ type })
  }
  const baseRows = new Map(levelTable(base).rows.map((row) => [rowKey(row.label), row]))
  const variantRows = levelTable(variant).rows
  for (const row of variantRows) {
    if (isCooldownLabel(row.label)) continue
    const old = baseRows.get(rowKey(row.label))
    if (!old) {
      changes.push({ type: "added", label: row.label })
      continue
    }
    const difference = firstDifference(old.values, row.values)
    if (difference) changes.push({ type: "row", label: row.label, ...difference })
    else same.push({ type: "row", label: row.label })
  }
  const kept = new Set(variantRows.map((row) => rowKey(row.label)))
  for (const [key, row] of baseRows)
    if (!kept.has(key) && !isCooldownLabel(row.label)) changes.push({ type: "removed", label: row.label })
  return { changes, same }
}
