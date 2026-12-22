import { useRef, type ReactNode } from "react"
import { GameCurrencyIcon } from "@aov/ui/components/game-currency-icon"
import { ARCANA_PAGE_SLOTS, arcanaPlaced } from "@aov/ui/lib/arcana-page"
import { formatGameNumber } from "@aov/ui/lib/game-number"
import { BUILD_PART_NAMES } from "@aov/ui/lib/hero-builds"
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import type { BuildQuery } from "../../../lib/build-address"
import { warehouseName, type WarehouseEntry, type WarehouseKind } from "../../../lib/warehouse-types"
import { ARCANA_COLORS } from "../use-item-catalog"
import { EmptyArtwork, WarehouseArtwork } from "../warehouse-artwork"
import { ArcanaColorArt, arcanaColorName } from "../warehouse-parts"
import { colorsOf, readArcanaPage } from "./arcana-page-model"
import { buildGold, type BuildPart } from "./build-model"
import type { BuildCatalog } from "./use-build-catalog"
import "./build-board.css"

/** The id of the panel under the board, which every part of the board opens itself in. */
export const BUILD_PANEL_ID = "wiki-build-panel"

export const PART_NAMES: Record<BuildPart, readonly [string, string]> = {
  items: ["Trang bị", "Items"],
  enchantments: BUILD_PART_NAMES.enchantments,
  arcana: ["Bảng ngọc", "Arcana"],
  spell: BUILD_PART_NAMES.spell,
  overview: ["Tổng quan", "Overview"],
}

function Socket({ entry, kind }: { entry: WarehouseEntry | undefined; kind: WarehouseKind }) {
  return (
    <span className="wiki-build-socket">
      {entry ? <WarehouseArtwork entry={entry} kind={kind} /> : <EmptyArtwork kind={kind} />}
    </span>
  )
}

