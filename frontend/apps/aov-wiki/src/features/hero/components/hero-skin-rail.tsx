import { useEffect, useMemo, useRef, type CSSProperties } from "react"
import { skinRailColumns } from "@aov/ui/lib/skin-rail"
import { SKIN_RANK_LETTERS, SkinRankPlate, SkinThemeMedal } from "@aov/ui/components/skin-tier-marks"
import { WikiTip } from "../../../components/wiki-tip"
import { SlideRow } from "../../../components/slide-row"
import { useWikiText } from "../../../context/wiki-context"
import type { SkinEntry, SkinGroup } from "../../../lib/skin-api"
import { skinPlace, skinShelves, type SkinShelf } from "../../../lib/skin-groups"
import { previewSource, SkinArtwork, skinId } from "../../../components/skin-artwork"
import { preloadPicture } from "@aov/ui/lib/sized-image"
import { useDragScroll } from "@aov/ui/hooks/use-drag-scroll"
import "./hero-skin-rail.css"

/** Loads a skin's large picture ahead of the reader choosing it. */
export function preloadSkin(skin: SkinEntry) {
  const source = previewSource(skin)
  if (source) preloadPicture(source, 768)
}

const railStyle = (count: number, shelves?: readonly SkinShelf[]) =>
  ({
    "--skin-columns": skinRailColumns(
      count,
      shelves?.map((shelf) => shelf.skins.length),
    ),
  }) as CSSProperties

/** The name of the theme a skin's label is filed under, else the label's own name. */
const themeOf = (groups: readonly SkinGroup[], skin: SkinEntry) =>
  groups.find((group) => group.code === skin.badge?.group)?.name ?? skin.badge?.name ?? ""

export function HeroSkinRailSkeleton({ className }: { className?: string }) {
  return (
    <div className={`wiki-hero-skin-rail ${className ?? ""}`} style={railStyle(6)} aria-hidden="true">
      <div className="wiki-hero-skin-shelf-thumbs">
        {Array.from({ length: 6 }, (_, index) => (
          <span className="wiki-hero-skin-thumb wiki-skeleton" key={index} />
        ))}
      </div>
    </div>
  )
}

/**
 * Every skin of the hero, finest first, in shelves of one rank, each headed by its plate so the reader sees the order.
 * A skin placed at its theme's estimated rank wears the theme's medal and says so on hover.
 */
export function HeroSkinRail({
  className,
  skins,
  groups,
  selectedKey,
  browsed,
  onSelect,
  onMove,
}: {
  className?: string
  /** The skins in tier order. */
  skins: readonly SkinEntry[]
  groups: readonly SkinGroup[]
  selectedKey: string
  /** Whether the reader has chosen a skin yet; until then the rail keeps its place on the page. */
  browsed: boolean
  onSelect: (skin: SkinEntry) => void
  onMove: (delta: number) => void
}) {
  const text = useWikiText()
  const scroll = useDragScroll<HTMLElement>("horizontal")
  const activeThumb = useRef<HTMLButtonElement>(null)
  const focusThumb = useRef(false)
  const shelves = useMemo(() => skinShelves(skins), [skins])
  const shelfName = (shelf: SkinShelf) =>
    shelf.rank
      ? text(`Bậc ${SKIN_RANK_LETTERS[shelf.rank]}`, `${SKIN_RANK_LETTERS[shelf.rank]} tier`)
      : text("Chưa rõ bậc", "No rank")

  useEffect(() => {
    if (!browsed) return
    // The rail scrolls, not the shelf around the thumbnail: centre the thumbnail in the rail.
    const thumb = activeThumb.current
    const rail = scroll.ref.current
    if (thumb && rail) {
      const offset = thumb.getBoundingClientRect().left - rail.getBoundingClientRect().left
      rail.scrollTo({ left: rail.scrollLeft + offset - (rail.clientWidth - thumb.offsetWidth) / 2 })
    }
    if (focusThumb.current) thumb?.focus({ preventScroll: true })
    focusThumb.current = false
  }, [browsed, selectedKey, scroll.ref])

  return (
    // On a phone the rail slides without a scrollbar: its ends fade while more lies beyond them.
    <SlideRow
      trackRef={scroll.ref}
      row={{
        className: `wiki-hero-skin-rail ${className ?? ""}`,
        style: railStyle(skins.length, shelves),
        role: "group",
        "aria-label": text("Chọn trang phục", "Choose a skin"),
        ...scroll.handlers,
        onKeyDown: (event) => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return
          event.preventDefault()
          focusThumb.current = true
          onMove(event.key === "ArrowRight" ? 1 : -1)
        },
      }}
    >
      {shelves.map((shelf) => (
        <div key={shelf.key} className="wiki-hero-skin-shelf" role="group" aria-label={shelfName(shelf)}>
          <span className="wiki-hero-skin-shelf-head" aria-hidden="true">
            {shelf.rank ? <SkinRankPlate rank={shelf.rank} size={18} /> : shelfName(shelf)}
          </span>
          <div className="wiki-hero-skin-shelf-thumbs">
            {shelf.skins.map((skin) => {
              const active = skin.skinKey === selectedKey
              const guess = skinPlace(skin).guessed && shelf.rank ? SKIN_RANK_LETTERS[shelf.rank] : null
              return (
                <WikiTip
                  key={skin.skinKey}
                  title={skin.name}
                  line={
                    guess
                      ? text(
                          `${themeOf(groups, skin)} · ước lượng ngang ${guess}`,
                          `${themeOf(groups, skin)} · about ${guess}`,
                        )
                      : undefined
                  }
                >
                  <button
                    ref={active ? activeThumb : undefined}
                    type="button"
                    className="wiki-hero-skin-thumb"
                    data-skin-card={skinId(skin)}
                    aria-current={active || undefined}
                    aria-label={`${text("Xem", "View")} ${skin.name}`}
                    tabIndex={active ? 0 : -1}
                    onPointerEnter={() => preloadSkin(skin)}
                    onClick={() => onSelect(skin)}
                  >
                    <SkinArtwork skin={skin} />
                    {guess && (
                      <span className="wiki-hero-skin-thumb-theme" aria-hidden="true">
                        <SkinThemeMedal theme={skin.badge?.group ?? ""} size={16} />
                      </span>
                    )}
                  </button>
                </WikiTip>
              )
            })}
          </div>
        </div>
      ))}
    </SlideRow>
  )
}
