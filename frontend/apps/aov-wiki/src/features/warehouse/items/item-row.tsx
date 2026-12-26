import { gameplayIcons } from "@aov/ui/components/gameplay-icons"
import { formatGameNumber } from "@aov/ui/lib/game-number"
import { cardChangeKinds } from "@aov/ui/components/warehouse/warehouse-view"
import { ChangeKindMark } from "../../../components/change-tag"
import { HeroGlyph } from "../../../components/hero-glyph"
import { useWikiContext } from "../../../context/wiki-context"
import { itemRole } from "../../../lib/shop-roles"
import { warehouseName, type WarehouseEntry } from "../../../lib/warehouse-types"
import type { WarehouseItem } from "../use-item-catalog"
import { WarehouseArtwork } from "../warehouse-artwork"
import { WarehouseEntryLink } from "../warehouse-entry-link"
import type { GivenStat } from "./item-shelves-model"
import "./item-row.css"

/**
 * One item on its shelf: its picture, its name with the price at the end of the line, and what it gives under them. The
 * stats keep their order whatever is filtered on; the filtered ones only come forward, so nothing moves as the reader
 * turns filters on and off. What the version being read did to it is marked on the picture's upper corner, and the role
 * a version for one role is sold to on the lower one.
 */
export function ItemRow({
  item,
  chosen,
  given,
  picked,
  gone,
  onSelect,
}: {
  item: WarehouseItem
  chosen: boolean
  given: readonly GivenStat[]
  /** The stats filtered on, by their keys. */
  picked: readonly string[]
  /** For an item the game no longer has: when it went, told instead of a price nobody pays any more. */
  gone?: string | null
  onSelect: (entry: WarehouseEntry, element?: HTMLElement) => void
}) {
  const { locale } = useWikiContext()
  const [change] = cardChangeKinds(item.changeKinds)
  const role = itemRole(item)
  const removed = gone !== undefined
  // What an effect gives only at times is left to the detail, unless the reader is filtering on it. A removed item says
  // when it went, and what it gave once the reader compares stats.
  const told =
    removed && !picked.length
      ? []
      : given.filter(({ filter, amount, always }) => (always && amount) || picked.includes(filter.key))
  return (
    <WarehouseEntryLink kind="items" entry={item} selected={chosen} onOpen={onSelect} className="wiki-item-row">
      <span className="wiki-item-row-picture">
        <WarehouseArtwork entry={item} kind="items" lit={chosen} />
        {change && (
          <span className="wiki-item-row-change">
            <ChangeKindMark kind={change} size={16} />
          </span>
        )}
        {role && (
          <span className="wiki-item-row-role">
            <HeroGlyph name={role.glyph} />
          </span>
        )}
      </span>
      <span className="wiki-item-row-name">{warehouseName(item, locale)}</span>
      {!removed && item.content.price != null && (
        <span className="wiki-item-row-price">{formatGameNumber(item.content.price)}</span>
      )}
      <span className="wiki-item-row-stats" data-picking={picked.length ? "" : undefined}>
        {told.length
          ? told.map(({ filter, amount, always }) => {
              const Icon = gameplayIcons[filter.icon]
              return (
                <span
                  key={filter.key}
                  data-picked={picked.includes(filter.key) || undefined}
                  data-at-times={!always || undefined}
                >
                  <Icon size={13} />
                  {amount}
                </span>
              )
            })
          : gone}
      </span>
    </WarehouseEntryLink>
  )
}
