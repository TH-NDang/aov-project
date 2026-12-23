import { Plus, X } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import type { PublicHero } from "@/lib/public-heroes"
import type { LibraryHeroes } from "./use-library-heroes"
import { HeroFace, HeroPicker } from "./hero-picker"
import { MAX_HEROES } from "./skin-heroes"
import "./hero-tags.css"

/** The heroes a video is about: each can be taken off, and the list adds others. */
export function HeroTags({
  heroes,
  value,
  disabled,
  onChange,
}: {
  heroes: LibraryHeroes
  value: readonly string[]
  disabled: boolean
  onChange: (heroIds: string[]) => void
}) {
  const without = (id: string) => value.filter((other) => other !== id)
  const toggle = ({ id }: PublicHero) =>
    onChange(value.includes(id) ? without(id) : [...value, id].slice(0, MAX_HEROES))
  return (
    <ul className="cvh-tags" aria-label="Tướng trong video">
      {value.map((id) => {
        const hero = heroes.byId.get(id)
        return (
          <li key={id} className="cvh-tag type-body">
            <HeroFace hero={hero} />
            {hero?.name ?? "…"}
            {!disabled && (
              <button
                type="button"
                className="cvh-remove"
                aria-label={`Bỏ ${hero?.name ?? "tướng này"}`}
                onClick={() => onChange(without(id))}
              >
                <X aria-hidden className="size-3.5" />
              </button>
            )}
          </li>
        )
      })}
      {!disabled && value.length < MAX_HEROES && (
        <li>
          <HeroPicker heroes={heroes.pickable} selected={value} onToggle={toggle}>
            <Button type="button" size="sm" variant="outline">
              <Plus aria-hidden /> {value.length ? "Thêm" : "Chọn tướng"}
            </Button>
          </HeroPicker>
        </li>
      )}
    </ul>
  )
}
