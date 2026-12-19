import { useState, type ReactNode, type Ref } from "react"
import { PublicDrawer, PublicDrawerContent } from "@aov/ui/components/public-overlay"
import { HeroGlyph } from "../../../components/hero-glyph"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiContext, wikiText } from "../../../context/wiki-context"
import { heroOptionShort } from "../../../lib/hero-classifications"
import type { HeroSort } from "../../../lib/hero-order"
import { HeroFilterTiles, type HeroFilterGroup } from "./hero-filter-tiles"
import { HeroSortMark, sortName } from "./hero-sort-mark"
import "./hero-filter-bar.css"

const tiles = (group: HeroFilterGroup) => (
  <HeroFilterTiles
    key={group.key}
    label={group.label}
    options={group.options}
    selected={group.selected}
    onToggle={group.toggle}
    counts={group.counts}
  />
)

type BarSheet = "position" | "role" | "more" | "sort"

/** What a button of the bar shows of its groups: the chosen marks, or the group's own mark when nothing is chosen. */
function BarFace({ groups, idle, name }: { groups: readonly HeroFilterGroup[]; idle: ReactNode; name: string }) {
  const { locale } = useWikiContext()
  const chosen = groups.flatMap((group) => group.options.filter((option) => group.selected.includes(option.value)))
  const word =
    chosen.length === 1
      ? heroOptionShort(chosen[0]!)
      : chosen.length > 1
        ? wikiText(locale, `${name} · ${chosen.length}`, `${name} · ${chosen.length}`)
        : name
  return (
    <>
      <span className="wiki-hero-bar-marks" data-chosen={chosen.length > 0 || undefined}>
        {chosen.length
          ? chosen.slice(0, 3).map((option) => <HeroGlyph key={option.value} name={option.glyph} />)
          : idle}
      </span>
      <span className="wiki-hero-bar-name">{word}</span>
    </>
  )
}

/**
 * The filters and the order of the library on a phone, as a bar pinned under the header with the list it narrows:
 * lanes, roles, more filters, order, and a way back to every hero while filtered. Each button shows what is chosen and
 * opens a short sheet from the bottom with only its own choices, as large tiles that apply as they are tapped. The bar
 * follows the header as it tucks away (`data-under-header`); the list's name rises into the header once the bar pins
 * (owner, 19/12/2026: the filters were a dock at the bottom of the screen until then).
 */
export function HeroFilterBar({
  ref,
  groups,
  sorts,
  sort,
  onSort,
  onClear,
  found,
}: {
  ref?: Ref<HTMLDivElement>
  groups: readonly HeroFilterGroup[]
  sorts: readonly HeroSort[]
  sort: HeroSort
  onSort: (sort: HeroSort) => void
  /** Clears the groups named, or every group when none is named. */
  onClear: (keys?: readonly HeroFilterGroup["key"][]) => void
  found: number
}) {
  const { locale } = useWikiContext()
  const [open, setOpen] = useState<BarSheet | null>(null)
  const lanes = groups.filter((group) => group.key === "position")
  const roles = groups.filter((group) => group.key === "role")
  const more = groups.filter((group) => group.key === "difficulty" || group.key === "changed")
  const filtered = groups.some((group) => group.selected.length > 0)
  const sheetGroups = open === "position" ? lanes : open === "role" ? roles : open === "more" ? more : []
  const moreName = wikiText(locale, "Lọc thêm", "More")
  const sheetTitle =
    open === "sort"
      ? wikiText(locale, "Xếp theo", "Sort by")
      : open === "more"
        ? moreName
        : (sheetGroups[0]?.label ?? "")
  const button = (sheet: BarSheet, face: ReactNode) => (
    <button
      type="button"
      className="wiki-hero-bar-button"
      aria-haspopup="dialog"
      aria-expanded={open === sheet}
      onClick={() => setOpen(sheet)}
    >
      {face}
    </button>
  )
  return (
    <>
      <div ref={ref} className="wiki-hero-bar" data-under-header>
        <div
          className="wiki-hero-bar-plate"
          role="group"
          aria-label={wikiText(locale, "Lọc và xếp tướng", "Filter and sort heroes")}
        >
          {button("position", <BarFace groups={lanes} name={lanes[0]?.label ?? ""} idle={<HeroGlyph name="mid" />} />)}
          {button("role", <BarFace groups={roles} name={roles[0]?.label ?? ""} idle={<HeroGlyph name="warrior" />} />)}
          {more.length > 0 &&
            button("more", <BarFace groups={more} name={moreName} idle={<HeroGlyph name="medium" />} />)}
          {sorts.length > 1 &&
            button(
              "sort",
              <>
                <span className="wiki-hero-bar-marks">
                  <HeroSortMark sort={sort} size={20} />
                </span>
                <span className="wiki-hero-bar-name">{sortName(locale, sort)}</span>
              </>,
            )}
          {filtered && (
            <button
              type="button"
              className="wiki-hero-bar-button"
              data-clear
              aria-label={wikiText(locale, "Xóa bộ lọc", "Clear filters")}
              onClick={() => onClear()}
            >
              <span className="wiki-hero-bar-marks">
                <WikiIcon name="close" size={18} />
              </span>
              <span className="wiki-hero-bar-name">{wikiText(locale, "Xóa", "Clear")}</span>
            </button>
          )}
        </div>
      </div>
      <PublicDrawer open={open !== null} onOpenChange={(next) => !next && setOpen(null)}>
        <PublicDrawerContent title={sheetTitle} aria-describedby={undefined}>
          {open === "sort" ? (
            <div className="wiki-hero-bar-sorts" role="radiogroup" aria-label={sheetTitle}>
              {sorts.map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={value === sort}
                  className="wiki-hero-bar-sort"
                  onClick={() => {
                    onSort(value)
                    setOpen(null)
                  }}
                >
                  <HeroSortMark sort={value} size={22} className="wiki-hero-bar-sort-mark" />
                  {sortName(locale, value)}
                  {value === sort && <WikiIcon name="check" size={18} />}
                </button>
              ))}
            </div>
          ) : (
            <>
              <div className="public-filter-body">
                {sheetGroups.map((group) => (
                  <fieldset key={group.key} className="wiki-hero-bar-group">
                    {sheetGroups.length > 1 && <legend>{group.label}</legend>}
                    {tiles(group)}
                  </fieldset>
                ))}
              </div>
              <div className="public-filter-actions">
                <button
                  type="button"
                  disabled={!sheetGroups.some((group) => group.selected.length)}
                  onClick={() => onClear(sheetGroups.map((group) => group.key))}
                >
                  {wikiText(locale, "Bỏ chọn", "Clear")}
                </button>
                <button type="button" data-primary onClick={() => setOpen(null)}>
                  {wikiText(locale, `Xem ${found} tướng`, `Show ${found} ${found === 1 ? "hero" : "heroes"}`)}
                </button>
              </div>
            </>
          )}
        </PublicDrawerContent>
      </PublicDrawer>
    </>
  )
}
