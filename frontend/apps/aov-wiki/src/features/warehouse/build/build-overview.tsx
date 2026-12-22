import type { ReactNode } from "react"
import { ArcanaPageCard } from "@aov/ui/components/arcana-page-card"
import { GameCurrencyIcon } from "@aov/ui/components/game-currency-icon"
import { ARCANA_PAGE_SLOTS } from "@aov/ui/lib/arcana-page"
import { arcanaPageLevel, arcanaPageTotals } from "@aov/ui/lib/arcana-totals"
import { PRIMARY_SLOTS } from "@aov/ui/lib/enchantment-set"
import { formatGameNumber } from "@aov/ui/lib/game-number"
import { itemReaderContent } from "@aov/ui/lib/item-description"
import { spellCooldownText, spellSummary } from "@aov/ui/lib/spell-text"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import type { BuildQuery } from "../../../lib/build-address"
import {
  warehouseImage,
  warehouseName,
  warehouseText,
  type WarehouseEntry,
  type WarehouseKind,
} from "../../../lib/warehouse-types"
import { ARCANA_COLORS, type WarehouseEnchantment, type WarehouseItem, type WarehouseSpell } from "../use-item-catalog"
import { arcanaStatName } from "../warehouse-arcana"
import { WarehouseArtwork } from "../warehouse-artwork"
import { byColor, readArcanaPage, statsOf } from "./arcana-page-model"
import { PART_NAMES } from "./build-board"
import { ItemStats } from "./build-item-facts"
import { buildGold, type BuildPart } from "./build-model"
import { BuildRichText } from "./build-rich-text"
import type { BuildCatalog } from "./use-build-catalog"
import "./build-overview.css"

/** One part of the build: its name, how much of it is set, and the button that opens its editor. */
function Part({
  part,
  tally,
  empty,
  onEdit,
  children,
}: {
  part: BuildPart
  tally?: ReactNode
  empty: boolean
  onEdit: (part: BuildPart) => void
  children: ReactNode
}) {
  const text = useWikiText()
  const name = text(...PART_NAMES[part])
  return (
    <section className="wiki-build-overview-part" data-part={part} aria-label={name}>
      <header>
        <h2>{name}</h2>
        {tally}
        <button
          type="button"
          aria-label={empty ? text(`Lắp ${name.toLowerCase()}`, `Add ${name.toLowerCase()}`) : undefined}
          onClick={() => onEdit(part)}
        >
          {empty ? text("Lắp", "Add") : text("Sửa", "Edit")}
          {!empty && <span className="sr-only"> {name.toLowerCase()}</span>}
        </button>
      </header>
      {!empty && children}
    </section>
  )
}

/** One piece of the build to read: its picture, its name with what stands beside it, then what it does. */
function Reading({
  entry,
  kind,
  beside,
  children,
}: {
  entry: WarehouseEntry
  kind: WarehouseKind
  beside?: ReactNode
  children: ReactNode
}) {
  const { locale } = useWikiContext()
  return (
    <li>
      <WarehouseArtwork entry={entry} kind={kind} />
      <div>
        <p className="wiki-build-overview-name">
          <strong>{warehouseName(entry, locale)}</strong>
          {beside}
        </p>
        {children}
      </div>
    </li>
  )
}

/** An item's stats, then every effect in the game's own words. */
function ItemReading({ entry, count }: { entry: WarehouseItem; count: number }) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const reader = itemReaderContent(entry.content, warehouseText(entry.content.translations, locale), locale)
  return (
    <Reading
      entry={entry}
      kind="items"
      beside={
        <>
          {count > 1 && <small>×{count}</small>}
          {entry.content.price != null && <span>{formatGameNumber(entry.content.price)}</span>}
        </>
      }
    >
      <ItemStats entry={entry} />
      {reader.passives.map((passive, at) => (
        <p key={at}>
          {passive.name && (
            <b>
              {passive.name}
              {passive.active && ` (${text("kích hoạt", "active")})`}
              {": "}
            </b>
          )}
          <BuildRichText text={passive.text} />
        </p>
      ))}
    </Reading>
  )
}

