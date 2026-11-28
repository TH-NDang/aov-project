import { heroTraitInfo } from "@aov/ui/lib/hero-traits"
import { useWikiText } from "../../../context/wiki-context"
import type { PublicSkill } from "../../../lib/hero-api"
import { traitSkillNotes } from "../model/hero-trait-skills"
import type { TraitStanding } from "../model/hero-trait-standing"
import { TRAIT_GROUP_ICONS, TraitRanking } from "./hero-trait-ranking"
import "./skill-trait-tags.css"

/**
 * The traits an ability gives the hero, as tags under its name: the trait, what the editor noted about this ability
 * (such as its cooldown) and where the hero stands at it. A tag opens the ranking of its trait.
 */
export function SkillTraitTags({
  heroId,
  skill,
  kit,
  standings,
}: {
  heroId: string
  skill: PublicSkill
  kit: readonly PublicSkill[]
  standings: readonly TraitStanding[]
}) {
  const text = useWikiText()
  const tags = standings.filter((standing) => standing.skillKeys.includes(skill.skillKey))
  if (!tags.length) return null

  return (
    <ul className="wiki-skill-traits" aria-label={text("Đặc điểm của chiêu", "What this ability gives")}>
      {tags.map((tag) => {
        const info = heroTraitInfo(tag.code)!
        const Icon = TRAIT_GROUP_ICONS[tag.group]
        const named = tag.skillKeys.flatMap((key) => kit.filter((entry) => entry.skillKey === key))
        const note = traitSkillNotes(tag.detail, named).skills.find((entry) => entry.skillKey === skill.skillKey)?.note
        return (
          <li key={tag.code} data-group={tag.group}>
            <TraitRanking code={tag.code} heroId={heroId} of={tag.of}>
              <button type="button">
                <Icon size={15} />
                <span className="wiki-skill-trait-name">{text(info.shortVi, info.shortEn)}</span>
                {note && <span className="wiki-skill-trait-note">{note}</span>}
                {tag.rank != null && (
                  <span className="wiki-skill-trait-rank" title={text("Hạng trong số tướng có", "Rank among heroes")}>
                    #{tag.rank}
                  </span>
                )}
              </button>
            </TraitRanking>
          </li>
        )
      })}
    </ul>
  )
}
