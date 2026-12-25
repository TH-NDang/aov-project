import { useState } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { MODE_ITEM_TIER_NAMES, MODE_ITEM_TIERS, namedGroups, type ModeItemTier } from "@aov/ui/lib/game-mode"
import { foldSearchText } from "@aov/ui/lib/search-text"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiText } from "../../context/wiki-context"
import type { ModeImage } from "./auto-chess-model"
import { GuideSearch, GuideText } from "./guide-ui"
import type { ModeItem } from "./mode-api"
import { ModeFold } from "./mode-fold"
import { ModeHeading } from "./mode-ui"
import "./mode-items.css"

/** From this many entries on a list gets a search, and its tiers narrow it. */
const LONG_LIST = 12

/** What only this mode has: one section per list the game keeps, such as its enchantments. */
export function ModeItems({ items, images }: { items: ModeItem[]; images: Record<string, ModeImage> }) {
  return namedGroups(items, (item) => item.section).map(({ name, entries }, at) => (
    <ItemSection key={name} id={`mode-items-${at}`} name={name} items={entries} images={images} />
  ))
}

function ItemSection({
  id,
  name,
  items,
  images,
}: {
  id: string
  name: string
  items: ModeItem[]
  images: Record<string, ModeImage>
}) {
  const text = useWikiText()
  const compact = usePageLayout() === "compact"
  const [tier, setTier] = useState<ModeItemTier | null>(null)
  const [search, setSearch] = useState("")
  const title = name || text("Vật phẩm riêng", "Special items")
  const needle = foldSearchText(search.trim())
  const shown = items.filter(
    (item) =>
      (!tier || item.tier === tier) &&
      (!needle || foldSearchText(`${item.name} ${item.group ?? ""} ${item.description ?? ""}`).includes(needle)),
  )
  const narrowed = !!tier || !!needle
  const tiers = MODE_ITEM_TIERS.filter((value) => items.some((item) => item.tier === value))
  return (
    <section className="wiki-mode-section" aria-labelledby={id}>
      <ModeHeading id={id} title={title} count={items.length} />
      {items.length >= LONG_LIST && (
        <div className="wiki-guide-toolbar" data-stack={compact || undefined}>
          <GuideSearch
            value={search}
            onChange={setSearch}
            label={text(`Tìm trong ${title}`, `Search ${title}`)}
            placeholder={text("Tìm tên, hiệu ứng…", "Search names, effects…")}
          />
          {tiers.length > 1 && (
            <div className="wiki-mode-chip-row" role="group" aria-label={text("Cấp", "Tier")}>
              {tiers.map((value) => (
                <button
                  key={value}
                  type="button"
                  className="wiki-mode-chip"
                  aria-pressed={tier === value}
                  onClick={() => setTier(tier === value ? null : value)}
                >
                  <span className="wiki-mode-tier-dot" data-tier={value} aria-hidden="true" />
                  {text(...MODE_ITEM_TIER_NAMES[value])}
                  <small>{items.filter((item) => item.tier === value).length}</small>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {namedGroups(shown, (item) => item.group).map(({ name: group, entries }, at) =>
        group ? (
          <ModeFold
            key={group}
            name={group}
            count={entries.length}
            foldable={compact}
            open={narrowed}
            startOpen={at === 0}
          >
            <Entries items={entries} images={images} />
          </ModeFold>
        ) : (
          <Entries key="" items={entries} images={images} />
        ),
      )}
      {!shown.length && (
        <p className="wiki-mode-empty">
          {text(
            "Không có mục nào khớp. Thử từ khác hoặc bỏ chọn cấp.",
            "Nothing matches. Try other words or clear the tier.",
          )}
        </p>
      )}
    </section>
  )
}

/** The game's cards as rows: the icon in a ring of its tier's color, the name with the tier, then what it does. */
function Entries({ items, images }: { items: ModeItem[]; images: Record<string, ModeImage> }) {
  const text = useWikiText()
  const iconOf = (item: ModeItem) => (item.iconAssetId ? images[item.iconAssetId] : undefined)
  // Where one entry has an icon every entry keeps its ring, so the names stay in line.
  const drawn = items.some(iconOf)
  return (
    <ul className="wiki-guide-entries" data-columns="3">
      {items.map((item) => {
        const icon = iconOf(item)
        return (
          <li key={item.name} className="wiki-guide-entry">
            {drawn && (
              <span className="wiki-mode-item-icon" data-tier={item.tier ?? undefined} aria-hidden="true">
                {icon ? (
                  <img src={icon.url} alt="" loading="lazy" decoding="async" />
                ) : (
                  <WikiIcon name="mode" size={22} />
                )}
              </span>
            )}
            <div className={drawn ? undefined : "wiki-mode-item-wide"}>
              <h4 className="wiki-mode-item-name">
                {item.name}
                {item.tier && <small>{text(...MODE_ITEM_TIER_NAMES[item.tier])}</small>}
              </h4>
              {item.description && (
                <p>
                  <GuideText text={item.description} />
                </p>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
