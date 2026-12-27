import { useCallback } from "react"
import { useWikiText } from "../context/wiki-context"
import type { SkinEntry } from "../lib/skin-api"
import { useDragScroll } from "@aov/ui/hooks/use-drag-scroll"
import { SkinArtwork, skinId } from "./skin-artwork"
import { WikiTip } from "./wiki-tip"
import "./skin-preview-rail.css"

/** The skins the viewer steps through, as a row of small pictures that keeps the one on show in the middle. */
export function SkinPreviewRail({
  skins,
  current,
  oneHero,
  onPick,
}: {
  skins: readonly SkinEntry[]
  current: SkinEntry
  /** Every skin is the same hero's, so none needs the hero's name. */
  oneHero: boolean
  onPick: (skin: SkinEntry) => void
}) {
  const text = useWikiText()
  const rail = useDragScroll<HTMLDivElement>("horizontal")

  /**
   * Runs when the small picture of the skin on show enters the page or takes over from another one. The viewer's
   * content mounts a moment after it opens, which an effect on the open skin would miss.
   */
  const followThumb = useCallback((thumb: HTMLButtonElement | null) => {
    const rail = thumb?.parentElement
    if (!thumb || !rail) return
    // Only the rail moves, so choosing a skin never scrolls the viewer itself.
    rail.scrollTo({ left: thumb.offsetLeft - (rail.clientWidth - thumb.offsetWidth) / 2 })
    // The rail is one stop for the Tab key; while the focus is in it, the focus follows the skin on show.
    if (rail.contains(document.activeElement)) thumb.focus({ preventScroll: true })
  }, [])

  return (
    <div
      className="wiki-skin-preview-rail"
      ref={rail.ref}
      {...rail.handlers}
      // The rail scrolls sideways; a drag on it never pulls the phone drawer down.
      data-vaul-no-drag=""
      role="group"
      aria-label={
        oneHero
          ? text(`Trang phục khác của ${current.heroName}`, `Other skins of ${current.heroName}`)
          : text("Trang phục trong kết quả", "Skins in the results")
      }
    >
      {skins.map((entry) => {
        const active = skinId(entry) === skinId(current)
        const name = oneHero ? entry.name : `${entry.name} — ${entry.heroName}`
        return (
          <WikiTip key={skinId(entry)} title={entry.name} line={oneHero ? undefined : entry.heroName}>
            <button
              ref={active ? followThumb : undefined}
              type="button"
              className="wiki-skin-thumb"
              aria-current={active || undefined}
              aria-label={`${text("Xem", "View")} ${name}`}
              tabIndex={active ? 0 : -1}
              onClick={() => onPick(entry)}
            >
              <span className="wiki-skin-thumb-art">
                <SkinArtwork skin={entry} />
              </span>
            </button>
          </WikiTip>
        )
      })}
    </div>
  )
}
