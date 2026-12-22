import type { CSSProperties } from "react"
import { HERO_TRAIT_GROUPS, heroTraitInfo, traitSkillNotes } from "@aov/ui/lib/hero-traits"
import { heroTraitGroupIcons } from "@aov/ui/components/hero-trait-icons"
import { kitEntries } from "@aov/ui/lib/skill-variants"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { SkillIcon } from "../../../components/hero-skill-icon"
import { WikiIcon } from "../../../components/wiki-icon"
import type { HeroDetail } from "../../../lib/hero-api"
import { traitGroups } from "../model/hero-trait-list"
import { skillLabel } from "./skill-slot-label"
import { TraitHeroes } from "./hero-trait-heroes"
import { useHeroTraits } from "./use-hero-traits"
import "./hero-trait-board.css"

interface BoardProps {
  hero: HeroDetail
  /** Shows a skill in the abilities and scrolls to it. */
  onOpenSkill: (skillKey: string) => void
}

/**
 * What the kit gives, a trait a row against the abilities as columns, so the eye reads across for one trait and down
 * for one ability. The trait opens the heroes that share it, a mark opens the ability.
 */
export function HeroTraitBoard({ hero, onOpenSkill }: BoardProps) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const traits = useHeroTraits(hero)
  if (!traits.length) return null
  const kit = [...(hero.content.skills?.skills ?? [])].sort((a, b) => a.displayOrder - b.displayOrder)
  const slots = kitEntries(kit)
  const rows = traitGroups(traits).flatMap((group) => group.traits)
  return (
    <section className="wiki-trait-board" aria-labelledby="wiki-hero-traits">
      <header className="wiki-hero-section-head">
        <h2 id="wiki-hero-traits" tabIndex={-1}>
          {text("Đặc tính", "Traits")} <small>{traits.length}</small>
        </h2>
      </header>
      <table
        className="wiki-trait-table"
        data-many={slots.length >= 5 ? "" : undefined}
        style={{ "--wiki-trait-slots": slots.length } as CSSProperties}
      >
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">{text("Đặc tính", "Trait")}</span>
            </th>
            {slots.map((slot) => (
              <th scope="col" key={slot.key} className="wiki-trait-slot">
                <SkillIcon hero={hero} skill={slot.skills[0]!} locale={locale} className="wiki-trait-slot-icon" />
                <small>{skillLabel(slot.skills[0]!, locale)}</small>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((trait) => {
            const info = heroTraitInfo(trait.code)!
            const group = HERO_TRAIT_GROUPS.find((entry) => entry.key === trait.group)!
            const Icon = heroTraitGroupIcons[trait.group]
            const named = trait.skillKeys.flatMap((key) => kit.filter((skill) => skill.skillKey === key))
            // The parts of the note that name no ability say something of the whole kit, such as what it spends.
            const note = traitSkillNotes(trait.detail, named).rest
            return (
              <tr key={trait.code} data-trait-group={trait.group}>
                <th scope="row">
                  <TraitHeroes code={trait.code} heroId={hero.id} of={trait.of} note={note}>
                    <button type="button" className="wiki-trait-open">
                      <Icon size={18} />
                      <span className="sr-only">{text(group.vi, group.en)}: </span>
                      <span className="wiki-trait-name">{text(info.shortVi, info.shortEn)}</span>
                      <span className="wiki-trait-of">{text(`${trait.of} tướng`, `${trait.of} heroes`)}</span>
                    </button>
                  </TraitHeroes>
                </th>
                {named.length ? (
                  slots.map((slot) => {
                    const skill = slot.skills.find((candidate) => trait.skillKeys.includes(candidate.skillKey))
                    return (
                      <td key={slot.key}>
                        {skill && (
                          <button
                            type="button"
                            className="wiki-trait-mark"
                            aria-label={`${skillLabel(skill, locale)} · ${skill.name ?? ""}. ${text("Xem kỹ năng", "Open the ability")}`}
                            onClick={() => onOpenSkill(skill.skillKey)}
                          >
                            <WikiIcon name="check" size={18} weight="bold" />
                          </button>
                        )}
                      </td>
                    )
                  })
                ) : (
                  <td colSpan={slots.length} className="wiki-trait-whole">
                    {text("Cả bộ", "Whole kit")}
                  </td>
                )}
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}
