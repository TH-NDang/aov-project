import type { ElementType, ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { ItemPrice } from "@aov/ui/components/warehouse/item-price"
import { GearFrame } from "@aov/ui/components/gear-frame"
import { WikiImage } from "../../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import type { HeroMedia } from "../../../lib/hero-api"
import { itemOldIconsQuery } from "../../../lib/warehouse-api"
import { warehouseName, warehouseText } from "../../../lib/warehouse-types"
import type { WarehouseItem } from "../use-item-catalog"
import { WarehouseArtwork } from "../warehouse-artwork"
import "./item-head.css"

/** The pictures an item had before the game drew it anew (ADR-085), the oldest first. */
export function useOldPictures(id: string, enabled: boolean): HeroMedia[] {
  const { data } = useQuery({ ...itemOldIconsQuery(), enabled })
  return data?.items.find(({ itemId }) => itemId === id)?.images.filter(({ currentVersion }) => currentVersion) ?? []
}

/**
 * The head of an item's detail: its picture, name, price and what it is for. An item the game drew anew keeps its old
 * picture in the corner; a press puts it in the big frame, for readers who still know the item by it.
 */
export function ItemHead({
  item,
  Title,
  old,
  shown,
  onShow,
  children,
}: {
  item: WarehouseItem
  Title: ElementType
  old: readonly HeroMedia[]
  /** The old picture in the big frame, by its asset; null for today's. */
  shown: string | null
  onShow: (assetId: string | null) => void
  /** Marks after the price. */
  children?: ReactNode
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const name = warehouseName(item, locale)
  const summary = warehouseText(item.content.translations, locale)?.summary
  const picture = old.find(({ assetId }) => assetId === shown)
  const oldName = text(`Hình cũ của ${name}`, `Old picture of ${name}`)
  return (
    <div className="wiki-item-head">
      {picture ? (
        <GearFrame kind="item" className="wiki-warehouse-art">
          <WikiImage src={picture.currentVersion!.url} alt={oldName} width="96" height="96" />
        </GearFrame>
      ) : (
        <WarehouseArtwork entry={item} kind="items" />
      )}
      <div className="wiki-item-head-words">
        <Title>{name}</Title>
        <div className="wiki-item-head-price">
          <ItemPrice amount={item.content.price} />
          {children}
        </div>
        {summary && <p>{summary}</p>}
      </div>
      {old.map(({ assetId, currentVersion }) => {
        const swapped = assetId === shown
        return (
          <button
            key={assetId}
            type="button"
            className="wiki-item-head-old"
            aria-pressed={swapped}
            aria-label={oldName}
            onClick={() => onShow(swapped ? null : assetId)}
          >
            {swapped ? (
              <WarehouseArtwork entry={item} kind="items" />
            ) : (
              <GearFrame kind="item" className="wiki-warehouse-art">
                <WikiImage src={currentVersion!.url} alt="" width="80" height="80" />
              </GearFrame>
            )}
            <span>{swapped ? text("Hình mới", "New") : text("Hình cũ", "Old")}</span>
          </button>
        )
      })}
    </div>
  )
}
