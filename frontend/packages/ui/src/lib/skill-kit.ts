import { skillSlot, type RankSkill } from "./skill-rank-values.ts"
import { referenceInputPlainText } from "./reference-input-dom.ts"

/**
 * How the variants of one slot come about: forms the hero switches between, an enhanced version the skill turns into
 * for a while, or further casts of the same skill.
 */
export type SkillVariantKind = "FORM" | "ENHANCED" | "RECAST"

/** The name of each kind of variant, the same on the Wiki and in Admin. */
export const SKILL_VARIANT_KIND_NAMES: Record<SkillVariantKind, { vi: string; en: string }> = {
  FORM: { vi: "Dạng", en: "Form" },
  ENHANCED: { vi: "Cường hóa", en: "Enhanced" },
  RECAST: { vi: "Tái kích hoạt", en: "Recast" },
}

/** What both the admin and the public skill records carry for laying out a hero's kit. */
export interface KitSkill extends RankSkill {
  displayOrder: number
  formKey?: string | null
  variantKind?: SkillVariantKind | null
}

export interface SkillKitGroup<T extends KitSkill> {
  key: string
  slot: number | null
  skills: T[]
}

/** The variant number of a `skill-<slot>-<variant>` key, when it belongs to the skill's own slot. */
export function skillVariantNo(skill: KitSkill): number | null {
  const match = /^skill-(\d+)-(\d+)$/.exec(skill.skillKey)
  return match && skillSlot(skill) === Number(match[1]) ? Number(match[2]) : null
}

/**
 * Groups the variants of a slot (forms, enhanced versions, second casts) into one entry of the kit, in display order.
 * Only explicit slot/variant keys are grouped; a skill with any other key stays an entry of its own.
 */
export function groupSkillKit<T extends KitSkill>(skills: readonly T[]): SkillKitGroup<T>[] {
  const ordered = [...skills].sort((a, b) => a.displayOrder - b.displayOrder)
  const slots = new Map<number, T[]>()
  for (const skill of ordered) {
    const slot = skillSlot(skill)
    if (slot === null || skillVariantNo(skill) === null) continue
    slots.set(slot, [...(slots.get(slot) ?? []), skill])
  }
  const grouped = new Map<number, T[]>()
  for (const [slot, members] of slots) {
    if (members.length > 1 && new Set(members.map(skillVariantNo)).size === members.length) grouped.set(slot, members)
  }
  const output: SkillKitGroup<T>[] = []
  const seen = new Set<number>()
  for (const skill of ordered) {
    const slot = skillSlot(skill)
    const members = slot !== null ? grouped.get(slot) : undefined
    if (members?.includes(skill)) {
      if (!seen.has(slot!)) output.push({ key: `slot:${slot}`, slot, skills: members })
      seen.add(slot!)
    } else output.push({ key: `skill:${skill.skillKey}`, slot, skills: [skill] })
  }
  return output
}

/** How a variant is named in a switch: its form name, otherwise its number. */
export function skillFormName(skill: KitSkill, numbered: (variant: number) => string = (n) => `Biến thể ${n}`) {
  const form = skill.formKey?.trim()
  if (form) return form
  const variant = skillVariantNo(skill)
  return variant === null ? "" : numbered(variant)
}

const ENHANCED_FORM = /cường hóa|khởi đầu|^enhanced$/i
const RECAST_FORM = /^(?:lần|giai đoạn|cast|stage)\s*\d+$/i

/**
 * The kind of a slot's variants: the one an editor set on any of them, otherwise read from their form names, as most
 * were written before kinds existed: the words for start or enhanced name an enhanced version, a numbered cast or stage
 * names a recast, and any other names are forms. Null for a single skill and for variants with neither a kind nor names.
 */
export function slotVariantKind(skills: readonly KitSkill[]): SkillVariantKind | null {
  if (skills.length < 2) return null
  const set = skills.find((skill) => skill.variantKind)?.variantKind
  if (set) return set
  const names = skills.map((skill) => skill.formKey?.trim() ?? "").filter(Boolean)
  if (names.some((name) => ENHANCED_FORM.test(name))) return "ENHANCED"
  if (names.some((name) => RECAST_FORM.test(name))) return "RECAST"
  return names.length ? "FORM" : null
}

const plain = (value: unknown) => {
  const text = String(value ?? "").trim()
  return text.includes("<") ? referenceInputPlainText(text) : text
}

const COOLDOWN_LABEL = /hồi chiêu|h\.\s*chiêu|cooldown/i

/** Whether a row label of a skill's level table names its cooldown. */
export const isCooldownLabel = (label: unknown) => COOLDOWN_LABEL.test(plain(label))

function cooldownCells(skill: RankSkill) {
  const source = skill.effects?.find((effect) => effect.effectType === "SOURCE_SNAPSHOT")?.metadata
  const table = source?.levelTable as { rows?: { label?: unknown; display_values?: unknown[] }[] } | undefined
  const row = table?.rows?.find((entry) => isCooldownLabel(entry?.label))
  return (row?.display_values ?? []).map((value) => plain(value).replace(/\s*(?:s|giây)$/i, ""))
}

/**
 * The cooldown from the first to the last rank, read from the skill's level table ("10s → 8s"), or null when the
 * table has no cooldown row with numbers. A single value is returned once when every rank has the same cooldown.
 */
export function skillCooldownRange(skill: RankSkill): string | null {
  const values = cooldownCells(skill).filter((value) => /^\d+(?:[.,]\d+)?$/.test(value))
  if (!values.length) return null
  const first = values[0]!
  const last = values.at(-1)!
  return first === last ? `${first}s` : `${first}s → ${last}s`
}

/**
 * The cooldown in seconds at each rank, in the order of the level table, or null unless every cell of the cooldown
 * row is a number.
 */
export function skillCooldownRanks(skill: RankSkill): number[] | null {
  const cells = cooldownCells(skill)
  if (!cells.length || !cells.every((value) => /^\d+(?:[.,]\d+)?$/.test(value))) return null
  return cells.map((value) => Number(value.replace(",", ".")))
}