function EnchantmentReading({ entry }: { entry: WarehouseEnchantment }) {
  const { locale } = useWikiContext()
  const copy = warehouseText(entry.content.translations, locale)
  return (
    <Reading entry={entry} kind="enchantments">
      <p>
        <BuildRichText text={copy?.description || copy?.summary || ""} />
      </p>
    </Reading>
  )
}

/** One side of the enchantment set, primary or secondary: what it is, the branches it comes from, its enchantments. */
function EnchantmentSide({
  side,
  entries,
  branches,
}: {
  side: "primary" | "secondary"
  entries: readonly WarehouseEnchantment[]
  branches: BuildCatalog["branches"]
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const label = side === "primary" ? text("Nhánh chính", "Primary branch") : text("Nhánh phụ", "Secondary branch")
  const names = [...new Set(entries.map((entry) => entry.content.branchCode))].flatMap((code) => {
    const branch = branches.find((candidate) => candidate.code === code)
    return (branch && warehouseText(branch.translations, locale)?.name) || []
  })
  return (
    <section className="wiki-build-overview-side" data-side={side} aria-label={label}>
      <h3>
        {label}
        {names.length > 0 && <span>{names.join(", ")}</span>}
      </h3>
      <ul className="wiki-build-overview-list">
        {entries.map((entry) => (
          <EnchantmentReading key={entry.id} entry={entry} />
        ))}
      </ul>
    </section>
  )
}

function SpellReading({ entry }: { entry: WarehouseSpell }) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const copy = warehouseText(entry.content.translations, locale)
  return (
    <Reading
      entry={entry}
      kind="spells"
      beside={
        <small>
          <span className="sr-only">{text("Hồi chiêu", "Cooldown")} </span>
          {spellCooldownText(entry.content.cooldownSeconds, locale)}
        </small>
      }
    >
      <p>
        <BuildRichText text={spellSummary(copy?.description || copy?.summary, entry.content.cooldownSeconds)} />
      </p>
    </Reading>
  )
}

/**
 * The whole build on one page to read, not to pick from: every item with its stats and effects, the enchantments, the
 * arcana page as the game sums it and the talent. Each part leads back to where it is changed.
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
  // An item held in several slots is read once.
  const held = [...new Set(items)].flatMap((code) => {
    const entry = code ? catalog.item.get(code) : undefined
    return entry ? [{ entry, count: items.filter((other) => other === code).length }] : []
  })
  const set = (query.set ?? "").split(",").flatMap((code) => catalog.enchantment.get(code) ?? [])
  const { arcana, pool, tier } = catalog.arcana
  const page = byColor(readArcanaPage(query.slots, arcana), arcana)
  const placed = page.reduce((total, piece) => total + piece.count, 0)
  const spell = query.spell ? catalog.spell.get(query.spell) : undefined

  return (
    <div className="wiki-build-overview">
      <Part
        part="items"
        empty={!held.length}
        onEdit={onEdit}
        tally={
          held.length > 0 && (
            <span className="wiki-build-overview-gold">
              <GameCurrencyIcon currency="gold" size={16} />
              {formatGameNumber(buildGold(items, (code) => catalog.item.get(code)?.content.price))}
              <span className="sr-only">{text(" vàng", " gold")}</span>
            </span>
          )
        }
      >
        <ul className="wiki-build-overview-list">
          {held.map(({ entry, count }) => (
            <ItemReading key={entry.id} entry={entry} count={count} />
          ))}
        </ul>
      </Part>
      <Part part="enchantments" empty={set.length !== 5} onEdit={onEdit}>
        <EnchantmentSide side="primary" entries={set.slice(0, PRIMARY_SLOTS.length)} branches={catalog.branches} />
        <EnchantmentSide side="secondary" entries={set.slice(PRIMARY_SLOTS.length)} branches={catalog.branches} />
      </Part>
      <div className="wiki-build-overview-pair">
        <Part
          part="arcana"
          empty={!placed}
          onEdit={onEdit}
          tally={
            placed > 0 && (
              <small>
                {placed}/{ARCANA_PAGE_SLOTS * ARCANA_COLORS.length}
              </small>
            )
          }
        >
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
              <SpellReading entry={spell} />
            </ul>
          )}
        </Part>
      </div>
    </div>
  )
}
