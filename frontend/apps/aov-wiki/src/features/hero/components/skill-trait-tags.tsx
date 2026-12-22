import { heroTraitInfo, traitSkillNotes } from "@aov/ui/lib/hero-traits"
import { useWikiText } from "../../../context/wiki-context"
import type { PublicSkill } from "../../../lib/hero-api"
import type { HeroTrait } from "../model/hero-trait-list"
import { heroTraitGroupIcons } from "@aov/ui/components/hero-trait-icons"
import { TraitHeroes } from "./hero-trait-heroes"
import "./skill-trait-tags.css"

/** A longer note is read in what the tag opens, so the tags stay a line to glance at. */
const SHORT_NOTE = 28

/** The ability's cooldown stands right above its tags, so a note that only says it again is left out. */
const COOLDOWN_NOTE = /^(hồi chiêu|cooldown)\s+[\d.,]+\s*\S*$/i

/** What a tag adds to its trait's name: a short note, without that name when the note opens with it. */
function shortNote(name: string, note: string | null | undefined) {
  if (!note || COOLDOWN_NOTE.test(note)) return null
  const opens = note.toLocaleLowerCase("vi").startsWith(name.toLocaleLowerCase("vi"))
  const rest = opens ? note.slice(name.length).replace(/^[\s,;:]+/, "") : note
  return rest && rest.length <= SHORT_NOTE ? rest : null
}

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
        const name = text(info.shortVi, info.shortEn)
        const full = traitSkillNotes(tag.detail, named).skills.find((entry) => entry.skillKey === skill.skillKey)?.note
        const note = shortNote(name, full)
        return (
          <li key={tag.code} data-trait-group={tag.group}>
            <TraitHeroes code={tag.code} heroId={heroId} of={tag.of} note={full}>
              <button type="button">
                <Icon size={16} />
                <span className="wiki-skill-trait-name">{name}</span>
                {note && <span className="wiki-skill-trait-note">{note}</span>}
              </button>
            </TraitHeroes>
          </li>
        )
      })}
    </ul>
  )
}
