import { ItemCategoryArtwork } from "@aov/ui/components/item-category-icons"
import { HeroGlyph } from "../../components/hero-glyph"
import { WikiImage } from "../../components/wiki-image"
import { WikiTip } from "../../components/wiki-tip"
import { useWikiText } from "../../context/wiki-context"
import type { ShopRole } from "../../lib/shop-roles"
import { useJump } from "./use-patch-place"
import "./patch-shop-map.css"

/** An item on the map; a new one leads to its own entry on the page. */
export interface ShopMapItem {
  id: string
  name: string
  image?: string
  /** The entry of an item the update adds; left out for an item that was in the shop already. */
  entryId?: string
  /** The one role that finds the item here; left out for an item every hero finds. */
  role?: ShopRole
}

/** One group of the shop as the update leaves it: columns of cells, each with the items sold there. */
export interface ShopMapGroup {
  category: string
  columns: ShopMapItem[][][]
  added: number
}

/** The largest picture a cell draws, for picking the file to load. */
const CELL = 40

const byRole = (a: ShopMapItem, b: ShopMapItem) => (a.role?.order ?? 0) - (b.role?.order ?? 0)

function Picture({ item }: { item: ShopMapItem }) {
  return item.image ? <WikiImage frameWidth={CELL} src={item.image} alt="" /> : <span aria-hidden="true">?</span>
}

/** Which role finds which item in a cell, one line each, and the groups where the other roles find theirs. */
function RoleLines({ items, elsewhere }: { items: ShopMapItem[]; elsewhere: string[] }) {
  const text = useWikiText()
  const others = elsewhere.join(text(" và ", " and "))
  return (
    <span className="wiki-shop-roles">
      <span>
        {text(
          "Mỗi tướng chỉ thấy món hợp với vai trò chính của mình.",
          "Each hero only finds the one for its main role.",
        )}
      </span>
      {items.map((item) => (
        <span key={item.id} className="wiki-shop-role">
          <span className="wiki-shop-role-art">
            <Picture item={item} />
          </span>
          <span>
            <b>{item.name}</b>
            {item.role && (
              <span className="wiki-shop-role-who">
                <HeroGlyph name={item.role.glyph} />
                {text(
                  `Hiện khi chơi tướng ${item.role.label.toLowerCase()}`,
                  `Shown to ${item.role.english.toLowerCase()} heroes`,
                )}
              </span>
            )}
          </span>
        </span>
      ))}
      {elsewhere.length > 0 && (
        <span>
          {text(`Món của các vai trò khác nằm ở nhóm ${others}.`, `The other roles find theirs under ${others}.`)}
        </span>
      )}
    </span>
  )
}

/**
 * A cell whose item depends on the hero's role: the versions sold in this group drawn small side by side, as a phone
 * draws the apps of a folder, or the only one at full size with the mark of its role. Pointing at it, tapping it or
 * pressing a key on it opens who finds which.
 */
function RoleCell({ items, elsewhere }: { items: ShopMapItem[]; elsewhere: string[] }) {
  const text = useWikiText()
  const sorted = [...items].sort(byRole)
  const said = (item: ShopMapItem) =>
    item.role ? `${item.name} (${text(item.role.label, item.role.english).toLowerCase()})` : item.name
  const names = sorted.map(said).join(", ")
  const only = sorted.length === 1 ? sorted[0] : undefined
  return (
    <li className="wiki-shop-map-cell" data-new>
      <WikiTip
        press
        title={text("Món đổi theo vai trò của tướng", "This item changes with the hero's role")}
        line={<RoleLines items={sorted} elsewhere={elsewhere} />}
      >
        <button
          type="button"
          className="wiki-shop-folder"
          data-only={only ? "" : undefined}
          aria-label={text(`Món mới: ${names}`, `New: ${names}`)}
        >
          {sorted.slice(0, 4).map((item) => (
            <Picture key={item.id} item={item} />
          ))}
          {only?.role && (
            <span className="wiki-shop-folder-role">
              <HeroGlyph name={only.role.glyph} />
            </span>
          )}
        </button>
      </WikiTip>
    </li>
  )
}

function Cell({ items, elsewhere }: { items: ShopMapItem[]; elsewhere: string[] }) {
  const text = useWikiText()
  const jump = useJump()
  const first = items[0]
  const target = first?.entryId
  if (!first) return null
  if (target && items.some((item) => item.role)) return <RoleCell items={items} elsewhere={elsewhere} />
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
      <WikiTip title={names}>
        <a
          href={`#${target}`}
          aria-label={text(`Món mới: ${names}`, `New: ${names}`)}
          onClick={(event) => jump(event, target)}
        >
          <Picture item={first} />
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
  const byRoleHere = groups.filter((group) => group.columns.flat(2).some((item) => item.role))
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
                    <Cell
                      key={items[0]?.id}
                      items={items}
                      elsewhere={byRoleHere
                        .filter((other) => other !== group)
                        .map((other) => groupName(other.category))}
                    />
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
