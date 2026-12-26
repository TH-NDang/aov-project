import { formatGameNumber } from "@aov/ui/lib/game-number"
import { itemEffectFacts, itemReaderContent } from "@aov/ui/lib/item-description"
import { spellEffectLines } from "@aov/ui/lib/spell-text"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { warehouseName, warehouseText } from "../../../lib/warehouse-types"
import type { WarehouseItem } from "../use-item-catalog"
import { WarehouseArtwork } from "../warehouse-artwork"
import { Fold, FoldHead, useFolds } from "./build-fold"
import { BuildRichText } from "./build-rich-text"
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
 * The items of the build a player has to press, with the build's stats, each with its cooldown; what it does opens from
 * its line.
 */
export function BuildActives({ items, catalog }: { items: readonly (string | null)[]; catalog: BuildCatalog }) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  // An item held in several slots still has one button in the game.
  const actives = [...new Set(items)].flatMap((code) => {
    const entry = code ? catalog.item.get(code) : undefined
    return entry ? activesOf(entry, locale).map((active, at) => ({ ...active, entry, key: `${entry.id}|${at}` })) : []
  })
  const folds = useFolds(actives.map((active) => active.key))
  if (!actives.length) return null
  const title = text("Trang bị kích hoạt", "Active items")
  return (
    <section className="wiki-build-actives" aria-label={title}>
      <h2>
        <FoldHead title={title} folds={folds} />
      </h2>
      <ul>
        {actives.map(({ entry, key, name, seconds, text: effect }) => (
          <li key={key}>
            <Fold
              {...folds.line(key)}
              icon={<WarehouseArtwork entry={entry} kind="items" />}
              name={<strong>{warehouseName(entry, locale)}</strong>}
              end={
                seconds !== null && (
                  <span className="wiki-build-active-cooldown">
                    <WikiIcon name="clock" size={14} />
                    <span className="sr-only">{text("Hồi chiêu", "Cooldown")}</span>
                    {text(`${formatGameNumber(seconds)} giây`, `${formatGameNumber(seconds)} s`)}
                  </span>
                )
              }
            >
              <p>
                {name && <b>{name}: </b>}
                <BuildRichText text={effect} />
              </p>
            </Fold>
          </li>
        ))}
      </ul>
    </section>
  )
}
