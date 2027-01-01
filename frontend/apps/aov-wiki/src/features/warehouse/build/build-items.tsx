import { useMemo, useRef, useState } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { itemFits } from "@aov/ui/lib/build-items"
import { ITEM_STAT_FILTERS, itemReaderContent } from "@aov/ui/lib/item-description"
import { itemMatchesCategory } from "@aov/ui/lib/item-layout"
import { SwipePanes } from "../../../components/swipe-panes"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { useUsualBuilds } from "../../../lib/use-hero-builds"
import { matchesWarehouseSearch, warehouseName, warehouseText } from "../../../lib/warehouse-types"
import type { WarehouseItem } from "../use-item-catalog"
import { PiecePeek } from "../../../components/piece-peek"
import { ItemCard } from "./build-readings"
import { shelves, usualItems, wareStats, type WareStat } from "./build-shop"
import { BuildShopBar } from "./build-shop-bar"
import { BuildWare } from "./build-ware"
import type { BuildCatalog } from "./use-build-catalog"
import "./build-items.css"

/** How many of the hero's usual items the shop puts first: a row on a wide page, a row that slides on a phone. */
const USUAL_WIDE = 6
const USUAL_PHONE = 10

const NO_STATS: WareStat[] = []

/**
 * The shop for the open slot. First what top players hold on the hero and the build does not yet, then the items of a
 * shop group, or what a search finds, kept to one stat if the reader asks; pressing one puts it in the slot. Finished
 * items come first; the parts they are made of stay folded after them, since few builds hold one. The shop offers only
 * what fits beside the other slots (`itemFits`): with boots in another slot no boots are shown, and a group with nothing
 * left to offer hides its tab. On a phone a swipe goes to the next group.
 */
