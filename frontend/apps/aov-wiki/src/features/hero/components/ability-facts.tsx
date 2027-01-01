import { heroTraitIcons } from "@aov/ui/components/hero-trait-icons"
import { heroTraitInfo } from "@aov/ui/lib/hero-traits"
import { useWikiText } from "../../../context/wiki-context"
import type { HeroTrait } from "../model/hero-trait-list"
import "./ability-facts.css"

/** The cooldown and what the ability costs, as words to read; nothing for an ability that has neither. */
export function AbilityFacts({
  cooldown,
  cost,
}: {
  cooldown: string | null
  cost: { label: string; value: string } | null
}) {
  const text = useWikiText()
  if (!cooldown && !cost) return null
  return (
    <span className="wiki-ability-facts">
      {cooldown && (
        <span>
          <small>{text("Hồi chiêu", "Cooldown")}</small> {cooldown}
        </span>
      )}
      {cost && (
        <span>
          <small>{cost.label}</small> {cost.value}
        </span>
      )}
    </span>
  )
}

/** What the ability gives the hero, as words with nothing to press: the trait board under the kit lists who shares it. */
export function AbilityTraits({ traits }: { traits: readonly HeroTrait[] }) {
  const text = useWikiText()
  if (!traits.length) return null
  return (
    <ul className="wiki-ability-traits" aria-label={text("Đặc điểm của chiêu", "What this ability gives")}>
      {traits.map((trait) => {
        const info = heroTraitInfo(trait.code)!
        const Icon = heroTraitIcons[info.code]
        return (
          <li key={trait.code}>
            <Icon size={16} />
            {text(info.shortVi, info.shortEn)}
          </li>
        )
      })}
    </ul>
  )
}
