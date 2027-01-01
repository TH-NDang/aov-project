import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { warehouseName } from "../../../lib/warehouse-types"
import { WarehouseArtwork } from "../warehouse-artwork"
import { PiecePeek } from "../../../components/piece-peek"
import { SpellCard } from "./build-readings"
import type { BuildCatalog } from "./use-build-catalog"
import "./build-spell.css"

/**
 * The talent of a build, picked as in the game: every talent still in the game as a round button in a ring, the chosen
 * one lit, with what it does on a card beside it.
 */
export function BuildSpell({
  value,
  catalog,
  onChange,
}: {
  value: string | null
  catalog: BuildCatalog
  onChange: (code: string) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()

  return (
    <PiecePeek
      card={(code) => {
        const entry = catalog.spell.get(code)
        return entry && <SpellCard entry={entry} />
      }}
    >
      {(peek) => (
        <ul className="wiki-build-spell-ring" aria-label={text("Phụ trợ", "Talents")}>
          {catalog.spells.map((entry) => (
            <li key={entry.id}>
              <button
                type="button"
                className="wiki-build-spell-choice"
                aria-pressed={entry.code === value}
                {...peek(entry.code, () => onChange(entry.code))}
              >
                <WarehouseArtwork entry={entry} kind="spells" lit={entry.code === value} />
                <span>{warehouseName(entry, locale)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </PiecePeek>
  )
}
