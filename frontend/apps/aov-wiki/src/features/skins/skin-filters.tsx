import { useMemo, useRef, useState } from "react"
import { WikiImage } from "../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import type { SkinFilterOption } from "../../lib/skin-api"
import { SkinIcon } from "../../components/skin-icon"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiTip } from "../../components/wiki-tip"
import { HeroQuickSwitch, type HeroListShape } from "../../components/hero-quick-switch"
import { WikiFilterField } from "../../components/wiki-filter-bar"

/** A hero of the collection: its code and name, with its id and face where the hero list has them. */
export type FilterOption = SkinFilterOption & { id?: string; image?: string }

/** A hero's face as the picture of a choice, with the Heroes section's helmet while there is none. */
function FilterArt({ image }: { image?: string }) {
  const [failed, setFailed] = useState<string>()
  return (
    <span className="wiki-skin-filter-art" aria-hidden="true">
      {image && image !== failed ? (
        <WikiImage
          className="wiki-skin-filter-image"
          frameWidth={32}
          src={image}
          alt=""
          onError={() => setFailed(image)}
        />
      ) : (
        <SkinIcon name="hero" size={16} />
      )}
    </span>
  )
}

/**
 * The hero filter: a button saying which hero the collection is narrowed to, opening the Wiki's own hero list (the one
 * the hero page and the build page switch heroes with) with a search field, lane and role filters and large faces, each
 * counting its skins, the heroes with new skins first. A hero with forms (Flowborn) is listed as each form, which holds its
 * own skins. Every hero is listed, those with no skin yet too (a quiet 0),
 * and the list can be ordered by how many skins each hero has, most first. Once set, a way to clear it without opening
 * the list.
 */
export function HeroFilter({
  field = false,
  value,
  options,
  counts,
  fresh,
  pathOf,
  clearPath,
  onClear,
}: {
  /** A field of the phone's filter bar, which clears every filter at its end: no clear button of its own. */
  field?: boolean
  value: string
  options: readonly FilterOption[]
  /** How many skins each hero has, by code; a hero missing from it has none. */
  counts: ReadonlyMap<string, number>
  /** The heroes of the newest skins, newest first. */
  fresh: readonly string[]
  /** The internal address of the collection narrowed to a hero, the other filters kept. */
  pathOf: (code: string) => string
  /** The internal address of the collection without the hero filter. */
  clearPath: string
  onClear: () => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const root = useRef<HTMLDivElement>(null)
  const chosen = options.find((option) => option.code === value)
  const label = text("Tướng", "Hero")
  const allLabel = text("Tất cả tướng", "All heroes")
  const name = label.toLocaleLowerCase(locale)
  const shape = useMemo<HeroListShape>(
    () => ({
      lead: fresh.length ? { title: text("Có trang phục mới", "New skins"), codes: fresh } : undefined,
      note: (hero) => {
        const count = counts.get(hero.code) ?? 0
        return count
          ? { value: String(count), label: text(`${count} trang phục`, `${count} ${count === 1 ? "skin" : "skins"}`) }
          : { value: "0", label: text("chưa có trang phục", "no skins yet"), empty: true }
      },
      rank: {
        page: "skins",
        label: text("Nhiều trang phục", "Most skins"),
        count: (hero) => counts.get(hero.code) ?? 0,
        title: text("Có trang phục", "With skins"),
        noneTitle: text("Chưa có trang phục", "No skins yet"),
      },
      title: text("Lọc theo tướng", "Filter by hero"),
      clearLabel: allLabel,
    }),
    [counts, fresh, text, allLabel],
  )

  if (field)
    return (
      <HeroQuickSwitch
        currentHeroId={chosen?.id}
        heroPath={pathOf}
        clearPath={clearPath}
        shape={shape}
        trigger={
          <WikiFilterField
            mark={value ? <FilterArt image={chosen?.image} /> : <SkinIcon name="hero" size={16} />}
            name={value ? (chosen?.name ?? value) : label}
            chosen={!!value}
            aria-label={`${text("Lọc theo", "Filter by")} ${name}${value ? `: ${chosen?.name ?? value}` : ""}`}
          />
        }
      />
    )
  return (
    <div ref={root} className="wiki-skin-filter" data-active={!!value || undefined}>
      <HeroQuickSwitch
        currentHeroId={chosen?.id}
        heroPath={pathOf}
        clearPath={clearPath}
        shape={shape}
        trigger={
          <button
            type="button"
            className="wiki-tier-trigger wiki-skin-hero-trigger"
            aria-label={`${text("Lọc theo", "Filter by")} ${name}${value ? `: ${chosen?.name ?? value}` : ""}`}
          >
            {value ? <FilterArt image={chosen?.image} /> : <SkinIcon name="hero" size={16} />}
            <span>{value ? (chosen?.name ?? value) : label}</span>
            <WikiIcon name="chevron" size={16} className="wiki-tier-trigger-chevron" />
          </button>
        }
      />
      {!!value && (
        <WikiTip title={text("Bỏ lọc", "Clear the filter")} line={name}>
          <button
            type="button"
            className="wiki-skin-filter-clear"
            aria-label={`${text("Bỏ lọc theo", "Clear the filter by")} ${name}`}
            onClick={() => {
              // The button goes away with the choice, so the focus moves to the button it belonged to.
              root.current?.querySelector<HTMLElement>(".wiki-tier-trigger")?.focus()
              onClear()
            }}
          >
            <SkinIcon name="close" size={14} />
          </button>
        </WikiTip>
      )}
    </div>
  )
}
