import { useMemo, useState } from "react"
import { itemFits } from "@aov/ui/lib/build-items"
import { formatGameNumber } from "@aov/ui/lib/game-number"
import { itemMatchesCategory } from "@aov/ui/lib/item-layout"
import { GameCurrencyIcon } from "@aov/ui/components/game-currency-icon"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import {
  matchesWarehouseSearch,
  warehouseName,
  warehouseStatLabel,
  warehouseStatValue,
  warehouseText,
} from "../../../lib/warehouse-types"
import type { WarehouseItem } from "../use-item-catalog"
import { EmptyArtwork, WarehouseArtwork } from "../warehouse-artwork"
import { nextSlot, placeItem } from "./build-model"
import type { BuildCatalog } from "./use-build-catalog"
import "./build-items.css"

const byPrice = (a: WarehouseItem, b: WarehouseItem) =>
  (b.content.tier ?? 0) - (a.content.tier ?? 0) || (b.content.price ?? 0) - (a.content.price ?? 0)

/**
 * The six item slots and the shop beside them, as the game's own item screen: pick a slot, then an item of a shop
 * group puts it there and moves on to the next empty slot. Finished items come first; the parts they are made of
 * follow, since a build may hold one, such as a jungle item. The shop offers only what fits beside the other slots
 * (`itemFits`): with boots in another slot no boots are shown, and a group with nothing left to offer hides its tab.
 */
export function BuildItems({
  items,
  catalog,
  onChange,
}: {
  items: readonly (string | null)[]
  catalog: BuildCatalog
  onChange: (items: (string | null)[]) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const [slot, setSlot] = useState(() => Math.max(0, items.indexOf(null)))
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
  // A search that only found what the build holds elsewhere says where that is, rather than that nothing matched.
  const heldAt =
    found.length && !pool.length ? held.findIndex((other) => other?.group === found[0]!.content.categoryCode) : -1
  const sections = [
    { key: "finished", title: text("Đồ hoàn chỉnh", "Finished items"), entries: pool.filter((e) => !parts.has(e.id)) },
    { key: "parts", title: text("Đồ thành phần", "Components"), entries: pool.filter((e) => parts.has(e.id)) },
  ].filter((section) => section.entries.length)

  function put(entry: WarehouseItem) {
    const placed = placeItem(items, entry.code, slot)
    onChange(placed.items)
    setSlot(nextSlot(placed.items, slot))
  }

  function remove(at: number) {
    const next = [...items]
    next[at] = null
    onChange(next)
    setSlot(at)
  }

  return (
    <div className="wiki-build-items">
      <ol className="wiki-build-slots" data-under-header aria-label={text("Sáu ô đồ", "Six item slots")}>
        {items.map((code, at) => {
          const entry = code ? catalog.item.get(code) : undefined
          const name = entry ? warehouseName(entry, locale) : text("trống", "empty")
          return (
            <li key={at}>
              <button
                type="button"
                className="wiki-build-slot"
                aria-pressed={slot === at}
                data-empty={entry ? undefined : ""}
                aria-label={text(`Ô ${at + 1}: ${name}`, `Slot ${at + 1}: ${name}`)}
                onClick={() => setSlot(at)}
                onKeyDown={(event) => {
                  if ((event.key === "Delete" || event.key === "Backspace") && entry) remove(at)
                }}
              >
                <span className="wiki-build-slot-number" aria-hidden="true">
                  {at + 1}
                </span>
                {entry ? (
                  <WarehouseArtwork entry={entry} kind="items" lit={slot === at} />
                ) : (
                  <EmptyArtwork kind="items" lit={slot === at} mark={<WikiIcon name="plus" size={18} />} />
                )}
              </button>
            </li>
          )
        })}
      </ol>
      <div className="wiki-build-slot-line" aria-live="polite">
        {chosen ? (
          <>
            <strong>{warehouseName(chosen, locale)}</strong>
            {chosen.content.price != null && (
              <span className="wiki-build-slot-price">
                <GameCurrencyIcon currency="gold" size={16} />
                {text(
                  `${formatGameNumber(chosen.content.price)} vàng`,
                  `${formatGameNumber(chosen.content.price)} gold`,
                )}
              </span>
            )}
            {(chosen.content.stats ?? []).map((stat) => (
              <span key={`${stat.key}|${stat.unit ?? ""}`}>
                {warehouseStatValue(stat, locale)}{" "}
                {warehouseStatLabel(stat.key, warehouseText(chosen.content.translations, locale), locale)}
              </span>
            ))}
            <button type="button" onClick={() => remove(slot)}>
              <WikiIcon name="close" size={14} />
              {text("Bỏ món", "Remove")}
            </button>
          </>
        ) : (
          <span>
            {text(`Ô ${slot + 1} trống: chọn một món bên dưới.`, `Slot ${slot + 1} is empty: pick an item below.`)}
          </span>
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
            {section.entries.map((entry) => {
              const name = warehouseName(entry, locale)
              const count = items.filter((code) => code === entry.code).length
              const held = count ? text(`, đã có ${count}`, `, ${count} in the build`) : ""
              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    className="wiki-build-ware"
                    data-in={count ? "" : undefined}
                    aria-label={text(
                      `${name}${held}. Đặt vào ô ${slot + 1}`,
                      `${name}${held}. Put in slot ${slot + 1}`,
                    )}
                    onClick={() => put(entry)}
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
            })}
          </ul>
        </section>
      ))}
      {!sections.length && (
        <p className="wiki-build-shop-none" role="status">
          {heldAt >= 0
            ? text(
                `Ô ${heldAt + 1} đã giữ món cùng nhóm, mỗi bộ chỉ một. Chọn ô đó để đổi.`,
                `Slot ${heldAt + 1} holds an item of this group, one per build. Pick that slot to change it.`,
              )
            : text("Không có món nào khớp.", "No item matches.")}
        </p>
      )}
    </div>
  )
}
