import { skillSlot } from "@aov/ui/lib/skill-rank-values"
import { SKILL_VARIANT_KIND_NAMES, groupSkillKit, slotVariantKind, type SkillVariantKind } from "@aov/ui/lib/skill-kit"
import type { Skill } from "@/lib/hero-types"
import { pickTranslation } from "@aov/ui/lib/translation-fallback"

export function selectSkillTranslation(skill: Skill, locale: string) {
  return pickTranslation(skill.translations, locale)
}

export { skillSlot }

export function skillVariant(skill: Skill): number | null {
  const match = /^skill-(\d+)-(\d+)$/.exec(skill.skillKey)
  return match && skillSlot(skill) === Number(match[1]) ? Number(match[2]) : null
}

export function skillVariantLabel(skill: Skill, skills: readonly Skill[]): string | undefined {
  if (skill.formKey) return
  const slot = skillSlot(skill)
  const variant = skillVariant(skill)
  if (slot === null || variant === null || skills.filter((item) => skillSlot(item) === slot).length < 2) return
  return `Biến thể ${variant}`
}

export interface HeroSkillGroup {
  key: string
  skills: Skill[]
}

/** Group only explicit slot/variant identities; unknown captures remain independent. Shared with the Wiki. */
export function groupHeroSkills(skills: readonly Skill[]): HeroSkillGroup[] {
  return groupSkillKit(skills)
}

export function skillLabel(skill: Skill) {
  if (skill.kind === "PASSIVE") return "Nội tại"
  const slot = skillSlot(skill)
  if (slot !== null && slot > 0) return `Chiêu ${slot}`
  return skill.kind === "ACTIVE" ? "Chủ động" : "Kỹ năng khác"
}

/** The slot and the variant a skill is called by, also for a key the hero's content no longer holds. */
export function skillTitle(skillKey: string, skills: readonly Skill[]): { slot: string; form?: string } {
  const skill = skills.find((item) => item.skillKey === skillKey)
  if (skill) return { slot: skillLabel(skill), form: skill.formKey || skillVariantLabel(skill, skills) }
  const match = /^(?:capture-)?skill-(\d+)(?:-(\d+))?$/.exec(skillKey)
  const passive = /^(?:capture-)?passive$/.test(skillKey) || match?.[1] === "0"
  return {
    slot: passive ? "Nội tại" : match ? `Chiêu ${match[1]}` : "Kỹ năng chưa xác định",
    form: match?.[2] && `Biến thể ${match[2]}`,
  }
}

export const variantKindLabels: Record<SkillVariantKind, string> = {
  FORM: SKILL_VARIANT_KIND_NAMES.FORM.vi,
  ENHANCED: SKILL_VARIANT_KIND_NAMES.ENHANCED.vi,
  RECAST: SKILL_VARIANT_KIND_NAMES.RECAST.vi,
}

/** The variants of a skill's slot, the skill among them, or just the skill when its slot has no other variant. */
export function slotVariants(skill: Skill, skills: readonly Skill[]): Skill[] {
  return groupSkillKit(skills).find((group) => group.skills.includes(skill))?.skills ?? [skill]
}

/**
 * The kind of a slot's variants as the Wiki reads it, and whether an editor set it or the Wiki reads it from the form
 * names. Null for a skill without other variants.
 */
export function slotKind(skill: Skill, skills: readonly Skill[]) {
  const variants = slotVariants(skill, skills)
  const kind = slotVariantKind(variants)
  return kind && { kind, set: variants.some((variant) => variant.variantKind) }
}

/** What the settings sheet of a skill changes. */
export type SkillSettingsValue = Pick<Skill, "skillKey" | "kind" | "formKey"> & { variantKind: SkillVariantKind | null }

/** Applies the settings sheet to one skill; a changed kind goes to every variant of its slot, as it belongs to the slot. */
export function applySkillSettings(skills: readonly Skill[], skill: Skill, settings: SkillSettingsValue): Skill[] {
  const { variantKind, ...rest } = settings
  const slot = new Set(variantKind !== (skill.variantKind ?? null) ? slotVariants(skill, skills) : [])
  return skills.map((item) => {
    const next = item === skill ? { ...item, ...rest } : item
    return slot.has(item) ? { ...next, variantKind } : next
  })
}
