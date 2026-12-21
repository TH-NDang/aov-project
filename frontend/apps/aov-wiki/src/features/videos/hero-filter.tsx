import { useMemo, useState, type ReactElement } from "react"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/public-overlay"
import { foldSearchText } from "@aov/ui/lib/search-text"
import type { HeroFace } from "../../components/official-videos/use-hero-faces"
import { WikiFilterField } from "../../components/wiki-filter-bar"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiText } from "../../context/wiki-context"

/**
 * Narrows the videos to one hero: a chip with the hero's face once one is chosen, which clears it, or a button that opens
 * the heroes to pick from, searchable by name. On a phone it is a field of the filter bar, which shows the chosen face
 * and opens the heroes again; the bar's own way back clears it.
 */
export function HeroFilter({
  faces,
  chosen,
  onChoose,
  field = false,
}: {
  faces: Map<string, HeroFace>
  chosen: string | null
  onChoose: (heroId: string | null) => void
  field?: boolean
}) {
  const text = useWikiText()
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const hero = chosen ? faces.get(chosen) : undefined
  const heroes = useMemo(() => {
    const needle = foldSearchText(search.trim())
    return [...faces.values()]
      .filter((face) => !face.shared && (!needle || foldSearchText(face.name).includes(needle)))
      .sort((first, second) => first.name.localeCompare(second.name))
  }, [faces, search])

  if (chosen && !field)
    return (
      <button
        type="button"
        className="wiki-vids-hero-chip"
        aria-label={`${text("Bỏ lọc theo tướng", "Clear hero filter")}: ${hero?.name ?? ""}`}
        onClick={() => onChoose(null)}
      >
        {hero?.head && <img src={hero.head} alt="" />}
        <span>{hero?.name ?? text("Tướng", "Hero")}</span>
        <WikiIcon name="close" size={14} />
      </button>
    )

  const trigger: ReactElement = field ? (
    <WikiFilterField
      mark={
        hero?.head ? <img className="wiki-vids-hero-face" src={hero.head} alt="" /> : <WikiIcon name="hero" size={16} />
      }
      name={hero?.name ?? text("Tướng", "Hero")}
      chosen={!!chosen}
    />
  ) : (
    <button type="button" className="wiki-vids-hero-pick">
      <WikiIcon name="hero" size={18} />
      {text("Theo tướng", "By hero")}
    </button>
  )
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent className="wiki-vids-hero-menu" align="end" drawerTitle={text("Chọn tướng", "Pick a hero")}>
        <input
          type="search"
          value={search}
          placeholder={text("Tìm tướng", "Search heroes")}
          aria-label={text("Tìm tướng", "Search heroes")}
          onChange={(event) => setSearch(event.target.value)}
        />
        <ul>
          {heroes.map((face) => (
            <li key={face.id}>
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  setSearch("")
                  onChoose(face.id)
                }}
              >
                {face.head ? <img src={face.head} alt="" loading="lazy" /> : <span className="wiki-vids-hero-blank" />}
                <span>{face.name}</span>
              </button>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
