import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { warehouseName } from "../../../lib/warehouse-types"
import { PiecePeek } from "../../../components/piece-peek"
import { ItemCard } from "./build-readings"
import type { BuildCatalog } from "./use-build-catalog"
import "./build-held.css"

/** What the open slot holds, by name at the end of the shop's first line; its card tells the rest. */
export function BuildHeld({ code, catalog }: { code: string | null; catalog: BuildCatalog }) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const entry = code ? catalog.item.get(code) : undefined
  return (
    <span className="wiki-build-held" aria-live="polite">
      {entry ? (
        <PiecePeek card={() => <ItemCard entry={entry} />}>
          {(peek) => (
            <button type="button" {...peek(entry.code)}>
              <span>{warehouseName(entry, locale)}</span>
              <WikiIcon name="info" size={14} />
            </button>
          )}
        </PiecePeek>
      ) : (
        <span className="sr-only">{text("Chọn một món cho ô trống.", "Pick an item for the empty slot.")}</span>
      )}
    </span>
  )
}
