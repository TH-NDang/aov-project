import { useMemo } from "react"
import { Link } from "react-router"
import { GearFrame } from "@aov/ui/components/gear-frame"
import { itemReaderContent } from "@aov/ui/lib/item-description"
import { WikiIcon } from "../../components/wiki-icon"
import { WikiImage } from "../../components/wiki-image"
import { useWikiContext } from "../../context/wiki-context"
import { sharedPassives } from "../../lib/stat-limits/shared-passives"
import { warehouseImage, warehouseName, warehouseText } from "../../lib/warehouse-types"
import { warehousePath } from "../../lib/wiki-catalog"
import { useLimitCatalog, type PublishedItem } from "./limit-words"
import "./shared-passive-list.css"

/** The name a passive has in an item's text, in the reader's language; its key is the Vietnamese one without accents. */
function passiveName({ content }: PublishedItem, key: string, locale: string) {
  const { passives } = itemReaderContent(content, warehouseText(content.translations, locale), locale)
  return passives.find(({ gameplay }) => gameplay?.key === key)?.name ?? null
}

function ItemPicture({ item }: { item: PublishedItem }) {
  const image = warehouseImage(item)
  return (
    <GearFrame kind="item" size={36} empty={!image}>
      {image ? <WikiImage src={image} alt="" width="80" height="80" /> : <WikiIcon name="items" size={18} />}
    </GearFrame>
  )
}

/** The unique passives several items of today's shop share, each with its items: of those, only one works. */
export function SharedPassiveList() {
  const { locale, href } = useWikiContext()
  const { items } = useLimitCatalog()
  const groups = useMemo(
    () =>
      sharedPassives(items).map(({ key, items: sharers }) => ({
        key,
        sharers,
        name: passiveName(sharers[0]!, key, locale),
      })),
    [items, locale],
  )
  return (
    <ul className="wiki-limit-passives">
      {groups.map(({ key, name, sharers }) => (
        <li key={key}>
          {name && <h4>{name}</h4>}
          <ul>
            {sharers.map((item) => (
              <li key={item.code}>
                <Link to={href(warehousePath("items", item.code))}>
                  <ItemPicture item={item} />
                  {warehouseName(item, locale)}
                </Link>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  )
}
