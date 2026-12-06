import { HERO_TRAIT_GROUPS, heroTraitInfo, traitSkillNotes } from "@aov/ui/lib/hero-traits"
import { heroTraitGroupIcons } from "@aov/ui/components/hero-trait-icons"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { SkillIcon } from "../../../components/hero-skill-icon"
import type { HeroDetail, PublicSkill } from "../../../lib/hero-api"
import { traitGroups, type HeroTrait } from "../model/hero-trait-list"
import { skillLabel } from "./skill-slot-label"
import { TraitHeroes } from "./hero-trait-heroes"
import { useHeroTraits } from "./use-hero-traits"
import "./hero-trait-board.css"

interface BoardProps {
  hero: HeroDetail
  /** Shows a skill in the abilities and scrolls to it. */
  onOpenSkill: (skillKey: string) => void
}

/** One trait as a chip: its name and how many heroes share it open those heroes, its abilities open the ability. */
function TraitChip({ hero, trait, onOpenSkill }: BoardProps & { trait: HeroTrait }) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const info = heroTraitInfo(trait.code)!
  const kit = hero.content.skills?.skills ?? []
  const named = trait.skillKeys.flatMap((key) => kit.filter((skill: PublicSkill) => skill.skillKey === key))
  // The parts of the note that name no ability say something of the whole kit, such as what it spends instead of mana.
  const note = traitSkillNotes(trait.detail, named).rest
  return (
    <li className="wiki-trait-chip">
      <TraitHeroes code={trait.code} heroId={hero.id} of={trait.of} note={note}>
        <button type="button" className="wiki-trait-chip-open">
          <span className="wiki-trait-chip-name">{text(info.shortVi, info.shortEn)}</span>
          <span className="wiki-trait-chip-of" aria-label={text(`${trait.of} tướng`, `${trait.of} heroes`)}>
            {trait.of}
          </span>
          {note && <span className="wiki-trait-chip-noted" aria-hidden="true" />}
        </button>
      </TraitHeroes>
      {named.map((skill) => (
        <button
          key={skill.skillKey}
          type="button"
          className="wiki-trait-chip-skill"
          aria-label={`${skillLabel(skill, locale)} · ${skill.name ?? ""}. ${text("Xem kỹ năng", "Open the ability")}`}
          onClick={() => onOpenSkill(skill.skillKey)}
        >
          <SkillIcon hero={hero} skill={skill} locale={locale} />
        </button>
      ))}
    </li>
  )
}

/**
 * The hero's kit traits gathered from its abilities, one line per group: the group's mark and name, then its traits as
 * chips. A chip opens the heroes that share the trait; the small ability pictures open the ability.
 */
export function HeroTraitBoard({ hero, onOpenSkill }: BoardProps) {
  const text = useWikiText()
  const traits = useHeroTraits(hero)
  if (!traits.length) return null
  return (
    <section className="wiki-trait-board" aria-labelledby="wiki-hero-traits">
      <header className="wiki-hero-section-head">
        <h2 id="wiki-hero-traits" tabIndex={-1}>
          {text("Đặc tính", "Traits")} <small>{traits.length}</small>
        </h2>
      </header>
      <ul className="wiki-trait-lines">
        {traitGroups(traits).map(({ group, traits: rows }) => {
          const label = HERO_TRAIT_GROUPS.find((entry) => entry.key === group)!
          const Icon = heroTraitGroupIcons[group]
          return (
            <li key={group} className="wiki-trait-line" data-trait-group={group}>
              <span className="wiki-trait-line-head">
                <Icon size={16} />
                {text(label.vi, label.en)}
              </span>
              <ul>
                {rows.map((trait) => (
                  <TraitChip key={trait.code} hero={hero} trait={trait} onOpenSkill={onOpenSkill} />
                ))}
              </ul>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
