import { referenceInputPlainText } from "@aov/ui/lib/reference-input-dom"
import { skillCooldownRange } from "@aov/ui/lib/skill-kit"
import { entryFace, formCondition, heroForms, kitEntries } from "@aov/ui/lib/skill-variants"
import type { PublicSkill } from "./hero-api.ts"
import { changeSkillKey, type HeroChangeItem } from "./wiki-change-format.ts"

/** A form a new hero switches its whole kit with, and how it gets into it. */
export interface KitForm {
  key: string
  name: string
  condition: string | null
}

/** One slot of a new hero's kit. */
export interface KitSlot {
  key: string
  /** The skill of each form, in the order of the forms; one alone when every form shares it or the hero has none. */
  faces: PublicSkill[]
  /** What the skill turns into for a while or casts next, which every form shows under it. */
  upgrades: PublicSkill[]
}

export interface NewHeroKit {
  /** Empty for a hero of one form. */
  forms: KitForm[]
  slots: KitSlot[]
}

/** The kit of a hero a patch brings in, slot by slot, with the forms that switch it. */
export function newHeroKit(skills: readonly PublicSkill[]): NewHeroKit {
  const entries = kitEntries(skills)
  const forms = heroForms(entries)
  const switched = forms.length > 1
  return {
    forms: switched ? forms.map((form) => ({ key: form.key, name: form.name, condition: formCondition(form) })) : [],
    slots: entries.map((entry) =>
      switched && entry.kind === "FORM"
        ? { key: entry.key, faces: forms.map((form) => entryFace(entry, form.key)), upgrades: [] }
        : { key: entry.key, faces: [entry.skills[0]!], upgrades: entry.skills.slice(1) },
    ),
  }
}

/**
 * The cooldown of a skill from its first to its last rank, or the one the game prints when no table lists the ranks.
 * None for a skill the game times by its charges, which it prints as zero.
 */
export function kitCooldown(skill: PublicSkill): string | null {
  const range = skillCooldownRange(skill)
  if (range) return range === "0s" ? null : range
  const printed = skill.effects?.find((effect) => effect.effectType === "SOURCE_SNAPSHOT")?.metadata?.cooldown
  const seconds = printed?.value ?? /\d+(?:[.,]\d+)?/.exec(referenceInputPlainText(printed?.display ?? ""))?.[0]
  return Number(String(seconds ?? "").replace(",", ".")) > 0 ? `${seconds}s` : null
}

/**
 * What a skill does without the colours the game gives its words, as a kit read from top to bottom would flicker with
 * them. The names of other skills lose the angle brackets the game writes them in.
 */
export const kitWords = (value: string | null | undefined) =>
  referenceInputPlainText(value ?? "").replace(/<([^<>]+)>/g, "$1")

/** Whether a note only tells what one of the kit's skills does, which the kit says in full. */
export const toldByKit = (change: HeroChangeItem, skills: readonly PublicSkill[]) =>
  change.type === "HERO_MECHANIC_CHANGE" && changeSkillKey(change, skills) !== undefined
