import type { CSSProperties } from "react"
import { heroTraitGroupIcons } from "@aov/ui/components/hero-trait-icons"
import { heroTraitInfo, heroTraitOrder, traitSkillNotes, type HeroTraitGroup } from "@aov/ui/lib/hero-traits"
import { pickTranslation } from "@aov/ui/lib/translation-fallback"
import type { Skill, Trait } from "@/lib/hero-types"
import { selectSkillTranslation } from "../../model/skills/hero-skills"

/** The colour of each group of traits, the same ones the Wiki tags use. */
const GROUP_COLORS: Record<HeroTraitGroup, string> = {
  DAMAGE: "var(--aov-danger)",
  MOBILITY: "var(--aov-info)",
  SURVIVAL: "var(--aov-success)",
  CONTROL: "var(--aov-warning)",
  TEAM: "var(--aov-accent)",
  TEMPO: "var(--aov-accent-strong)",
  PLAYSTYLE: "var(--aov-accent)",
}

export const traitGroupColor = (group: HeroTraitGroup) => GROUP_COLORS[group]

/**
 * The confirmed traits a skill gives the hero, as small tags under its name like on the Wiki: the trait and what the
 * editor noted about this skill in the trait's detail, such as its cooldown.
 */
export function SkillTraitTags({
  skill,
  kit,
  traits = [],
  locale,
}: {
  skill: Skill
  kit: readonly Skill[]
  traits?: readonly Trait[]
  locale: string
}) {
  const tags = traits
    .filter((trait) => trait.skillKeys.includes(skill.skillKey))
    .flatMap((trait) => {
      const info = heroTraitInfo(trait.code)
      return info ? [{ trait, info }] : []
    })
    .sort((left, right) => heroTraitOrder(left.trait.code) - heroTraitOrder(right.trait.code))
  if (!tags.length) return null
  return (
    <ul aria-label="Đặc điểm của chiêu" className="flex flex-wrap gap-1.5">
      {tags.map(({ trait, info }) => {
        const Icon = heroTraitGroupIcons[info.group]
        const named = kit
          .filter((entry) => trait.skillKeys.includes(entry.skillKey))
          .map((entry) => ({ skillKey: entry.skillKey, name: selectSkillTranslation(entry, locale)?.name }))
        const detail = pickTranslation(trait.translations, locale)?.detail
        const note = traitSkillNotes(detail, named).skills.find((entry) => entry.skillKey === skill.skillKey)?.note
        return (
          <li
            key={trait.code}
            data-trait-group={info.group}
            title={info.vi}
            style={{ "--trait": GROUP_COLORS[info.group] } as CSSProperties}
            className="inline-flex min-h-7 max-w-full items-center gap-1.5 rounded-md border border-[color-mix(in_srgb,var(--trait)_38%,transparent)] bg-[color-mix(in_srgb,var(--trait)_8%,var(--card))] px-2 py-0.5 text-xs"
          >
            <Icon size={14} className="shrink-0 text-(--trait)" />
            <span className="font-semibold">{info.shortVi}</span>
            {note && <span className="min-w-0 truncate text-muted-foreground">{note}</span>}
          </li>
        )
      })}
    </ul>
  )
}
