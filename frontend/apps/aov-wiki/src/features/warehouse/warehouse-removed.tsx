import { useState } from "react"
import { Link } from "react-router"
import { formatCalendarDate } from "@aov/ui/lib/time-zone"
import { useWikiContext, wikiText } from "../../context/wiki-context"
import {
  warehouseName,
  type PublishedWarehouseRecord,
  type WarehouseEntry,
  type WarehouseKind,
} from "../../lib/warehouse-types"
import { WarehouseArtwork } from "./warehouse-artwork"
import { WarehouseEntryLink } from "./warehouse-entry-link"
import { FoldedGroup } from "./warehouse-parts"

/** The catalogs that fold what the game has removed under today's; the others list it among their own. */
type FoldedKind = Exclude<WarehouseKind, "spells" | "items">

const TITLES: Record<FoldedKind, [string, string]> = {
  enchantments: ["Phù hiệu cũ", "Removed emblems"],
  arcana: ["Ngọc cũ", "Removed arcana"],
}

/** The patch that removed an entry, by its date where its code is one, else by its code. */
export function removedPatchLabel(entry: WarehouseEntry, locale: string) {
  const code = entry.removedIn?.patchCode
  return code ? formatCalendarDate(code, undefined, locale) : null
}

/** When the game removed an entry, in a few words; one that went before every patch on record says what is known. */
export function removedWhen(entry: WarehouseEntry, locale: string) {
  const patch = removedPatchLabel(entry, locale)
  return patch
    ? wikiText(locale, `Bị loại ở bản ${patch}`, `Removed in the ${patch} patch`)
    : (entry.removedIn?.summary ?? null)
}

/**
 * The entries the game has removed, folded under the catalog of today (ADR-065). Each keeps its own page and says when
 * it was removed; the group opens by itself when the open entry is one of them.
 */
export function RemovedEntries({
  kind,
  entries,
  selectedId,
  onSelect,
}: {
  kind: FoldedKind
  entries: PublishedWarehouseRecord[]
  selectedId: string | null
  onSelect: (entry: WarehouseEntry, button?: HTMLElement) => void
}) {
  const { locale } = useWikiContext()
  // What the reader chose by hand; untouched, the group opens for a link to one of its entries.
  const [chosen, setChosen] = useState<boolean | null>(null)
  const open = chosen ?? entries.some((entry) => entry.id === selectedId || entry.code === selectedId)
  if (!entries.length) return null
  return (
    <FoldedGroup
      title={wikiText(locale, ...TITLES[kind])}
      count={entries.length}
      open={open}
      onToggle={() => setChosen(!open)}
    >
      <div className="wiki-removed-grid">
        {entries.map((entry) => {
          const name = warehouseName(entry, locale)
          const when = removedWhen(entry, locale)
          return (
            <WarehouseEntryLink
              key={entry.id}
              kind={kind}
              entry={entry}
              selected={entry.id === selectedId}
              onOpen={onSelect}
              className="wiki-removed-card"
              aria-label={wikiText(locale, `Xem ${name}`, `View ${name}`)}
            >
              <WarehouseArtwork entry={entry} kind={kind} />
              <span className="wiki-removed-card-text">
                <strong>{name}</strong>
                {when && <small>{when}</small>}
              </span>
            </WarehouseEntryLink>
          )
        })}
      </div>
    </FoldedGroup>
  )
}

/**
 * What the page of a removed entry says first: the game no longer has it, and the patch that took it out. A removal
 * older than every patch on record says what is known of it instead (ADR-083).
 */
export function RemovedNotice({ entry }: { entry: WarehouseEntry }) {
  const { locale, href } = useWikiContext()
  const removed = entry.removedIn
  if (!removed) return null
  const patch = removedPatchLabel(entry, locale)
  return (
    <p className="wiki-removed-notice" role="note">
      {patch && removed.patchCode ? (
        <>
          {wikiText(locale, "Đã bị loại khỏi game ở bản ", "Removed from the game in the ")}
          <Link to={href(`/updates/${removed.patchCode}`)}>{patch}</Link>
          {wikiText(locale, ".", " patch.")}
        </>
      ) : (
        (removed.summary ?? wikiText(locale, "Đã bị loại khỏi game.", "Removed from the game."))
      )}
    </p>
  )
}
