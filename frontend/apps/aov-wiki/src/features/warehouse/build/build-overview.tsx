import { useState, type ReactNode } from "react"
import { ArcanaPageCard } from "@aov/ui/components/arcana-page-card"
import { GameCurrencyIcon } from "@aov/ui/components/game-currency-icon"
import { arcanaPageLevel, arcanaPageTotals } from "@aov/ui/lib/arcana-totals"
import { PRIMARY_SLOTS } from "@aov/ui/lib/enchantment-set"
import { formatGameNumber } from "@aov/ui/lib/game-number"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import type { BuildQuery } from "../../../lib/build-address"
import { warehouseImage, warehouseName, warehouseText } from "../../../lib/warehouse-types"
import type { WarehouseEnchantment, WarehouseItem } from "../use-item-catalog"
import { arcanaStatName } from "../warehouse-arcana"
import { WarehouseArtwork } from "../warehouse-artwork"
import { byColor, readArcanaPage, statsOf } from "./arcana-page-model"
import { PART_NAMES } from "./build-board"
import { ItemFacts, ItemStats } from "./build-item-facts"
import { buildGold, type BuildPart } from "./build-model"
import { BuildPathStrip } from "./build-path-strip"
import { BuildPeek, type PeekProps } from "./build-peek"
import { EnchantmentCard, EnchantmentEffect, ItemCard, ItemEffects, SpellCooldown, SpellLines } from "./build-readings"
import type { BuildCatalog } from "./use-build-catalog"
import "./build-overview.css"

/** One part of the build: its name and what it holds, or the way to add it. */
function Part({
  part,
  empty,
  end,
  onEdit,
  children,
}: {
  part: BuildPart
  empty: boolean
  /** What the head says at its end. */
  end?: ReactNode
  onEdit: (part: BuildPart) => void
  children: ReactNode
}) {
  const text = useWikiText()
  const name = text(...PART_NAMES[part])
  return (
    <section className="wiki-build-overview-part" data-part={part} aria-label={name}>
      <header>
        <h3>{name}</h3>
        {end}
      </header>
      {empty ? (
        <button type="button" className="wiki-build-overview-add" onClick={() => onEdit(part)}>
          <WikiIcon name="plus" size={16} />
          {text(`Lắp ${name.toLowerCase()}`, `Add ${name.toLowerCase()}`)}
        </button>
      ) : (
        children
      )}
    </section>
  )
}

/** An item in a glance: its stats and, in a few words, what its effects do; in full, every effect. */
function ItemLine({
  entry,
  count,
  full,
  peek,
}: {
  entry: WarehouseItem
  count: number
  full: boolean
  peek: PeekProps
}) {
  const { locale } = useWikiContext()
  return (
    <li>
      <button type="button" className="wiki-build-overview-piece" {...peek}>
        <WarehouseArtwork entry={entry} kind="items" />
        <strong>
          {warehouseName(entry, locale)}
          {count > 1 && <small> ×{count}</small>}
        </strong>
      </button>
      <div>
        {full ? (
          <>
            <ItemStats entry={entry} />
            <ItemEffects entry={entry} />
          </>
        ) : (
          <ItemFacts entry={entry} />
        )}
      </div>
    </li>
  )
}

/** An enchantment in a glance: what it is for; in full, what it does. */
function EnchantmentLine({ entry, full, peek }: { entry: WarehouseEnchantment; full: boolean; peek: PeekProps }) {
  const { locale } = useWikiContext()
  const copy = warehouseText(entry.content.translations, locale)
  return (
    <li>
      <button type="button" className="wiki-build-overview-piece" {...peek}>
        <WarehouseArtwork entry={entry} kind="enchantments" />
        <strong>{warehouseName(entry, locale)}</strong>
      </button>
      <div>{full ? <EnchantmentEffect entry={entry} /> : copy?.summary && <p>{copy.summary}</p>}</div>
    </li>
  )
}

/**
 * The whole build in one look: the order it is bought in, each item with its stats and what it is for, then the
 * enchantments beside the arcana page and the talent. A piece opens its full text beside it, and one button writes
 * every text out for a reader who wants to go through them all.
 */
