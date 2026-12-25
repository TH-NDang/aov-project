import { useState } from "react"
import { HeroFilterChips } from "../../components/hero-filter-chips"
import { HeroGlyph } from "../../components/hero-glyph"
import {
  WikiFilterBar,
  WikiFilterChoices,
  WikiFilterClear,
  WikiFilterField,
  WikiFilterSheet,
  usePinnedFilterBar,
} from "../../components/wiki-filter-bar"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import {
  heroOptionShort,
  HERO_CHANGE,
  HERO_ROLES,
  localizedHeroOptions,
  type HeroChange,
  type HeroRole,
} from "../../lib/hero-classifications"
import { MEASURE_NAMES, type RankingRow, type RankingSort } from "../../lib/ranking-series"
import { HeroFilterTiles } from "../../components/hero-filter-tiles"
import { VIEW_NAMES, viewSorts, type RankedView } from "./ranked-list"
import { ViewSwitch } from "../../components/view-switch"

export interface RankedFilterState {
  roles: readonly HeroRole[]
  changedOnly: boolean
  view: RankedView
  sort: RankingSort
  /** The list goes by how much the figure moved instead of by the figure. */
  byChange: boolean
}

interface RankedFiltersProps extends RankedFilterState {
  views: readonly RankedView[]
  rows: readonly RankingRow[]
  kinds: ReadonlyMap<string, readonly string[]>
  /** Whether anything is compared, so there is a move to sort by. */
  compared: boolean
  found: number
  onRole: (role: HeroRole) => void
  onChangedOnly: () => void
  onView: (view: RankedView) => void
  onSort: (sort: RankingSort, byChange: boolean) => void
  onClear: () => void
}

/** The heroes of a role on the board, as the board names it, and those the compared patches changed. */
function useCounts({ rows, kinds }: Pick<RankedFiltersProps, "rows" | "kinds">) {
  const roles = new Map<HeroRole, number>()
  for (const row of rows) {
    const role = row.role as HeroRole | null
    if (role) roles.set(role, (roles.get(role) ?? 0) + 1)
  }
  const changed = new Map<HeroChange, number>([["CHANGED", rows.filter((row) => kinds.has(row.heroId)).length]])
  return { roles, changed }
}

/** On a wide page: the views of the list on one line, the roles and the changed heroes as chips on the next. */
export function RankedToolbar(props: RankedFiltersProps) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const counts = useCounts(props)
  const sortable = props.view === "rates" || props.view === "figures"
  return (
    <div className="wiki-ranked-toolbar">
      <div className="wiki-ranked-toolbar-chips">
        <HeroFilterChips
          label={text("Vai trò", "Role")}
          options={localizedHeroOptions(HERO_ROLES, locale)}
          selected={props.roles}
          onToggle={props.onRole}
          counts={counts.roles}
        />
        {(counts.changed.get("CHANGED") ?? 0) > 0 && (
          <HeroFilterChips
            label={text("Phiên bản", "Version")}
            options={localizedHeroOptions(HERO_CHANGE, locale)}
            selected={props.changedOnly ? ["CHANGED"] : []}
            onToggle={props.onChangedOnly}
            counts={counts.changed}
          />
        )}
      </div>
      <div className="wiki-ranked-toolbar-views">
        <ViewSwitch
          label={text("Cách xem", "View")}
          options={props.views.map((value) => ({ value, label: text(...VIEW_NAMES[value]) }))}
          value={props.view}
          onChange={props.onView}
        />
        {sortable && props.compared && props.sort !== "tier" && (
          <ViewSwitch
            label={text("Xếp theo", "Sort by")}
            options={[
              { value: "value", label: text("Theo mức", "By value") },
              { value: "change", label: text("Theo tăng giảm", "By change") },
            ]}
            value={props.byChange ? "change" : "value"}
            onChange={(value) => props.onSort(props.sort, value === "change")}
          />
        )}
      </div>
    </div>
  )
}

type BarSheet = "view" | "role" | "sort"