/** One item slot: the socket picks the slot for the shop under the board, the cross on its corner empties it. */
function ItemSlot({
  at,
  entry,
  chosen,
  onPick,
  onRemove,
}: {
  at: number
  entry: WarehouseEntry | undefined
  chosen: boolean
  onPick: () => void
  onRemove: () => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const pick = useRef<HTMLButtonElement>(null)
  const name = entry && warehouseName(entry, locale)
  const held = name ?? text("trống", "empty")
  return (
    <li className="wiki-build-slot" data-chosen={chosen || undefined}>
      <WikiTip title={name ?? text("Lắp đồ vào ô này", "Add an item here")}>
        <button
          ref={pick}
          type="button"
          className="wiki-build-slot-pick"
          aria-pressed={chosen}
          aria-label={text(`Ô ${at + 1}: ${held}`, `Slot ${at + 1}: ${held}`)}
          onClick={onPick}
          onKeyDown={(event) => {
            if ((event.key === "Delete" || event.key === "Backspace") && entry) onRemove()
          }}
        >
          {entry ? (
            <WarehouseArtwork entry={entry} kind="items" lit={chosen} />
          ) : (
            <EmptyArtwork kind="items" lit={chosen} mark={<WikiIcon name="plus" size={18} />} />
          )}
        </button>
      </WikiTip>
      {entry && (
        <button
          type="button"
          className="wiki-build-slot-remove"
          aria-label={text(`Bỏ ${name}`, `Remove ${name}`)}
          onClick={(event) => {
            // The cross goes with the item, so a key press on it hands the focus to the slot.
            if (event.detail === 0) pick.current?.focus()
            onRemove()
          }}
        >
          <WikiIcon name="close" size={12} />
        </button>
      )}
    </li>
  )
}

/**
 * The build at a glance, as the game's loadout lays it out, and the way into each of its parts: the item slots
 * themselves, then enchantments, arcana and talent. A part opens under the board. The overview reads them all, so its way
 * in stands at the head of the board, not among the parts.
 */
export function BuildBoard({
  query,
  items,
  part,
  slot,
  onPart,
  onSlot,
  onRemove,
  catalog,
}: {
  query: BuildQuery
  items: readonly (string | null)[]
  part: BuildPart
  /** The item slot the shop fills. */
  slot: number
  onPart: (part: BuildPart) => void
  onSlot: (slot: number) => void
  onRemove: (slot: number) => void
  catalog: BuildCatalog
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const set = (query.set ?? "").split(",").map((code) => catalog.enchantment.get(code))
  const hasSet = set.length === 5 && set.every(Boolean)
  const page = readArcanaPage(query.slots, catalog.arcana.arcana)
  const colorOf = colorsOf(catalog.arcana.arcana)
  const spell = query.spell ? catalog.spell.get(query.spell) : undefined
  const filled = items.filter(Boolean).length
  const placed = page.reduce((total, piece) => total + piece.count, 0)
  const gold = buildGold(items, (code) => catalog.item.get(code)?.content.price)

  const label = (key: BuildPart, tally?: string) => (
    <>
      {text(...PART_NAMES[key])}
      {tally && <small>{tally}</small>}
    </>
  )
  const cell = (key: BuildPart, tally: string | undefined, body: ReactNode) => (
    <button
      type="button"
      className="wiki-build-part"
      data-part={key}
      aria-pressed={part === key}
      aria-controls={BUILD_PANEL_ID}
      onClick={() => onPart(key)}
    >
      <span className="wiki-build-part-name">{label(key, tally)}</span>
      <span className="wiki-build-part-body">{body}</span>
    </button>
  )

  return (
    <div className="wiki-build-board" role="group" aria-label={text("Các phần của build", "Parts of the build")}>
      <div className="wiki-build-board-items" data-open={part === "items" || undefined} data-under-header>
        <div className="wiki-build-board-head">
          <button
            type="button"
            className="wiki-build-part-name"
            aria-pressed={part === "items"}
            aria-controls={BUILD_PANEL_ID}
            onClick={() => onPart("items")}
          >
            {label("items", `${filled}/${items.length}`)}
          </button>
          {gold > 0 && (
            <span className="wiki-build-gold">
              <GameCurrencyIcon currency="gold" size={18} />
              {formatGameNumber(gold)}
              <span className="sr-only">{text(" vàng", " gold")}</span>
            </span>
          )}
          <button
            type="button"
            className="wiki-build-whole"
            aria-pressed={part === "overview"}
            aria-controls={BUILD_PANEL_ID}
            onClick={() => onPart("overview")}
          >
            {text(...PART_NAMES.overview)}
          </button>
        </div>
        <ol className="wiki-build-slots" aria-label={text("Sáu ô đồ", "Six item slots")}>
          {items.map((code, at) => (
            <ItemSlot
              key={at}
              at={at}
              entry={code ? catalog.item.get(code) : undefined}
              chosen={part === "items" && slot === at}
              onPick={() => onSlot(at)}
              onRemove={() => onRemove(at)}
            />
          ))}
        </ol>
      </div>
      <div className="wiki-build-board-rest">
        {cell(
          "enchantments",
          undefined,
          [0, 1, 2, 3, 4].map((at) => <Socket key={at} entry={hasSet ? set[at] : undefined} kind="enchantments" />),
        )}
        {cell(
          "arcana",
          `${placed}/${ARCANA_PAGE_SLOTS * ARCANA_COLORS.length}`,
          ARCANA_COLORS.map((color) => (
            <span key={color} className="wiki-build-gem">
              <ArcanaColorArt color={color} />
              <span className="sr-only">{arcanaColorName(color, locale)}</span>
              {arcanaPlaced(page, colorOf, color)}
            </span>
          )),
        )}
        {cell(
          "spell",
          undefined,
          <>
            <Socket entry={spell} kind="spells" />
            <span className="wiki-build-part-word">
              {spell ? warehouseName(spell, locale) : text("Chưa chọn", "None")}
            </span>
          </>,
        )}
      </div>
    </div>
  )
}
