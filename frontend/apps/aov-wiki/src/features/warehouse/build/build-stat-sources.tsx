import type { ReactNode } from "react"
import { formatGameNumber } from "@aov/ui/lib/game-number"
import { itemReaderContent, itemStatDefinitionByCode } from "@aov/ui/lib/item-description"
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiImage } from "../../../components/wiki-image"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import type { HeroListItem } from "../../../lib/hero-api"
import { MAX_HERO_LEVEL } from "../../../lib/hero-stat-analysis"
import { warehouseName, warehouseStatLabel, warehouseText } from "../../../lib/warehouse-types"
import type { WarehouseItem } from "../use-item-catalog"
import { WarehouseArtwork } from "../warehouse-artwork"
import type { PeekProps } from "../../../components/piece-peek"
import { sourcePiece } from "./build-source-card"
import { signedAmount, type LoadoutMoment, type LoadoutSource } from "./loadout-stats"
import type { BuildCatalog } from "./use-build-catalog"

/** An item's effect as the description of the reader's language writes it. */
function effectOf(entry: WarehouseItem, effect: string, locale: string) {
  const reader = itemReaderContent(entry.content, warehouseText(entry.content.translations, locale), locale)
  return reader.passives.find((passive) => passive.gameplay?.key === effect)
}

/** What an effect says, in brackets, of melee or ranged heroes, such as a share that doubles for ranged ones. */
const attackerNote = (passive: ReturnType<typeof effectOf>) =>
  passive?.text.match(/\(([^()]*(?:đánh xa|đánh gần|ranged|melee)[^()]*)\)/i)?.[1]

/**
 * The conditions a stat's number leaves out: which heroes attack from range is not recorded, so what an effect gives
 * only them is told in the game's words, not counted.
 */
export function StatConditions({ sources, catalog }: { sources: LoadoutSource[]; catalog: BuildCatalog }) {
  const { locale } = useWikiContext()
  const notes = new Set(
    sources.flatMap((source) => {
      const entry = source.item ? catalog.item.get(source.item) : undefined
      return (entry && source.effect && attackerNote(effectOf(entry, source.effect, locale))) || []
    }),
  )
  return [...notes].map((note) => (
    <p key={note} className="wiki-build-stat-condition">
      {note.charAt(0).toLocaleUpperCase(locale) + note.slice(1)}
    </p>
  ))
}

/** What opens the card of a source. */
export type SourcePeek = (piece: string) => PeekProps

/** One line of what a number is made of; the whole of it opens the card of what adds it. */
function SourceLine({
  art,
  name,
  amount,
  peek,
}: {
  art: ReactNode
  name: ReactNode
  amount: ReactNode
  peek: PeekProps
}) {
  return (
    <li>
      <button type="button" {...peek}>
        {art}
        <span>{name}</span>
        <b>{amount}</b>
        <WikiIcon name="chevron" size={14} />
      </button>
    </li>
  )
}

/** Where a stat comes from: the hero alone, each item, effect and enchantment that adds to it, then the arcana page. */
export function StatSources({
  sources,
  hero,
  catalog,
  peek,
}: {
  sources: LoadoutSource[]
  hero: HeroListItem | undefined
  catalog: BuildCatalog
  peek: SourcePeek
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const face = (hero?.head ?? hero?.portrait)?.currentVersion?.url
  return (
    <ul className="wiki-build-stat-sources">
      {sources.map((source, at) => {
        const item = source.item ? catalog.item.get(source.item) : undefined
        const enchantment = source.enchantment ? catalog.enchantment.get(source.enchantment) : undefined
        const entry = item ?? enchantment
        const effect = item && source.effect ? effectOf(item, source.effect, locale)?.name : undefined
        const name =
          source.from === "hero"
            ? text(`${hero?.name} cấp ${MAX_HERO_LEVEL}`, `${hero?.name}, level ${MAX_HERO_LEVEL}`)
            : source.from === "arcana"
              ? text("Bảng ngọc", "Arcana")
              : entry && warehouseName(entry, locale)
        return (
          <SourceLine
            key={at}
            peek={peek(sourcePiece(source))}
            art={
              entry ? (
                <WarehouseArtwork entry={entry} kind={item ? "items" : "enchantments"} />
              ) : source.from === "hero" && face ? (
                <WikiImage className="wiki-build-stat-face" src={face} frameWidth={32} alt="" width="22" height="22" />
              ) : (
                <WikiIcon name={source.from === "arcana" ? "arcana" : "hero"} size={18} />
              )
            }
            name={
              <>
                {name}
                {source.count > 1 && ` ×${source.count}`}
                {effect && <small>{effect}</small>}
              </>
            }
            amount={
              source.from === "hero"
                ? `${formatGameNumber(source.amount)}${source.percent ? "%" : ""}`
                : signedAmount(source.amount, source.percent)
            }
          />
        )
      })}
    </ul>
  )
}

/** What the build gives only for a while, each with the item it comes from and when it holds. */
export function StatMoments({
  moments,
  catalog,
  peek,
}: {
  moments: LoadoutMoment[]
  catalog: BuildCatalog
  peek: SourcePeek
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const when = (moment: LoadoutMoment) => {
    const from =
      moment.when === "STACKS"
        ? text(`Đủ ${moment.stacks} cộng dồn`, `At ${moment.stacks} stacks`)
        : text("Có điều kiện", "On condition")
    if (!moment.seconds) return from
    const seconds = formatGameNumber(moment.seconds)
    return `${from}, ${text(`trong ${seconds} giây`, `for ${seconds} s`)}`
  }
  return (
    <ul className="wiki-build-stat-sources">
      {moments.map((moment) => {
        const entry = catalog.item.get(moment.item)
        const shared = itemStatDefinitionByCode(moment.stat)
        const note = entry && attackerNote(effectOf(entry, moment.effect, locale))
        return (
          <SourceLine
            key={`${moment.item}|${moment.effect}|${moment.stat}`}
            peek={peek(sourcePiece({ from: "effect", item: moment.item }))}
            art={entry && <WarehouseArtwork entry={entry} kind="items" />}
            name={
              <>
                {shared ? text(shared.vi, shared.en) : warehouseStatLabel(moment.stat, undefined, locale)}
                <small>
                  {when(moment)}
                  {note && `, ${note}`}
                </small>
              </>
            }
            amount={signedAmount(moment.amount, moment.percent)}
          />
        )
      })}
    </ul>
  )
}