export function BuildOverview({
  query,
  items,
  catalog,
  onEdit,
}: {
  query: BuildQuery
  items: readonly (string | null)[]
  catalog: BuildCatalog
  onEdit: (part: BuildPart) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const [full, setFull] = useState(false)
  // An item held in several slots is read once.
  const held = [...new Set(items)].flatMap((code) => {
    const entry = code ? catalog.item.get(code) : undefined
    return entry ? [{ entry, count: items.filter((other) => other === code).length }] : []
  })
  const set = (query.set ?? "").split(",").flatMap((code) => catalog.enchantment.get(code) ?? [])
  const { arcana, pool, tier } = catalog.arcana
  const page = byColor(readArcanaPage(query.slots, arcana), arcana)
  const spell = query.spell ? catalog.spell.get(query.spell) : undefined
  const sides = [
    { key: "primary", name: text("Nhánh chính", "Primary branch"), entries: set.slice(0, PRIMARY_SLOTS.length) },
    { key: "secondary", name: text("Nhánh phụ", "Secondary branches"), entries: set.slice(PRIMARY_SLOTS.length) },
  ]

  return (
    <BuildPeek
      card={(code) => {
        const item = catalog.item.get(code)
        if (item) return <ItemCard entry={item} />
        const enchantment = catalog.enchantment.get(code)
        return enchantment && <EnchantmentCard entry={enchantment} branches={catalog.branches} />
      }}
    >
      {(peek) => (
        <div className="wiki-build-overview" data-full={full || undefined}>
          {held.length > 0 && (
            <BuildPathStrip
              items={items}
              value={query.path}
              catalog={catalog}
              end={
                <span className="wiki-build-overview-gold">
                  <GameCurrencyIcon currency="gold" size={16} />
                  {formatGameNumber(buildGold(items, (code) => catalog.item.get(code)?.content.price))}
                  <span className="sr-only">{text(" vàng", " gold")}</span>
                </span>
              }
            />
          )}
          <Part
            part="items"
            empty={!held.length}
            onEdit={onEdit}
            end={
              (held.length > 0 || set.length === 5) && (
                <button type="button" aria-pressed={full} onClick={() => setFull(!full)}>
                  {full ? text("Thu gọn mô tả", "Short texts") : text("Xem đủ mô tả", "Full texts")}
                </button>
              )
            }
          >
            <ul className="wiki-build-overview-list">
              {held.map(({ entry, count }) => (
                <ItemLine key={entry.id} entry={entry} count={count} full={full} peek={peek(entry.code)} />
              ))}
            </ul>
          </Part>
          <div className="wiki-build-overview-pair">
            <Part part="enchantments" empty={set.length !== 5} onEdit={onEdit}>
              {sides.map((side) => (
                <ul key={side.key} className="wiki-build-overview-list" data-side={side.key} aria-label={side.name}>
                  {side.entries.map((entry) => (
                    <EnchantmentLine key={entry.id} entry={entry} full={full} peek={peek(entry.code)} />
                  ))}
                </ul>
              ))}
            </Part>
            <div>
              <Part part="arcana" empty={!page.length} onEdit={onEdit}>
                <ArcanaPageCard
                  level={arcanaPageLevel(page, () => tier)}
                  totals={arcanaPageTotals(page, statsOf(arcana))}
                  pieces={page.flatMap((piece) => {
                    const entry = pool.find((candidate) => candidate.code === piece.id)
                    return entry
                      ? {
                          key: entry.code,
                          name: arcanaStatName(entry, locale),
                          iconUrl: warehouseImage(entry, entry.content.iconAssetId),
                          count: piece.count,
                          stats: entry.content.stats,
                        }
                      : []
                  })}
                  untitled
                  locale={locale}
                />
              </Part>
              <Part part="spell" empty={!spell} onEdit={onEdit}>
                {spell && (
                  <ul className="wiki-build-overview-list">
                    <li>
                      <div className="wiki-build-overview-piece">
                        <WarehouseArtwork entry={spell} kind="spells" />
                        <strong>
                          {warehouseName(spell, locale)}{" "}
                          <small>
                            <span className="sr-only">{text("Hồi chiêu", "Cooldown")} </span>
                            <SpellCooldown entry={spell} />
                          </small>
                        </strong>
                      </div>
                      <div>
                        <SpellLines entry={spell} />
                      </div>
                    </li>
                  </ul>
                )}
              </Part>
            </div>
          </div>
        </div>
      )}
    </BuildPeek>
  )
}
