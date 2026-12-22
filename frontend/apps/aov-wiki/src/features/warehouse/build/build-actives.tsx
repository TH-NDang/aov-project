import { formatGameNumber } from "@aov/ui/lib/game-number"
import { itemEffectFacts, itemReaderContent } from "@aov/ui/lib/item-description"
import { spellEffectLines } from "@aov/ui/lib/spell-text"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { warehouseName, warehouseText } from "../../../lib/warehouse-types"
import type { WarehouseItem } from "../use-item-catalog"
import { WarehouseArtwork } from "../warehouse-artwork"
import { BuildRichText } from "./build-rich-text"
import { Fold } from "./build-stats"
import type { BuildCatalog } from "./use-build-catalog"
import "./build-actives.css"

/** What an item does when it is used, with its cooldown apart from the text, which then leaves it out. */
function activesOf(entry: WarehouseItem, locale: string) {
  const reader = itemReaderContent(entry.content, warehouseText(entry.content.translations, locale), locale)
  return reader.passives
    .filter((passive) => passive.active || passive.gameplay?.activation === "ACTIVE")
    .map(({ name, text, gameplay }) => {
      const written = itemEffectFacts(text).cooldownSeconds
      const seconds = gameplay?.cooldownSeconds ?? (written === null ? null : Number(written))
      return { name, seconds, text: spellEffectLines(text, { cooldownSeconds: seconds }).join(" ") }
    })
}

/**
 * The items of the build a player has to press, under the board, each with its cooldown and what it does, so they are
 * not looked for among the passives. On a phone each effect opens from its line, to leave the shop near.
 */
export function BuildActives({
  items,
  catalog,
  folded,
}: {
  items: readonly (string | null)[]
  catalog: BuildCatalog
  /** Each effect stays behind its line until it is opened. */
  folded: boolean
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  // An item held in several slots still has one button in the game.
  const actives = [...new Set(items)].flatMap((code) => {
    const entry = code ? catalog.item.get(code) : undefined
    return entry ? activesOf(entry, locale).map((active) => ({ ...active, entry })) : []
  })
  if (!actives.length) return null
  const title = text("Trang bị kích hoạt", "Active items")
  return (
    <section className="wiki-build-actives" data-folded={folded || undefined} aria-label={title}>
      <h2>{title}</h2>
      <ul>
        {actives.map(({ entry, name, seconds, text: effect }, at) => {
          const art = <WarehouseArtwork entry={entry} kind="items" />
          const label = <strong>{warehouseName(entry, locale)}</strong>
          const cooldown = seconds !== null && (
            <span className="wiki-build-active-cooldown">
              <WikiIcon name="clock" size={14} />
              <span className="sr-only">{text("Hồi chiêu", "Cooldown")}</span>
              {text(`${formatGameNumber(seconds)} giây`, `${formatGameNumber(seconds)} s`)}
            </span>
          )
          const body = (
            <p>
              {name && <b>{name}: </b>}
              <BuildRichText text={effect} />
            </p>
          )
          return (
            <li key={`${entry.id}|${at}`}>
              {folded ? (
                <Fold icon={art} name={label} end={cooldown}>
                  {body}
                </Fold>
              ) : (
                <>
                  <div className="wiki-build-active-head">
                    {art}
                    {label}
                    {cooldown}
                  </div>
                  {body}
                </>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
