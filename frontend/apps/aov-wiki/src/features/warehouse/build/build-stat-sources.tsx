import { formatGameNumber } from "@aov/ui/lib/game-number"
import { itemReaderContent, itemStatDefinitionByCode } from "@aov/ui/lib/item-description"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { warehouseName, warehouseStatLabel, warehouseText } from "../../../lib/warehouse-types"
import type { WarehouseItem } from "../use-item-catalog"
import { WarehouseArtwork } from "../warehouse-artwork"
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

/** Where a stat comes from: the hero at the level, each item and effect that adds to it, then the arcana page. */
export function StatSources({
  sources,
  heroName,
  level,
  catalog,
}: {
  sources: LoadoutSource[]
  heroName: string
  level: number
  catalog: BuildCatalog
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  return (
    <ul className="wiki-build-stat-sources">
      {sources.map((source, at) => {
        const entry = source.item ? catalog.item.get(source.item) : undefined
        const effect = entry && source.effect ? effectOf(entry, source.effect, locale)?.name : undefined
        const name =
          source.from === "hero"
            ? text(`${heroName} cấp ${level}`, `${heroName}, level ${level}`)
            : source.from === "arcana"
              ? text("Bảng ngọc", "Arcana")
              : entry && warehouseName(entry, locale)
        return (
          <li key={at}>
            {entry ? (
              <WarehouseArtwork entry={entry} kind="items" />
            ) : (
              <WikiIcon name={source.from === "arcana" ? "arcana" : "hero"} size={18} />
            )}
            <span>
              {name}
              {source.count > 1 && ` ×${source.count}`}
              {effect && <small>{effect}</small>}
            </span>
            <b>
              {source.from === "hero"
                ? `${formatGameNumber(source.amount)}${source.percent ? "%" : ""}`
                : signedAmount(source.amount, source.percent)}
            </b>
          </li>
        )
      })}
    </ul>
  )
}

/** What the build gives only for a while, each with the item it comes from and when it holds. */
export function StatMoments({ moments, catalog }: { moments: LoadoutMoment[]; catalog: BuildCatalog }) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const when = (moment: LoadoutMoment) => {
    const from =
      moment.when === "ACTIVE"
        ? text("Kích hoạt", "Active")
        : moment.when === "STACKS"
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
          <li key={`${moment.item}|${moment.effect}|${moment.stat}`}>
            {entry && <WarehouseArtwork entry={entry} kind="items" />}
            <span>
              {shared ? text(shared.vi, shared.en) : warehouseStatLabel(moment.stat, undefined, locale)}
              <small>
                {when(moment)}
                {note && `, ${note}`}
              </small>
            </span>
            <b>{signedAmount(moment.amount, moment.percent)}</b>
          </li>
        )
      })}
    </ul>
  )
}