/** On a phone: the view, the role and the order as three fields pinned under the header with the list. */
export function RankedFilterBar(props: RankedFiltersProps) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const counts = useCounts(props)
  const pinned = usePinnedFilterBar(true)
  const [open, setOpen] = useState<BarSheet | null>(null)
  const roles = localizedHeroOptions(HERO_ROLES, locale)
  const changes = localizedHeroOptions(HERO_CHANGE, locale)
  const chosen = [
    ...roles.filter((option) => props.roles.includes(option.value)),
    ...(props.changedOnly ? changes : []),
  ]
  const sortName = (sort: RankingSort) => (sort === "tier" ? "Tier" : text(...MEASURE_NAMES[sort].short))
  const sorts = viewSorts(props.view).flatMap((sort) => {
    const plain = { value: `${sort}:value`, label: sortName(sort) }
    if (sort === "tier" || !props.compared) return [plain]
    return [
      plain,
      { value: `${sort}:change`, label: text(`${sortName(sort)}: tăng nhiều nhất`, `${sortName(sort)}: biggest rise`) },
    ]
  })
  const sortable = props.view === "rates" || props.view === "figures"
  const field = (sheet: BarSheet) => ({ "aria-expanded": open === sheet, onClick: () => setOpen(sheet) })
  const close = (next: boolean) => !next && setOpen(null)
  return (
    <>
      <span ref={pinned.marker} aria-hidden="true" />
      <WikiFilterBar ref={pinned.bar} label={text("Lọc và xếp bảng", "Filter and sort the board")}>
        <WikiFilterField
          {...field("view")}
          mark={<WikiIcon name="table" size={18} />}
          name={text(...VIEW_NAMES[props.view])}
        />
        <WikiFilterField
          {...field("role")}
          mark={
            chosen.length ? (
              chosen.slice(0, 3).map((option) => <HeroGlyph key={option.value} name={option.glyph} />)
            ) : (
              <HeroGlyph name="warrior" />
            )
          }
          name={chosen.length === 1 ? heroOptionShort(chosen[0]!) : text("Vai trò", "Role")}
          count={chosen.length}
          chosen={chosen.length > 0}
        />
        {sortable && (
          <WikiFilterField {...field("sort")} mark={<WikiIcon name="sort" size={18} />} name={sortName(props.sort)} />
        )}
        {chosen.length > 0 && <WikiFilterClear onClick={props.onClear} />}
      </WikiFilterBar>
      <WikiFilterSheet open={open === "view"} onOpenChange={close} title={text("Cách xem", "View")}>
        <WikiFilterChoices
          label={text("Cách xem", "View")}
          options={props.views.map((value) => ({ value, label: text(...VIEW_NAMES[value]) }))}
          value={props.view}
          onChoose={(view) => {
            props.onView(view)
            setOpen(null)
          }}
        />
      </WikiFilterSheet>
      <WikiFilterSheet open={open === "sort"} onOpenChange={close} title={text("Xếp theo", "Sort by")}>
        <WikiFilterChoices
          label={text("Xếp theo", "Sort by")}
          options={sorts}
          value={`${props.sort}:${props.byChange ? "change" : "value"}`}
          onChoose={(value) => {
            const [sort, way] = value.split(":")
            props.onSort(sort as RankingSort, way === "change")
            setOpen(null)
          }}
        />
      </WikiFilterSheet>
      <WikiFilterSheet
        open={open === "role"}
        onOpenChange={close}
        title={text("Vai trò", "Role")}
        onClear={props.onClear}
        canClear={chosen.length > 0}
        show={text(`Xem ${props.found} tướng`, `Show ${props.found} heroes`)}
      >
        <HeroFilterTiles
          label={text("Vai trò", "Role")}
          options={roles}
          selected={props.roles}
          onToggle={props.onRole}
          counts={counts.roles}
        />
        {(counts.changed.get("CHANGED") ?? 0) > 0 && (
          <HeroFilterTiles
            label={text("Phiên bản", "Version")}
            options={changes}
            selected={props.changedOnly ? ["CHANGED"] : []}
            onToggle={props.onChangedOnly}
            counts={counts.changed}
          />
        )}
      </WikiFilterSheet>
    </>
  )
}
