import { heroTraitInfo, traitSkillNotes } from "@aov/ui/lib/hero-traits"
import { useWikiText } from "../../../context/wiki-context"
import type { PublicSkill } from "../../../lib/hero-api"
import type { HeroTrait } from "../model/hero-trait-list"
import { heroTraitGroupIcons } from "@aov/ui/components/hero-trait-icons"
import { TraitHeroes } from "./hero-trait-heroes"
import "./skill-trait-tags.css"

/**
 * The traits an ability gives the hero, as tags under its name: the trait and what the editor noted about this
 * ability, such as its cooldown. A tag opens the heroes that share its trait.
 */
export function SkillTraitTags({
  heroId,
  skill,
  kit,
  traits,
}: {
  heroId: string
  skill: PublicSkill
  kit: readonly PublicSkill[]
  traits: readonly HeroTrait[]
}) {
  const text = useWikiText()
  const tags = traits.filter((trait) => trait.skillKeys.includes(skill.skillKey))
  if (!tags.length) return null

  return (
    <ul className="wiki-skill-traits" aria-label={text("Đặc điểm của chiêu", "What this ability gives")}>
      {tags.map((tag) => {
        const info = heroTraitInfo(tag.code)!
        const Icon = heroTraitGroupIcons[tag.group]
        const named = tag.skillKeys.flatMap((key) => kit.filter((entry) => entry.skillKey === key))
        const note = traitSkillNotes(tag.detail, named).skills.find((entry) => entry.skillKey === skill.skillKey)?.note
        return (
          <li key={tag.code} data-trait-group={tag.group}>
            <TraitHeroes code={tag.code} heroId={heroId} of={tag.of}>
              <button type="button">
                <Icon size={15} />
                <span className="wiki-skill-trait-name">{text(info.shortVi, info.shortEn)}</span>
                {note && <span className="wiki-skill-trait-note">{note}</span>}
              </button>
            </TraitHeroes>
          </li>
        )
      })}
    </ul>
  )
}
