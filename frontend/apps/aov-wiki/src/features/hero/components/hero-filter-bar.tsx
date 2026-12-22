import { useState, type ReactNode, type Ref } from "react"
import { HeroGlyph } from "../../../components/hero-glyph"
import {
  WikiFilterBar,
  WikiFilterChoices,
  WikiFilterClear,
  WikiFilterField,
  WikiFilterGroup,
  WikiFilterSheet,
} from "../../../components/wiki-filter-bar"
import { useWikiContext, wikiText } from "../../../context/wiki-context"
import { heroOptionShort } from "../../../lib/hero-classifications"
import type { HeroSort } from "../../../lib/hero-order"
import { HeroFilterTiles, type HeroFilterGroup } from "../../../components/hero-filter-tiles"
import { HeroSortMark, sortName } from "./hero-sort-mark"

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

/** What a field of the bar shows of its groups: the chosen marks, or the group's own mark when nothing is chosen. */
function face(groups: readonly HeroFilterGroup[], idle: ReactNode, name: string) {
  const chosen = groups.flatMap((group) => group.options.filter((option) => group.selected.includes(option.value)))
  return {
    mark: chosen.length
      ? chosen.slice(0, 3).map((option) => <HeroGlyph key={option.value} name={option.glyph} />)
      : idle,
    name: chosen.length === 1 ? heroOptionShort(chosen[0]!) : name,
    count: chosen.length,
    chosen: chosen.length > 0,
  }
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
  const sheetTitle = open === "more" ? moreName : (sheetGroups[0]?.label ?? "")
  const field = (sheet: BarSheet, shown: ReturnType<typeof face>) => (
    <WikiFilterField {...shown} aria-expanded={open === sheet} onClick={() => setOpen(sheet)} />
  )
  const close = (next: boolean) => !next && setOpen(null)
  return (
    <>
      <WikiFilterBar ref={ref} label={wikiText(locale, "Lọc và xếp tướng", "Filter and sort heroes")}>
        {field("position", face(lanes, <HeroGlyph name="mid" />, lanes[0]?.label ?? ""))}
        {field("role", face(roles, <HeroGlyph name="warrior" />, roles[0]?.label ?? ""))}
        {more.length > 0 && field("more", face(more, <HeroGlyph name="medium" />, moreName))}
        {sorts.length > 1 &&
          field("sort", {
            mark: <HeroSortMark sort={sort} size={18} />,
            name: sortName(locale, sort),
            count: 0,
            chosen: false,
          })}
        {filtered && <WikiFilterClear onClick={() => onClear()} />}
      </WikiFilterBar>
      <WikiFilterSheet open={open === "sort"} onOpenChange={close} title={wikiText(locale, "Xếp theo", "Sort by")}>
        <WikiFilterChoices
          label={wikiText(locale, "Xếp theo", "Sort by")}
          options={sorts.map((value) => ({
            value,
            label: sortName(locale, value),
            mark: <HeroSortMark sort={value} size={22} />,
          }))}
          value={sort}
          onChoose={(value) => {
            onSort(value)
            setOpen(null)
          }}
        />
      </WikiFilterSheet>
      <WikiFilterSheet
        open={open !== null && open !== "sort"}
        onOpenChange={close}
        title={sheetTitle}
        onClear={() => onClear(sheetGroups.map((group) => group.key))}
        canClear={sheetGroups.some((group) => group.selected.length)}
        show={wikiText(locale, `Xem ${found} tướng`, `Show ${found} ${found === 1 ? "hero" : "heroes"}`)}
      >
        {sheetGroups.map((group) =>
          sheetGroups.length > 1 ? (
            <WikiFilterGroup key={group.key} label={group.label}>
              {tiles(group)}
            </WikiFilterGroup>
          ) : (
            tiles(group)
          ),
        )}
      </WikiFilterSheet>
    </>
  )
}
