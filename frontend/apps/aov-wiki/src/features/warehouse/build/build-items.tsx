import { useMemo, useState, type FocusEvent, type PointerEvent } from "react"
import { itemFits } from "@aov/ui/lib/build-items"
import { formatGameNumber } from "@aov/ui/lib/game-number"
import { itemMatchesCategory } from "@aov/ui/lib/item-layout"
import { GameCurrencyIcon } from "@aov/ui/components/game-currency-icon"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { matchesWarehouseSearch, warehouseName, warehouseText } from "../../../lib/warehouse-types"
import type { WarehouseItem } from "../use-item-catalog"
import { WarehouseArtwork } from "../warehouse-artwork"
import { ItemFacts } from "./build-item-facts"
import { BuildPeek, type PeekProps } from "./build-peek"
import { ItemCard } from "./build-readings"
import type { BuildCatalog } from "./use-build-catalog"
import "./build-items.css"

const byPrice = (a: WarehouseItem, b: WarehouseItem) =>
  (b.content.tier ?? 0) - (a.content.tier ?? 0) || (b.content.price ?? 0) - (a.content.price ?? 0)

/** One item of the shop. Pointed at with a mouse or reached by keyboard, it reads itself and the page weighs it. */
function Ware({
  entry,
  count,
  slot,
  peek,
  onPut,
  onTry,
}: {
  entry: WarehouseItem
  /** How many of it the build holds. */
  count: number
  slot: number
  peek: PeekProps
  onPut: () => void
  onTry: (code: string | null) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const name = warehouseName(entry, locale)
  const held = count ? text(`, đã có ${count}`, `, ${count} in the build`) : ""
  return (
    <li>
      <button
        type="button"
        className="wiki-build-ware"
        data-in={count ? "" : undefined}
        aria-label={text(`${name}${held}. Đặt vào ô ${slot + 1}`, `${name}${held}. Put in slot ${slot + 1}`)}
        {...peek}
        // The press fills the slot and the next one opens, so the card only comes with the pointer.
        onClick={onPut}
        onPointerEnter={(event: PointerEvent<HTMLElement>) => {
          peek.onPointerEnter(event)
          if (event.pointerType === "mouse") onTry(entry.code)
        }}
        onPointerLeave={(event: PointerEvent<HTMLElement>) => {
          peek.onPointerLeave(event)
          onTry(null)
        }}
        onFocus={(event: FocusEvent<HTMLElement>) => {
          peek.onFocus(event)
          if (event.target.matches(":focus-visible")) onTry(entry.code)
        }}
        onBlur={() => {
          peek.onBlur()
          onTry(null)
        }}
      >
        <WarehouseArtwork entry={entry} kind="items" />
        {count > 0 && <span className="wiki-build-ware-count">×{count}</span>}
        <span className="wiki-build-ware-name">{name}</span>
        {entry.content.price != null && (
          <span className="wiki-build-ware-price">{formatGameNumber(entry.content.price)}</span>
        )}
      </button>
    </li>
  )
}

/**
 * The shop for the open slot, as the game's own item screen: what the slot holds on a line, then the items by shop
 * group; pressing one puts it in the slot. Finished items come first; the parts they are made of follow, since a build
 * may hold one, such as a jungle item. The shop offers only what fits beside the other slots (`itemFits`): with boots
 * in another slot no boots are shown, and a group with nothing left to offer hides its tab.
 */
export function BuildItems({
  items,
  slot,
  catalog,
  onPut,
  onTry,
}: {
  items: readonly (string | null)[]
  slot: number
  catalog: BuildCatalog
  onPut: (code: string) => void
  /** The item the reader points at, so the page can show what it would change; null once they leave it. */
  onTry: (code: string | null) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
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
  const shown = offered.find((group) => group.code === wanted)?.code ?? offered[0]?.code ?? ""
  const [search, setSearch] = useState("")
  const parts = useMemo(
    () => new Set(catalog.items.flatMap((entry) => entry.content.components.map((part) => part.itemId))),
    [catalog.items],
  )
  const found = catalog.items.filter((entry) =>
    search.trim() ? matchesWarehouseSearch(entry, search, locale) : itemMatchesCategory(entry, shown),
  )
  const pool = found.filter(fits).sort(byPrice)
  // A search that only found what the build holds elsewhere names that item, rather than say that nothing matched.
  const blocking =
    found.length && !pool.length ? items.find((_, at) => held[at]?.group === found[0]!.content.categoryCode) : undefined
  const blocker = blocking ? catalog.item.get(blocking) : undefined
  const sections = [
    { key: "finished", title: text("Đồ hoàn chỉnh", "Finished items"), entries: pool.filter((e) => !parts.has(e.id)) },
    { key: "parts", title: text("Đồ thành phần", "Components"), entries: pool.filter((e) => parts.has(e.id)) },
  ].filter((section) => section.entries.length)

  return (
    <BuildPeek
      card={(code) => {
        const entry = catalog.item.get(code)
        return entry && <ItemCard entry={entry} />
      }}
    >
      {(peek) => (
        <div className="wiki-build-items">
          <div className="wiki-build-chosen" aria-live="polite">
            {chosen ? (
              <>
                <button type="button" {...peek(chosen.code)}>
                  {warehouseName(chosen, locale)}
                  <WikiIcon name="info" size={14} />
                </button>
                {chosen.content.price != null && (
                  <span className="wiki-build-chosen-price">
                    <GameCurrencyIcon currency="gold" size={16} />
                    {formatGameNumber(chosen.content.price)}
                  </span>
                )}
                <ItemFacts entry={chosen} />
              </>
            ) : (
              <span>{text("Chọn một món cho ô trống.", "Pick an item for the empty slot.")}</span>
            )}
          </div>
          <div className="wiki-build-shop-bar">
            <div className="wiki-build-shop-groups" role="group" aria-label={text("Nhóm cửa hàng", "Shop groups")}>
              {offered.map((group) => (
                <button
                  key={group.code}
                  type="button"
                  aria-pressed={!search.trim() && shown === group.code}
                  onClick={() => {
                    setCategory(group.code)
                    setSearch("")
                  }}
                >
                  {warehouseText(group.translations, locale)?.name ?? group.code}
                </button>
              ))}
            </div>
            <label className="wiki-build-shop-search">
              <WikiIcon name="search" size={16} />
              <span className="sr-only">{text("Tìm trang bị", "Search items")}</span>
              <input
                type="search"
                value={search}
                maxLength={80}
                placeholder={text("Tìm đồ…", "Search items…")}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
          </div>
          {sections.map((section) => (
            <section key={section.key} className="wiki-build-shop" aria-label={section.title}>
              <h3>{section.title}</h3>
              <ul>
                {section.entries.map((entry) => (
                  <Ware
                    key={entry.id}
                    entry={entry}
                    count={items.filter((code) => code === entry.code).length}
                    slot={slot}
                    peek={peek(entry.code)}
                    onPut={() => onPut(entry.code)}
                    onTry={onTry}
                  />
                ))}
              </ul>
            </section>
          ))}
          {!sections.length && (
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
      )}
    </BuildPeek>
  )
}