export function BuildItems({
  hero,
  items,
  slot,
  catalog,
  onPut,
  onTry,
}: {
  hero: { code: string; name: string } | undefined
  items: readonly (string | null)[]
  slot: number
  catalog: BuildCatalog
  onPut: (code: string) => void
  /** The item the reader points at, so the page can show what it would change; null once they leave it. */
  onTry: (code: string | null) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const compact = usePageLayout() === "compact"
  const groups = useMemo(
    () => [...catalog.itemGroups].sort((a, b) => a.displayOrder - b.displayOrder),
    [catalog.itemGroups],
  )
  const chosen = items[slot] ? catalog.item.get(items[slot]!) : undefined
  // What the other slots hold: an item fits the chosen slot only beside them.
  const held = items.map((code, at) =>
    code && at !== slot ? { group: catalog.item.get(code)?.content.categoryCode } : null,
  )
  const fits = (entry: WarehouseItem) => itemFits(held, { group: entry.content.categoryCode })
  const offered = groups.filter((group) =>
    catalog.items.some((entry) => itemMatchesCategory(entry, group.code) && fits(entry)),
  )
  const [category, setCategory] = useState<string | null>(null)
  const wanted = category ?? chosen?.content.categoryCode
  const at = Math.max(
    0,
    offered.findIndex((group) => group.code === wanted),
  )
  const shown = offered[at]?.code ?? ""
  const [search, setSearch] = useState("")
  const [stat, setStat] = useState<string | null>(null)
  const [unfolded, setUnfolded] = useState(false)
  const bar = useRef<HTMLDivElement>(null)
  const shop = useRef<HTMLDivElement>(null)
  const marker = useRef<HTMLElement>(null)
  const parts = useMemo(
    () => new Set(catalog.items.flatMap((entry) => entry.content.components.map((part) => part.itemId))),
    [catalog.items],
  )
  const stats = useMemo(
    () =>
      new Map(
        catalog.items.map((entry) => [
          entry.id,
          wareStats(itemReaderContent(entry.content, warehouseText(entry.content.translations, locale), locale)),
        ]),
      ),
    [catalog.items, locale],
  )
  const statsOf = (id: string) => stats.get(id) ?? NO_STATS

  const { usual } = useUsualBuilds(hero?.code ?? "")
  const usualHere = useMemo(() => {
    const byId = new Map(catalog.items.map((entry) => [entry.id, entry]))
    const holds = items.flatMap((code) => (code && catalog.item.get(code)?.id) || [])
    return usualItems(usual, holds).flatMap(({ id, share }) => {
      const entry = byId.get(id)
      return entry && !holds.includes(id) ? [{ entry, share }] : []
    })
  }, [usual, items, catalog.items, catalog.item])
  const offeredUsual = usualHere.filter(({ entry }) => fits(entry)).slice(0, compact ? USUAL_PHONE : USUAL_WIDE)

  const searching = !!search.trim()
  const found = (group: string) =>
    catalog.items.filter((entry) =>
      searching ? matchesWarehouseSearch(entry, search, locale) : itemMatchesCategory(entry, group),
    )
  // Every stat the group gives is offered, whatever is filtered on, so the row stays as it is while the reader compares.
  const givenBy = (group: string) =>
    new Set(
      found(group)
        .filter(fits)
        .flatMap((entry) => statsOf(entry.id).map(({ filter }) => filter.key)),
    )
  const given = givenBy(shown)
  // A group without the stat shows all it has, also while a swipe only brings it into view.
  const keptIn = (group: string) => (stat && givenBy(group).has(stat) ? stat : null)

  /** Another group, read from its top: on a phone the shop may be scrolled far under the bar pinned over it. */
  function show(group: string) {
    setCategory(group)
    setSearch("")
    const box = shop.current
    if (compact && box && bar.current && box.getBoundingClientRect().top < bar.current.getBoundingClientRect().bottom)
      box.scrollIntoView({ block: "start", behavior: "smooth" })
  }

  return (
    <PiecePeek
      card={(code) => {
        const entry = catalog.item.get(code)
        return entry && <ItemCard entry={entry} />
      }}
    >
      {(peek) => {
        const ware = (entry: WarehouseItem, filtered: string | null, share?: number) => (
          <BuildWare
            key={entry.id}
            entry={entry}
            stats={statsOf(entry.id)}
            filtered={filtered}
            count={items.filter((code) => code === entry.code).length}
            share={share}
            slot={slot}
            peek={peek(entry.code)}
            onPut={() => onPut(entry.code)}
            onTry={onTry}
          />
        )
        const shelf = (group: string) => {
          const all = found(group)
          const fitting = all.filter(fits)
          const kept = keptIn(group)
          const { finished, parts: made } = shelves(fitting, { parts, stat: kept, statsOf })
          // A search that only found what the build holds elsewhere names that item, rather than say that nothing matched.
          const blocking =
            all.length && !fitting.length
              ? items.find((_, index) => held[index]?.group === all[0]!.content.categoryCode)
              : undefined
          const blocker = blocking ? catalog.item.get(blocking) : undefined
          // What the reader looks for may be a part, and a shelf with nothing else on it has nothing to fold away for.
          const open = unfolded || searching || !finished.length
          return (
            <div className="wiki-build-shelves">
              {finished.length > 0 && (
                <section className="wiki-build-shop" aria-label={text("Đồ hoàn chỉnh", "Finished items")}>
                  <h3>{text("Đồ hoàn chỉnh", "Finished items")}</h3>
                  <ul>{finished.map((entry) => ware(entry, kept))}</ul>
                </section>
              )}
              {made.length > 0 && (
                <section className="wiki-build-shop" aria-label={text("Đồ thành phần", "Components")}>
                  <h3>
                    <button type="button" aria-expanded={open} onClick={() => setUnfolded(!open)}>
                      {text("Đồ thành phần", "Components")}
                      <span>{made.length}</span>
                      <WikiIcon name="chevron" size={16} />
                    </button>
                  </h3>
                  {open && <ul>{made.map((entry) => ware(entry, kept))}</ul>}
                </section>
              )}
              {!finished.length && !made.length && (
                <p className="wiki-build-shop-none" role="status">
                  {blocker
                    ? text(
                        `Build đã có ${warehouseName(blocker, locale)}, nhóm này chỉ giữ một món. Chọn món đó để đổi.`,
                        `The build already has ${warehouseName(blocker, locale)}, one of this group per build. Pick it to change it.`,
                      )
                    : text("Không có món nào khớp.", "No item matches.")}
                </p>
              )}
            </div>
          )
        }
        return (
          <div className="wiki-build-items">
            {hero && offeredUsual.length > 0 && (
              <section className="wiki-build-shop" data-usual="">
                <h3>{text(`Thường lên cho ${hero.name}`, `Usual on ${hero.name}`)}</h3>
                <ul>{offeredUsual.map(({ entry, share }) => ware(entry, null, share))}</ul>
              </section>
            )}
            <BuildShopBar
              ref={bar}
              groups={offered}
              group={shown}
              search={search}
              stats={ITEM_STAT_FILTERS.filter(({ key }) => given.has(key))}
              stat={keptIn(shown)}
              onGroup={show}
              onSearch={setSearch}
              onStat={setStat}
            />
            <div className="wiki-build-shop-list" ref={shop}>
              {compact && !searching && offered.length > 1 ? (
                <SwipePanes
                  key={offered.map(({ code }) => code).join()}
                  panes={offered.map(({ code }) => shelf(code))}
                  chosen={at}
                  marker={marker}
                  onChoose={(next) => show(offered[next]!.code)}
                />
              ) : (
                shelf(shown)
              )}
            </div>
          </div>
        )
      }}
    </PiecePeek>
  )
}
