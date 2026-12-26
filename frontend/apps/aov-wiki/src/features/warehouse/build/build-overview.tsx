import type { ReactNode } from "react"
import { ArcanaPageCard } from "@aov/ui/components/arcana-page-card"
import { arcanaPageLevel } from "@aov/ui/lib/arcana-totals"
import { PRIMARY_SLOTS } from "@aov/ui/lib/enchantment-set"
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiImage } from "../../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import type { BuildQuery } from "../../../lib/build-address"
import { MAX_HERO_LEVEL } from "../../../lib/hero-stat-analysis"
import { warehouseImage, warehouseName } from "../../../lib/warehouse-types"
import type { WarehouseItem } from "../use-item-catalog"
import { arcanaStatName } from "../warehouse-arcana"
import { WarehouseArtwork } from "../warehouse-artwork"
import { byColor, readArcanaPage } from "./arcana-page-model"
import { PART_NAMES } from "./build-board"
import { PartEffects } from "./build-effects"
import { ItemFacts } from "./build-item-facts"
import { readBuildSet, type BuildPart } from "./build-model"
import { BuildPathList } from "./build-path-list"
import { BuildPeek, type PeekProps } from "./build-peek"
import { EnchantmentCard, ItemCard, SpellCooldown, SpellLines } from "./build-readings"
import { HeroTotals, PartTotals } from "./build-totals"
import { loadoutShares, type LoadoutStat } from "./loadout-stats"
import type { BuildCatalog } from "./use-build-catalog"
import "./build-overview.css"

/** One part of the build: its name and what it holds, or the way to add it. */
function Part({
  part,
  empty,
  onEdit,
  children,
}: {
  part: BuildPart
  empty: boolean
  onEdit: (part: BuildPart) => void
  children: ReactNode
}) {
  const text = useWikiText()
  const name = text(...PART_NAMES[part])
  return (
    <section className="wiki-build-overview-part" data-part={part} aria-label={name}>
      <header>
        <h3>{name}</h3>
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

/** An item in a glance: its stats and, in a few words, what its effects do. */
function ItemLine({ entry, count, peek }: { entry: WarehouseItem; count: number; peek: PeekProps }) {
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
        <ItemFacts entry={entry} />
      </div>
    </li>
  )
}

/**
 * The whole build in one look: the hero's own stats, each item with its stats and what it is for, the order they are
 * bought in, the enchantments, then the arcana page beside the talent. Under each part stands what it adds up to, then the effects the player presses and the ones that work by themselves. A piece opens its card beside it.
 */
export function BuildOverview({
  query,
  hero,
  own,
  stats,
  items,
  catalog,
  onEdit,
}: {
  query: BuildQuery
  hero: { name: string; head: string | undefined } | undefined
  /** The hero's own stats, none until they are known. */
  own: readonly LoadoutStat[]
  /** The stats with the build on, which know what each part adds. */
  stats: readonly LoadoutStat[]
  items: readonly (string | null)[]
  catalog: BuildCatalog
  onEdit: (part: BuildPart) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  // An item held in several slots is read once.
  const held = [...new Set(items)].flatMap((code) => {
    const entry = code ? catalog.item.get(code) : undefined
    return entry ? [{ entry, count: items.filter((other) => other === code).length }] : []
  })
  const set = readBuildSet(query.set, (code) => catalog.enchantment.has(code))
  const hasSet = set.some(Boolean)
  const entriesOf = (codes: typeof set) => codes.flatMap((code) => (code && catalog.enchantment.get(code)) || [])
  const { arcana, pool, tier } = catalog.arcana
  const page = byColor(readArcanaPage(query.slots, arcana), arcana)
  const spell = query.spell ? catalog.spell.get(query.spell) : undefined
  const sides = [
    {
      key: "primary",
      name: text("Nhánh chính", "Primary branch"),
      entries: entriesOf(set.slice(0, PRIMARY_SLOTS.length)),
    },
    {
      key: "secondary",
      name: text("Nhánh phụ", "Secondary branches"),
      entries: entriesOf(set.slice(PRIMARY_SLOTS.length)),
    },
  ].filter((side) => side.entries.length)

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
        <div className="wiki-build-overview">
          {hero && own.length > 0 && (
            <section className="wiki-build-overview-part" data-part="hero" aria-label={hero.name}>
              <header>
                <h3>
                  {hero.head && (
                    <WikiImage
                      className="wiki-build-overview-face"
                      src={hero.head}
                      frameWidth={64}
                      alt=""
                      width="32"
                      height="32"
                    />
                  )}
                  {hero.name}
                </h3>
                <span>{text(`Chỉ số gốc cấp ${MAX_HERO_LEVEL}`, `Own stats at level ${MAX_HERO_LEVEL}`)}</span>
              </header>
              <HeroTotals stats={own} />
            </section>
          )}
          <Part part="items" empty={!held.length} onEdit={onEdit}>
            <ul className="wiki-build-overview-list">
              {held.map(({ entry, count }) => (
                <ItemLine key={entry.id} entry={entry} count={count} peek={peek(entry.code)} />
              ))}
            </ul>
            <PartTotals shares={loadoutShares(stats, ["item", "effect"])} />
            <PartEffects entries={held.map(({ entry }) => entry)} peek={peek} />
          </Part>
          {held.length > 0 && (
            <section className="wiki-build-overview-part" aria-label={text("Lộ trình lên đồ", "Build path")}>
              <header>
                <h3>{text("Lộ trình lên đồ", "Build path")}</h3>
              </header>
              <BuildPathList items={items} value={query.path} catalog={catalog} />
            </section>
          )}
          <Part part="enchantments" empty={!hasSet} onEdit={onEdit}>
            <div className="wiki-build-overview-set">
              {sides.map((side) => (
                <ul key={side.key} aria-label={side.name}>
                  {side.entries.map((entry) => (
                    <li key={entry.id}>
                      <button type="button" aria-label={warehouseName(entry, locale)} {...peek(entry.code)}>
                        <WarehouseArtwork entry={entry} kind="enchantments" />
                      </button>
                    </li>
                  ))}
                </ul>
              ))}
            </div>
            <PartTotals shares={loadoutShares(stats, ["enchantment"])} />
            <PartEffects entries={sides.flatMap((side) => side.entries)} peek={peek} />
          </Part>
          <div className="wiki-build-overview-pair">
            <Part part="arcana" empty={!page.length} onEdit={onEdit}>
              <ArcanaPageCard
                level={arcanaPageLevel(page, () => tier)}
                totals={[]}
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
              <PartTotals shares={loadoutShares(stats, ["arcana"])} />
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
      )}
    </BuildPeek>
  )
}
