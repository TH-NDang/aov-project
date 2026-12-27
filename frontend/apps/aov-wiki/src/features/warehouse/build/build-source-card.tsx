import type { ReactNode } from "react"
import { Link } from "react-router"
import { HeroFacts } from "../../../components/hero-preview"
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiImage } from "../../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import type { HeroListItem } from "../../../lib/hero-api"
import { MAX_HERO_LEVEL } from "../../../lib/hero-stat-analysis"
import { warehouseName } from "../../../lib/warehouse-types"
import { warehousePath } from "../../../lib/wiki-catalog"
import { arcanaStatName } from "../warehouse-arcana"
import { WarehouseArtwork } from "../warehouse-artwork"
import { byColor, readArcanaPage } from "./arcana-page-model"
import { PART_NAMES } from "./build-board"
import { PeekCard } from "./build-peek"
import { EnchantmentCard, ItemCard } from "./build-readings"
import { HeroTotals } from "./build-totals"
import type { LoadoutSource, LoadoutStat } from "./loadout-stats"
import type { BuildCatalog } from "./use-build-catalog"
import "./build-source-card.css"

/** The stats a hero is known by, in the short look at one. */
const HERO_CARD_STATS = new Set([
  "HP",
  "ATTACK_DAMAGE",
  "ARMOR",
  "MAGIC_DEFENSE",
  "BONUS_ATTACK_SPEED",
  "MOVEMENT_SPEED",
])

/** What the build is made of, as the cards of its sources read it. */
export interface SourceOwners {
  hero: HeroListItem | undefined
  /** The hero's own stats, none until they are known. */
  own: readonly LoadoutStat[]
  /** The arcana page as the address writes it. */
  slots: string | null
  catalog: BuildCatalog
}

/** What a line of a stat stands for, as one word: "hero", "arcana", "item:<code>", "enchantment:<code>". */
export function sourcePiece({ from, item, enchantment }: Pick<LoadoutSource, "from" | "item" | "enchantment">) {
  if (item) return `item:${item}`
  return enchantment ? `enchantment:${enchantment}` : from
}

/** The kind of a source, which titles its card's sheet on a phone. */
export function sourceKind(piece: string): readonly [string, string] {
  if (piece === "hero") return ["Tướng", "Hero"]
  if (piece === "arcana") return PART_NAMES.arcana
  return piece.startsWith("item:") ? PART_NAMES.items : PART_NAMES.enchantments
}

/** A card with the way to the page of what it reads at its foot. */
function Leading({ name, path, children }: { name: string; path: string; children: ReactNode }) {
  const { link } = useWikiContext()
  const text = useWikiText()
  return (
    <>
      {children}
      <Link className="wiki-build-source-more" to={link(path)}>
        {text(`Mở trang ${name}`, `Open ${name}`)}
        <WikiIcon name="arrow" size={16} />
      </Link>
    </>
  )
}

function HeroCard({ hero, own }: { hero: HeroListItem; own: readonly LoadoutStat[] }) {
  const text = useWikiText()
  const face = (hero.head ?? hero.portrait)?.currentVersion?.url
  return (
    <PeekCard
      art={
        face && <WikiImage className="wiki-build-peek-face" src={face} frameWidth={64} alt="" width="44" height="44" />
      }
      name={hero.name}
      line={text(`Cấp ${MAX_HERO_LEVEL}`, `Level ${MAX_HERO_LEVEL}`)}
    >
      <HeroFacts hero={hero} />
      <HeroTotals apart stats={own.filter((stat) => HERO_CARD_STATS.has(stat.key))} />
    </PeekCard>
  )
}

/** The arcana page has no page of its own on the Wiki, so each arcana it holds leads to its entry. */
function ArcanaCard({ slots, catalog }: Pick<SourceOwners, "slots" | "catalog">) {
  const { locale, link } = useWikiContext()
  const { pool, arcana } = catalog.arcana
  return (
    <ul className="wiki-build-source-arcana">
      {byColor(readArcanaPage(slots, arcana), arcana).map((piece) => {
        const entry = pool.find((candidate) => candidate.code === piece.id)
        return (
          entry && (
            <li key={piece.id}>
              <Link to={link(warehousePath("arcana", entry.code))}>
                <WarehouseArtwork entry={entry} kind="arcana" />
                <span>{arcanaStatName(entry, locale)}</span>
                <b>×{piece.count}</b>
                <WikiIcon name="arrow" size={16} />
              </Link>
            </li>
          )
        )
      })}
    </ul>
  )
}

/** A short look at what adds to a stat, with the way to its own page: the hero, an item, an enchantment, the arcana. */
export function sourceCard(piece: string, { hero, own, slots, catalog }: SourceOwners, locale: string) {
  if (piece === "hero")
    return (
      hero && (
        <Leading name={hero.name} path={`/hero/${encodeURIComponent(hero.code)}`}>
          <HeroCard hero={hero} own={own} />
        </Leading>
      )
    )
  if (piece === "arcana") return <ArcanaCard slots={slots} catalog={catalog} />
  const code = piece.slice(piece.indexOf(":") + 1)
  const item = piece.startsWith("item:") ? catalog.item.get(code) : undefined
  if (item)
    return (
      <Leading name={warehouseName(item, locale)} path={warehousePath("items", code)}>
        <ItemCard entry={item} />
      </Leading>
    )
  const enchantment = catalog.enchantment.get(code)
  return (
    enchantment && (
      <Leading name={warehouseName(enchantment, locale)} path={warehousePath("enchantments", code)}>
        <EnchantmentCard entry={enchantment} branches={catalog.branches} />
      </Leading>
    )
  )
}
