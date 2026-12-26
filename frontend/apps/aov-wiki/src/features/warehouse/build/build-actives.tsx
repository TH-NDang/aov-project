import { formatGameNumber } from "@aov/ui/lib/game-number"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { warehouseName } from "../../../lib/warehouse-types"
import { WarehouseArtwork } from "../warehouse-artwork"
import { itemEffects } from "./build-effect-lines"
import { Fold, FoldHead, useFolds } from "./build-fold"
import { BuildRichText } from "./build-rich-text"
import type { BuildCatalog } from "./use-build-catalog"
import "./build-actives.css"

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
    return entry
      ? itemEffects(entry, locale)
          .filter((effect) => effect.use === "ACTIVE")
          .map((active, at) => ({ ...active, entry, key: `${entry.id}|${at}` }))
      : []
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
        {actives.map(({ entry, key, name, seconds: [seconds], text: effect }) => (
          <li key={key}>
            <Fold
              {...folds.line(key)}
              icon={<WarehouseArtwork entry={entry} kind="items" />}
              name={<strong>{warehouseName(entry, locale)}</strong>}
              end={
                seconds !== undefined && (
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
