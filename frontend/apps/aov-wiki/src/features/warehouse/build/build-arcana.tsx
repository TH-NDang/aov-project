import { useState } from "react"
import { ArcanaTotals } from "@aov/ui/components/arcana-totals"
import {
  addArcana,
  arcanaChoices,
  arcanaRoom,
  clearArcanaColor,
  fillArcana,
  openArcanaColor,
  removeArcana,
  type ArcanaPiece,
} from "@aov/ui/lib/arcana-page"
import { arcanaPageTotals } from "@aov/ui/lib/arcana-totals"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { warehouseStatLabel, warehouseStatValue, warehouseText } from "../../../lib/warehouse-types"
import { ARCANA_COLORS, arcanaRows, type ArcanaColor, type WarehouseArcana } from "../use-item-catalog"
import { arcanaStatName } from "../warehouse-arcana"
import { WarehouseArtwork } from "../warehouse-artwork"
import { arcanaColorName } from "../warehouse-parts"
import { colorsOf, readArcanaPage, statsOf, writeArcanaPage } from "./arcana-page-model"
import type { BuildCatalog } from "./use-build-catalog"
import "./build-arcana.css"

/** What one piece adds, a line per stat. */
function Stats({ entry }: { entry: WarehouseArcana }) {
  const { locale } = useWikiContext()
  const copy = warehouseText(entry.content.translations, locale)
  return (
    <span className="wiki-build-gem-stats">
      {entry.content.stats.map((stat) => (
        <span key={`${stat.key}|${stat.unit ?? ""}`}>
          <b>{warehouseStatValue(stat, locale)}</b> {warehouseStatLabel(stat.key, copy, locale)}
        </span>
      ))}
    </span>
  )
}

/** One arcana. Not on the page yet, a press puts it in every free slot of its color; on the page, its count is set. */
function Gem({
  entry,
  count,
  free,
  onFill,
  onCount,
}: {
  entry: WarehouseArcana
  count: number
  free: number
  onFill: () => void
  onCount: (change: 1 | -1) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const name = arcanaStatName(entry, locale)
  if (!count)
    return (
      <li>
        <button
          type="button"
          className="wiki-build-gem-row"
          onClick={onFill}
          aria-label={text(`Lắp ${free} viên ${name}`, `Place ${free} of ${name}`)}
        >
          <WarehouseArtwork entry={entry} kind="arcana" />
          <Stats entry={entry} />
        </button>
      </li>
    )
  return (
    <li>
      <div className="wiki-build-gem-row" data-placed="">
        <WarehouseArtwork entry={entry} kind="arcana" />
        <Stats entry={entry} />
        <div className="wiki-build-gem-count" role="group" aria-label={name}>
          <button
            type="button"
            onClick={() => onCount(-1)}
            aria-label={text(`Bớt một viên ${name}`, `One fewer ${name}`)}
          >
            <WikiIcon name="minus" size={16} />
          </button>
          <output aria-label={text(`Đã lắp ${count} viên`, `${count} placed`)}>{count}</output>
          <button
            type="button"
            disabled={!free}
            onClick={() => onCount(1)}
            aria-label={text(`Thêm một viên ${name}`, `Add one ${name}`)}
          >
            <WikiIcon name="plus" size={16} />
          </button>
        </div>
      </div>
    </li>
  )
}

/**
 * The arcana page of a build, picked straight from the three colors: a press fills the color's free slots, the count of
 * a placed one goes up and down, and a full color shows only what it holds, as the shared page rules say. Above them the
 * page added up. On a phone one color at a time offers its arcana, the next one with room once it is full. `value` is
 * the page as the address writes it (`slots=`).
 */
export function BuildArcana({
  catalog,
  value,
  onChange,
}: {
  catalog: BuildCatalog
  value: string | null
  onChange: (slots: string | null) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const wide = usePageLayout() === "wide"
  const { tier, pool, arcana } = catalog.arcana
  const colorOf = colorsOf(arcana)
  const page = readArcanaPage(value, arcana)
  const [chosen, setChosen] = useState<ArcanaColor>()
  const open = chosen ?? openArcanaColor(page, colorOf) ?? null
  const totals = arcanaPageTotals(page, statsOf(arcana))
  if (!pool.length) return null

  function write(next: ArcanaPiece[], color: ArcanaColor) {
    onChange(writeArcanaPage(next) || null)
    const full = arcanaRoom(next, colorOf, color) === 0
    setChosen((full && openArcanaColor(next, colorOf, color)) || color)
  }

  return (
    <div className="wiki-build-gems">
      <ArcanaTotals className="wiki-build-gem-totals" totals={totals} locale={locale} />
      <div className="wiki-build-gem-colors">
        {ARCANA_COLORS.map((color) => {
          const name = arcanaColorName(color, locale)
          const free = arcanaRoom(page, colorOf, color)
          const rows = arcanaRows(pool, { color, tier: String(tier), stats: [] }, locale)
          const countOf = (entry: WarehouseArcana) => page.find((piece) => piece.id === entry.code)?.count ?? 0
          const offering = wide || color === open
          const shown = arcanaChoices(rows, page, colorOf, color, (row) => row.entry.code).filter(
            (row) => offering || countOf(row.entry) > 0,
          )
          const clearLabel = text(`Bỏ hết ngọc ${name.toLowerCase()}`, `Remove all ${name.toLowerCase()} arcana`)
          return (
            <section key={color} data-color={color} aria-label={text(`Ngọc ${name}`, `${name} arcana`)}>
              <header>
                <h3>{name}</h3>
                {free > 0 && <small>{text(`còn ${free} ô`, `${free} free`)}</small>}
                {rows.some((row) => countOf(row.entry) > 0) && (
                  <WikiTip title={clearLabel}>
                    <button
                      type="button"
                      aria-label={clearLabel}
                      onClick={() => {
                        onChange(writeArcanaPage(clearArcanaColor(page, colorOf, color)) || null)
                        setChosen(color)
                      }}
                    >
                      <WikiIcon name="broom" size={16} />
                    </button>
                  </WikiTip>
                )}
              </header>
              <ul>
                {shown.map(({ entry }) => (
                  <Gem
                    key={entry.id}
                    entry={entry}
                    count={countOf(entry)}
                    free={free}
                    onFill={() => write(fillArcana(page, colorOf, entry.code), color)}
                    onCount={(change) =>
                      write(change > 0 ? addArcana(page, colorOf, entry.code) : removeArcana(page, entry.code), color)
                    }
                  />
                ))}
              </ul>
              {!offering && free > 0 && (
                <button type="button" className="wiki-build-gem-open" onClick={() => setChosen(color)}>
                  <WikiIcon name="plus" size={16} />
                  {text(`Chọn ngọc ${name.toLowerCase()}`, `Pick ${name.toLowerCase()} arcana`)}
                </button>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}
