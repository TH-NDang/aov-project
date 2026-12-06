import { useMemo, useState } from "react"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/public-overlay"
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiImage } from "../../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { normalizedHeroSearch } from "../../../lib/hero-classifications"
import type { HeroListItem } from "../../../lib/hero-api"
import "./build-hero-picker.css"

function HeroFace({ hero, size }: { hero: HeroListItem | undefined; size: number }) {
  const picture = hero?.head?.currentVersion ?? hero?.portrait?.currentVersion
  return picture ? (
    <WikiImage
      frameWidth={size}
      src={picture.url}
      focus={picture.focalPoint}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
    />
  ) : (
    <WikiIcon name="hero" size={Math.round(size / 2)} />
  )
}

/**
 * The hero a build is for: the hero's face and name as a button that opens every hero, found by name. A build needs no
 * hero, so the list can also leave the hero out.
 */
export function BuildHeroPicker({
  heroes,
  hero,
  onHero,
}: {
  heroes: readonly HeroListItem[]
  hero: HeroListItem | undefined
  onHero: (code: string | null) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const needle = normalizedHeroSearch(search)
  const shown = useMemo(() => {
    const { compare } = new Intl.Collator(locale, { sensitivity: "base" })
    return heroes
      .filter((entry) => !needle || normalizedHeroSearch(`${entry.name} ${entry.code}`).includes(needle))
      .sort((a, b) => compare(a.name, b.name))
  }, [heroes, needle, locale])

  function pick(code: string | null) {
    onHero(code)
    setOpen(false)
    setSearch("")
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className="wiki-build-hero-trigger" data-empty={hero ? undefined : ""}>
        <span className="wiki-build-hero-face">
          <HeroFace hero={hero} size={48} />
        </span>
        <span className="wiki-build-hero-name">
          <small>{text("Build cho", "Build for")}</small>
          {hero?.name ?? text("Chọn tướng", "Pick a hero")}
        </span>
        <WikiIcon name="chevron" size={16} />
      </PopoverTrigger>
      <PopoverContent
        className="wiki-build-hero-panel"
        drawerTitle={text("Chọn tướng", "Pick a hero")}
        align="start"
        sideOffset={8}
      >
        <div className="wiki-build-hero-body">
          <label className="wiki-build-hero-search">
            <WikiIcon name="search" size={18} />
            <span className="sr-only">{text("Tìm tên tướng", "Search hero names")}</span>
            <input
              type="search"
              enterKeyHint="go"
              value={search}
              maxLength={120}
              placeholder={text("Tìm tên tướng…", "Search hero names…")}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                // Part of a name and Enter picks the first hero found.
                if (event.key !== "Enter" || !needle || !shown[0]) return
                event.preventDefault()
                pick(shown[0].code)
              }}
            />
          </label>
          <ul className="wiki-build-hero-grid">
            {shown.map((entry) => (
              <li key={entry.id}>
                <button type="button" aria-pressed={entry.code === hero?.code} onClick={() => pick(entry.code)}>
                  <span className="wiki-build-hero-face">
                    <HeroFace hero={entry} size={56} />
                  </span>
                  <span className="wiki-build-hero-grid-name">{entry.name}</span>
                </button>
              </li>
            ))}
          </ul>
          {!shown.length && (
            <p className="wiki-build-hero-none" role="status">
              {text("Không có tướng nào khớp.", "No hero matches.")}
            </p>
          )}
          {hero && (
            <button type="button" className="wiki-build-hero-clear" onClick={() => pick(null)}>
              <WikiIcon name="close" size={16} />
              {text("Không chọn tướng", "No hero")}
            </button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
