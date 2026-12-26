import type { CSSProperties } from "react"
import { formatGameNumber } from "@aov/ui/lib/game-number"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { warehouseName } from "../../../lib/warehouse-types"
import type { WarehouseItem } from "../use-item-catalog"
import { WarehouseArtwork } from "../warehouse-artwork"
import { recipeTree, type RecipeNode } from "./item-recipe-model"
import "./item-recipe-tree.css"

/** One part of the recipe with the parts it is made of itself under it. */
function Branch({ node, onView }: { node: RecipeNode<WarehouseItem>; onView: (item: WarehouseItem) => void }) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const { item, parts, leaves } = node
  return (
    <li style={{ "--leaves": leaves } as CSSProperties}>
      {item ? (
        <button type="button" className="wiki-recipe-part" onClick={() => onView(item)}>
          <WarehouseArtwork entry={item} kind="items" />
          <span>{warehouseName(item, locale)}</span>
          {item.content.price != null && <small>{formatGameNumber(item.content.price)}</small>}
        </button>
      ) : (
        <span className="wiki-recipe-part">{text("Chưa có dữ liệu", "Not on record")}</span>
      )}
      {parts.length > 0 && (
        <ul>
          {parts.map((part, index) => (
            <Branch key={index} node={part} onView={onView} />
          ))}
        </ul>
      )}
    </li>
  )
}

/** What an item is built from, drawn down from the item to its cheapest parts, each a press away. */
export function ItemRecipeTree({
  item,
  byId,
  onView,
}: {
  item: WarehouseItem
  byId: ReadonlyMap<string, WarehouseItem>
  onView: (item: WarehouseItem) => void
}) {
  const text = useWikiText()
  const { parts, fee } = recipeTree(item, byId)
  if (!parts.length)
    return item.content.recipeStatus === "UNKNOWN" ? (
      <section className="wiki-item-made">
        <h3>{text("Ghép từ", "Builds from")}</h3>
        <p className="wiki-warehouse-detail-note">
          {text("Chưa xác nhận công thức ghép.", "The recipe is unconfirmed.")}
        </p>
      </section>
    ) : null
  return (
    <section className="wiki-item-made">
      <h3>
        {text("Ghép từ", "Builds from")}
        {fee !== null && (
          <small>
            {text("Phí ghép", "Build fee")} <b>{formatGameNumber(fee)}</b>
          </small>
        )}
      </h3>
      <div className="wiki-recipe-tree">
        <WarehouseArtwork entry={item} kind="items" lit />
        <ul>
          {parts.map((part, index) => (
            <Branch key={index} node={part} onView={onView} />
          ))}
        </ul>
      </div>
    </section>
  )
}
