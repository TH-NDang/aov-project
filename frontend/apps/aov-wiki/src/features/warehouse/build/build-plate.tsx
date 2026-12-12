import { useRef, type KeyboardEvent, type ReactNode } from "react"
import { BUILD_PART_NAMES } from "@aov/ui/lib/hero-builds"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import type { BuildQuery } from "../../../lib/build-address"
import { warehouseName, type WarehouseEntry, type WarehouseKind } from "../../../lib/warehouse-types"
import { ARCANA_COLORS } from "../use-item-catalog"
import { EmptyArtwork, WarehouseArtwork } from "../warehouse-artwork"
import { ArcanaColorArt, arcanaColorName } from "../warehouse-parts"
import { ARCANA_PAGE_SLOTS, arcanaPlaced } from "@aov/ui/lib/arcana-page"
import { colorsOf, readArcanaPage } from "./arcana-page-model"
import { BUILD_PARTS, type BuildPart } from "./build-model"
import type { BuildCatalog } from "./use-build-catalog"
import "./build-plate.css"

/** The id of a part's tab, which names the panel under the board. */
export const buildTabId = (part: BuildPart) => `wiki-build-tab-${part}`
export const BUILD_PANEL_ID = "wiki-build-panel"

const PART_NAMES: Record<BuildPart, readonly [string, string]> = {
  items: ["Trang bị", "Items"],
  enchantments: BUILD_PART_NAMES.enchantments,
  arcana: ["Bảng ngọc", "Arcana"],
  spell: BUILD_PART_NAMES.spell,
}

function Slot({ entry, kind }: { entry: WarehouseEntry | undefined; kind: WarehouseKind }) {
  return (
    <span className="wiki-build-plate-slot">
      {entry ? <WarehouseArtwork entry={entry} kind={kind} /> : <EmptyArtwork kind={kind} />}
    </span>
  )
}

/**
 * The build at a glance, as the game's loadout lays it out: items, enchantments, arcana and talent side by side. Each
 * part is the tab of its own editor, which opens under the board.
 */
export function BuildPlate({
  query,
  items,
  part,
  onPart,
  catalog,
}: {
  query: BuildQuery
  items: readonly (string | null)[]
  part: BuildPart
  onPart: (part: BuildPart) => void
  catalog: BuildCatalog
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const tabs = useRef<Record<string, HTMLButtonElement | null>>({})
  const set = (query.set ?? "").split(",").map((code) => catalog.enchantment.get(code))
  const hasSet = set.length === 5 && set.every(Boolean)
  const page = readArcanaPage(query.slots, catalog.arcana.arcana)
  const colorOf = colorsOf(catalog.arcana.arcana)
  const spell = query.spell ? catalog.spell.get(query.spell) : undefined
  const filled = items.filter(Boolean).length
  const placed = page.reduce((total, piece) => total + piece.count, 0)

  // Arrow keys move between the parts, as between the tabs of any tab list.
  function step(event: KeyboardEvent<HTMLButtonElement>) {
    const moves: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }
    const move = moves[event.key]
    if (!move) return
    event.preventDefault()
    const next = BUILD_PARTS[(BUILD_PARTS.indexOf(part) + move + BUILD_PARTS.length) % BUILD_PARTS.length]!
    onPart(next)
    tabs.current[next]?.focus()
  }

  const tab = (key: BuildPart, tally: string | null, body: ReactNode) => (
    <button
      key={key}
      ref={(element) => {
        tabs.current[key] = element
      }}
      type="button"
      role="tab"
      id={buildTabId(key)}
      className="wiki-build-plate-part"
      data-part={key}
      aria-selected={part === key}
      aria-controls={BUILD_PANEL_ID}
      tabIndex={part === key ? 0 : -1}
      onClick={() => onPart(key)}
      onKeyDown={step}
    >
      <span className="wiki-build-plate-label">
        {text(...PART_NAMES[key])}
        {tally && <small>{tally}</small>}
      </span>
      <span className="wiki-build-plate-body">{body}</span>
    </button>
  )

  return (
    <div className="wiki-build-plate" role="tablist" aria-label={text("Các phần của build", "Parts of the build")}>
      {tab(
        "items",
        `${filled}/${items.length}`,
        items.map((code, at) => <Slot key={at} entry={code ? catalog.item.get(code) : undefined} kind="items" />),
      )}
      {tab(
        "enchantments",
        null,
        <>
          {[0, 1, 2, 3, 4].map((at) => (
            <Slot key={at} entry={hasSet ? set[at] : undefined} kind="enchantments" />
          ))}
        </>,
      )}
      {tab(
        "arcana",
        `${placed}/${ARCANA_PAGE_SLOTS * ARCANA_COLORS.length}`,
        ARCANA_COLORS.map((color) => (
          <span
            key={color}
            className="wiki-build-plate-gem"
            data-color={color}
            aria-label={`${arcanaColorName(color, locale)} ${arcanaPlaced(page, colorOf, color)}`}
          >
            <ArcanaColorArt color={color} />
            {arcanaPlaced(page, colorOf, color)}
          </span>
        )),
      )}
      {tab(
        "spell",
        null,
        <>
          <Slot entry={spell} kind="spells" />
          <span className="wiki-build-plate-spell">
            {spell ? warehouseName(spell, locale) : text("Chưa chọn", "None")}
          </span>
        </>,
      )}
    </div>
  )
}
