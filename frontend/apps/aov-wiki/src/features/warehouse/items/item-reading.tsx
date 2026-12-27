import { useState, type ReactNode } from "react"
import { gameplayIcons } from "@aov/ui/components/gameplay-icons"
import { formatGameNumber } from "@aov/ui/lib/game-number"
import {
  formatItemStatValue,
  itemCardStats,
  itemEffectFacts,
  itemReaderContent,
  itemStatDefinition,
  type ItemTextPassive,
} from "@aov/ui/lib/item-description"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { warehouseName, warehouseText } from "../../../lib/warehouse-types"
import type { WarehouseItem } from "../use-item-catalog"
import { WarehouseArtwork } from "../warehouse-artwork"
import { withoutCooldown } from "./item-reading-model"
import { ItemRecipeTree } from "./item-recipe-tree"
import "./item-reading.css"

/** How many of the items one goes into show before the rest are asked for: two rows. */
const UPGRADES_SHOWN = 8

/** One effect: its name, whether it works by itself or on a press, how often, then what it does. */
function Effect({ passive, renderText }: { passive: ItemTextPassive; renderText: (value: string) => ReactNode }) {
  const text = useWikiText()
  // Gameplay entered for the effect wins over the figures read from its text.
  const read = itemEffectFacts(passive.text)
  const entered = passive.gameplay?.cooldownSeconds
  const cooldown = entered != null ? formatGameNumber(entered) : read.cooldownSeconds
  const Cooldown = gameplayIcons.cooldown
  return (
    <li className="wiki-item-effect">
      <h4>
        {passive.name}
        <span data-active={passive.active || undefined}>
          {passive.active ? text("Kích hoạt", "Active") : text("Nội tại", "Passive")}
        </span>
        {passive.unique && (
          <WikiTip
            press
            title={text("Duy nhất", "Unique")}
            line={text("Hai món cùng nội tại này không cộng dồn.", "Two items with this passive do not stack.")}
          >
            <button type="button">{text("Duy nhất", "Unique")}</button>
          </WikiTip>
        )}
        {cooldown && (
          <small aria-label={text(`Hồi chiêu ${cooldown} giây`, `Cooldown ${cooldown} s`)}>
            <Cooldown size={14} />
            {text(`${cooldown} giây`, `${cooldown} s`)}
          </small>
        )}
      </h4>
      <div className="wiki-warehouse-detail-prose">
        {renderText(cooldown ? withoutCooldown(passive.text) : passive.text)}
      </div>
    </li>
  )
}

/** The items it goes into, two rows of them until the reader asks for all. */
function Upgrades({ items, onView }: { items: readonly WarehouseItem[]; onView: (item: WarehouseItem) => void }) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const [all, setAll] = useState(false)
  if (!items.length) return null
  // One more than fits is shown rather than hidden behind a button for it alone.
  const cut = !all && items.length > UPGRADES_SHOWN + 1
  return (
    <section className="wiki-item-made">
      <h3>
        {text("Nâng cấp thành", "Builds into")} <small>{items.length}</small>
      </h3>
      <ul className="wiki-item-upgrades">
        {(cut ? items.slice(0, UPGRADES_SHOWN) : items).map((item) => (
          <li key={item.id}>
            <button type="button" onClick={() => onView(item)}>
              <WarehouseArtwork entry={item} kind="items" />
              <span>{warehouseName(item, locale)}</span>
            </button>
          </li>
        ))}
      </ul>
      {cut && (
        <button type="button" className="wiki-item-more" onClick={() => setAll(true)}>
          {text(`Xem thêm ${items.length - UPGRADES_SHOWN} món`, `Show ${items.length - UPGRADES_SHOWN} more`)}
        </button>
      )}
    </section>
  )
}

/**
 * What a reader opens an item for, in the order they ask it: how much it gives, what it does, what it is built from and
 * what it goes into. `ItemWording` closes the detail with the game's own text.
 */
export function ItemReading({
  item,
  items,
  renderText,
  onView,
}: {
  item: WarehouseItem
  items: readonly WarehouseItem[]
  renderText: (value: string, locale: string) => ReactNode
  onView: (item: WarehouseItem) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const words = warehouseText(item.content.translations, locale)
  const language = words?.locale ?? locale
  const reading = itemReaderContent(item.content, words, locale)
  const stats = itemCardStats(reading)
  const byId = new Map(items.map((entry) => [entry.id, entry]))
  const upgrades = items
    .filter(
      ({ content }) =>
        content.recipeStatus === "VERIFIED" && content.components.some((part) => part.itemId === item.id),
    )
    .sort((a, b) => (b.content.price ?? 0) - (a.content.price ?? 0))
  return (
    <>
      {stats.length > 0 && (
        <dl className="wiki-item-stats" aria-label={text("Chỉ số", "Stats")}>
          {stats.map((stat, index) => {
            const definition = itemStatDefinition(stat.key)
            const Icon = definition && gameplayIcons[definition.icon]
            return (
              <div key={index}>
                <dt>{stat.label}</dt>
                <dd>
                  {Icon && <Icon size={16} />}
                  {formatItemStatValue(stat)}
                </dd>
              </div>
            )
          })}
        </dl>
      )}
      {(reading.passives.length > 0 || reading.notes.length > 0) && (
        <section className="wiki-item-effects" aria-label={text("Nội tại và kích hoạt", "Passives and actives")}>
          <ul>
            {reading.passives.map((passive, index) => (
              <Effect key={index} passive={passive} renderText={(value) => renderText(value, language)} />
            ))}
          </ul>
          {reading.notes.map((note) => (
            <p key={note} className="wiki-warehouse-detail-note">
              {note}
            </p>
          ))}
        </section>
      )}
      <ItemRecipeTree item={item} byId={byId} onView={onView} />
      <Upgrades items={upgrades} onView={onView} />
    </>
  )
}

/** The game's own wording, line for line, folded away: the stats and effects above already say it. */
export function ItemWording({
  item,
  renderText,
}: {
  item: WarehouseItem
  renderText: (value: string, locale: string) => ReactNode
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const words = warehouseText(item.content.translations, locale)
  const description = words?.description?.trim()
  if (!description) return null
  return (
    <details className="wiki-item-wording">
      <summary>{text("Nguyên văn trong game", "In-game wording")}</summary>
      <div>{renderText(description, words?.locale ?? locale)}</div>
    </details>
  )
}
