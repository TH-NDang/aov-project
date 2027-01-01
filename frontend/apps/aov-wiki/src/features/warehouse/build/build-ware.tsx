import type { FocusEvent, PointerEvent } from "react"
import { gameplayIcons } from "@aov/ui/components/gameplay-icons"
import { formatGameNumber } from "@aov/ui/lib/game-number"
import { formatItemStatValue } from "@aov/ui/lib/item-description"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { warehouseName } from "../../../lib/warehouse-types"
import type { WarehouseItem } from "../use-item-catalog"
import { WarehouseArtwork } from "../warehouse-artwork"
import type { PeekProps } from "../../../components/piece-peek"
import type { WareStat } from "./build-shop"
import "./build-ware.css"

/**
 * One item of the shop: its picture and name, a mark for each stat it gives, and its price. With a stat filtered on, the
 * marks give way to how much of that stat it gives. Pointed at with a mouse or reached by keyboard, it reads itself and
 * the page weighs it.
 */
export function BuildWare({
  entry,
  stats,
  filtered,
  count,
  share,
  slot,
  peek,
  onPut,
  onTry,
}: {
  entry: WarehouseItem
  stats: readonly WareStat[]
  /** The stat filter chosen, by its key. */
  filtered: string | null
  /** How many of it the build holds. */
  count: number
  /** The share of top players who hold it on the hero, in percent. */
  share?: number
  slot: number
  peek: PeekProps
  onPut: () => void
  onTry: (code: string | null) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const name = warehouseName(entry, locale)
  const held = count ? text(`, đã có ${count}`, `, ${count} in the build`) : ""
  const usual = share === undefined ? "" : `, ${share}%`
  const chosen = stats.find(({ filter }) => filter.key === filtered)
  const told = chosen ? [chosen] : stats.filter(({ stat }) => stat)
  return (
    <li>
      <button
        type="button"
        className="wiki-build-ware"
        data-in={count ? "" : undefined}
        aria-label={text(
          `${name}${usual}${held}. Đặt vào ô ${slot + 1}`,
          `${name}${usual}${held}. Put in slot ${slot + 1}`,
        )}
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
        {count > 1 && <span className="wiki-build-ware-count">×{count}</span>}
        <span className="wiki-build-ware-name">{name}</span>
        <span className="wiki-build-ware-stats" data-one={chosen ? "" : undefined}>
          {told.map(({ filter, stat }) => {
            const Icon = gameplayIcons[filter.icon]
            return (
              <span key={filter.key}>
                <Icon size={13} />
                {chosen && stat && formatItemStatValue(stat)}
              </span>
            )
          })}
        </span>
        <span className="wiki-build-ware-foot">
          {entry.content.price != null && (
            <span className="wiki-build-ware-price">{formatGameNumber(entry.content.price)}</span>
          )}
          {share !== undefined && <span>{share}%</span>}
        </span>
      </button>
    </li>
  )
}
