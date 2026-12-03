import { HERO_TRAIT_GROUPS, heroTraitInfo, traitSkillNotes } from "@aov/ui/lib/hero-traits"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { SkillIcon } from "../../../components/hero-skill-icon"
import type { HeroDetail, PublicSkill } from "../../../lib/hero-api"
import { traitGroups, type HeroTrait } from "../model/hero-trait-list"
import { skillLabel } from "./skill-slot-label"
import { heroTraitGroupIcons } from "@aov/ui/components/hero-trait-icons"
import { TraitHeroes } from "./hero-trait-heroes"
import "./hero-trait-board.css"

interface BoardProps {
  hero: HeroDetail
  traits: readonly HeroTrait[]
  onOpenSkill: (skillKey: string) => void
}

/** The abilities that give a trait, as small pictures that open the ability above. */
function TraitSkills({
  hero,
  named,
  onOpenSkill,
}: { hero: HeroDetail; named: readonly PublicSkill[] } & Pick<BoardProps, "onOpenSkill">) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  if (!named.length) return null
  return (
    <span className="wiki-trait-skills">
      {named.map((skill) => (
        <button
          key={skill.skillKey}
          type="button"
          aria-label={`${skillLabel(skill, locale)} · ${skill.name ?? ""}. ${text("Xem kỹ năng", "Open the ability")}`}
          onClick={() => onOpenSkill(skill.skillKey)}
        >
          <SkillIcon hero={hero} skill={skill} locale={locale} />
        </button>
      ))}
    </span>
  )
}

function TraitRow({ hero, trait, onOpenSkill }: { trait: HeroTrait } & Omit<BoardProps, "traits">) {
  const text = useWikiText()
  const info = heroTraitInfo(trait.code)!
  const kit = hero.content.skills?.skills ?? []
  const named = trait.skillKeys.flatMap((key) => kit.filter((skill: PublicSkill) => skill.skillKey === key))
  // The parts of the note that name no ability say something of the whole kit, such as what it spends instead of mana.
  const note = traitSkillNotes(trait.detail, named).rest
  return (
    <li className="wiki-trait-row">
      <TraitHeroes code={trait.code} heroId={hero.id} of={trait.of}>
        <button type="button" className="wiki-trait-row-open">
          <span className="wiki-trait-row-name">{text(info.shortVi, info.shortEn)}</span>
          <span className="wiki-trait-row-of">{text(`${trait.of} tướng`, `${trait.of} heroes`)}</span>
        </button>
      </TraitHeroes>
      <TraitSkills hero={hero} named={named} onOpenSkill={onOpenSkill} />
      {note && <p className="wiki-trait-row-note">{note}</p>}
    </li>
  )
}

/**
 * The hero's kit traits gathered from its abilities, by group. Each trait opens the heroes that share it, and its
 * abilities open the ability above.
 */
export function HeroTraitBoard({ hero, traits, onOpenSkill }: BoardProps) {
  const text = useWikiText()
  if (!traits.length) return null
  return (
    <div className="wiki-trait-board">
      {traitGroups(traits).map(({ group, traits: rows }) => {
        const label = HERO_TRAIT_GROUPS.find((entry) => entry.key === group)!
        const Icon = heroTraitGroupIcons[group]
        return (
          <section key={group} className="wiki-trait-group" data-trait-group={group}>
            <h3 className="wiki-trait-group-head">
              <Icon size={16} />
              {text(label.vi, label.en)}
            </h3>
            <ul>
              {rows.map((trait) => (
                <TraitRow key={trait.code} hero={hero} trait={trait} onOpenSkill={onOpenSkill} />
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
