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
import "./item-tile.css"

/**
 * One item on its shelf: its picture with the price under it, as in the game's shop, and its name. With stats filtered
 * on, the price gives way to how much of each the item gives, which is what the reader then compares. What the version
 * being read did to it is marked on the picture's upper corner, and the role a version for one role is sold to on the
 * lower one.
 */
export function ItemTile({
  item,
  chosen,
  told,
  onSelect,
}: {
  item: WarehouseItem
  chosen: boolean
  /** The stats filtered on, as this item gives them; empty while none is. */
  told: readonly GivenStat[]
  onSelect: (entry: WarehouseEntry, element?: HTMLElement) => void
}) {
  const { locale } = useWikiContext()
  const [change] = cardChangeKinds(item.changeKinds)
  const role = itemRole(item)
  return (
    <WarehouseEntryLink kind="items" entry={item} selected={chosen} onOpen={onSelect} className="wiki-item-tile">
      <WarehouseArtwork entry={item} kind="items" lit={chosen} />
      {change && (
        <span className="wiki-item-tile-change">
          <ChangeKindMark kind={change} size={18} />
        </span>
      )}
      {role && (
        <span className="wiki-item-tile-role">
          <HeroGlyph name={role.glyph} />
        </span>
      )}
      {told.length ? (
        <span className="wiki-item-tile-stats">
          {told.map(({ filter, amount, always }) => {
            const Icon = gameplayIcons[filter.icon]
            return (
              <span key={filter.key} data-at-times={!always || undefined}>
                {(told.length > 1 || !amount) && <Icon size={13} />}
                {amount}
              </span>
            )
          })}
        </span>
      ) : (
        item.content.price != null && (
          <span className="wiki-item-tile-price">{formatGameNumber(item.content.price)}</span>
        )
      )}
      <span className="wiki-item-tile-name">{warehouseName(item, locale)}</span>
    </WarehouseEntryLink>
  )
}
