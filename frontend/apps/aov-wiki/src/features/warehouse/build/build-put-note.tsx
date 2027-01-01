import { useEffect, useState } from "react"
import { gameplayIcons } from "@aov/ui/components/gameplay-icons"
import { formatItemStatValue, itemReaderContent } from "@aov/ui/lib/item-description"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { warehouseName, warehouseText } from "../../../lib/warehouse-types"
import type { WarehouseItem } from "../use-item-catalog"
import { WarehouseArtwork } from "../warehouse-artwork"
import { PiecePeek } from "../../../components/piece-peek"
import { ItemCard } from "./build-readings"
import { wareStats } from "./build-shop"
import "./build-put-note.css"

/** How long the note stays, in milliseconds: enough to read an item's stats, gone before the next look at the build. */
const STAY = 6000

/**
 * What a tap on the shop just put in, at the foot of a phone in place of the stats: the item and what it gives, which a
 * mouse reads by pointing at it, and the way to take it back out. Its card opens from it and holds it there.
 */
export function BuildPutNote({
  entry,
  onUndo,
  onDone,
}: {
  entry: WarehouseItem | undefined
  onUndo: () => void
  onDone: () => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const [read, setRead] = useState(false)
  useEffect(() => {
    if (read) return
    const timer = window.setTimeout(onDone, STAY)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the time runs from when the note opens, not from each render
  }, [read])
  if (!entry) return null
  const reading = itemReaderContent(entry.content, warehouseText(entry.content.translations, locale), locale)
  return (
    <div className="wiki-build-put" role="status">
      <PiecePeek card={() => <ItemCard entry={entry} />}>
        {(peek) => (
          <button type="button" {...peek(entry.code, () => setRead(true))} data-peek-side="top">
            <WarehouseArtwork entry={entry} kind="items" />
            <span>
              <strong>{warehouseName(entry, locale)}</strong>
              <span className="wiki-build-put-stats">
                {wareStats(reading).map(({ filter, stat }) => {
                  const Icon = gameplayIcons[filter.icon]
                  return (
                    stat && (
                      <span key={filter.key}>
                        <Icon size={14} />
                        <span className="sr-only">{text(filter.vi, filter.en)}</span>
                        {formatItemStatValue(stat)}
                      </span>
                    )
                  )
                })}
              </span>
            </span>
          </button>
        )}
      </PiecePeek>
      <button type="button" onClick={onUndo}>
        {text("Hoàn tác", "Undo")}
      </button>
    </div>
  )
}
