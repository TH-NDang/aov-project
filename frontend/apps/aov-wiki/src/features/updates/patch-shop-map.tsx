import { ItemCategoryArtwork } from "@aov/ui/components/item-category-icons"
import { WikiImage } from "../../components/wiki-image"
import { WikiTip } from "../../components/wiki-tip"
import { useWikiText } from "../../context/wiki-context"
import { useJump } from "./use-patch-place"
import "./patch-shop-map.css"

/** An item on the map; a new one leads to its own entry on the page. */
export interface ShopMapItem {
  id: string
  name: string
  image?: string
  /** The entry of an item the update adds; left out for an item that was in the shop already. */
  entryId?: string
}

/** One group of the shop as the update leaves it: columns of cells, each with the items sold there. */
export interface ShopMapGroup {
  category: string
  columns: ShopMapItem[][][]
  added: number
}

/** The largest picture a cell draws, for picking the file to load. */
const CELL = 40

function Picture({ item }: { item: ShopMapItem }) {
  return item.image ? <WikiImage frameWidth={CELL} src={item.image} alt="" /> : <span aria-hidden="true">?</span>
}

function Cell({ items }: { items: ShopMapItem[] }) {
  const text = useWikiText()
  const jump = useJump()
  const first = items[0]
  const target = first?.entryId
  if (!first) return null
  if (!target)
    return (
      <li className="wiki-shop-map-cell">
        <Picture item={first} />
        <span className="sr-only">{first.name}</span>
      </li>
    )
  const names = items.map((item) => item.name).join(", ")
  return (
    <li className="wiki-shop-map-cell" data-new>
      <WikiTip
        title={names}
        line={
          items.length > 1 ? text("Mỗi vai trò thấy một món ở ô này.", "Each role sees one of these here.") : undefined
        }
      >
        <a
          href={`#${target}`}
          aria-label={text(`Món mới: ${names}`, `New: ${names}`)}
          onClick={(event) => jump(event, target)}
        >
          <Picture item={first} />
          {items.length > 1 && (
            <span className="wiki-shop-map-count" aria-hidden="true">
              {items.length}
            </span>
          )}
        </a>
      </WikiTip>
    </li>
  )
}

/**
 * Where the new items of an update stand in the in-game shop: each group that gains one, column by column as the game
 * lays it out, with the new items bright and ringed among the ones that were there already.
 */
export function PatchShopMap({
  groups,
  groupName,
}: {
  groups: readonly ShopMapGroup[]
  groupName: (code: string) => string
}) {
  const text = useWikiText()
  if (!groups.length) return null
  return (
    <div className="wiki-armory-shelf">
      <h3>{text("Vị trí trong cửa hàng", "Places in the shop")}</h3>
      <div className="wiki-shop-map">
        {groups.map((group) => (
          <section key={group.category} className="wiki-shop-map-group" aria-label={groupName(group.category)}>
            <h4>
              <ItemCategoryArtwork code={group.category} size={16} />
              {groupName(group.category)}
              <small>{text(`${group.added} mới`, `${group.added} new`)}</small>
            </h4>
            <div className="wiki-shop-map-columns">
              {group.columns.map((cells, column) => (
                <ol key={column} aria-label={text(`Cột ${column + 1}`, `Column ${column + 1}`)}>
                  {cells.map((items) => (
                    <Cell key={items[0]?.id} items={items} />
                  ))}
                </ol>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
