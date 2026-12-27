import { useEffect, useRef, type ReactNode } from "react"
import { GameCurrencyIcon } from "@aov/ui/components/game-currency-icon"
import { formatGameNumber } from "@aov/ui/lib/game-number"
import { BUILD_PART_NAMES } from "@aov/ui/lib/hero-builds"
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import type { BuildQuery } from "../../../lib/build-address"
import { warehouseName, type WarehouseEntry, type WarehouseKind } from "../../../lib/warehouse-types"
import { ARCANA_COLORS } from "../use-item-catalog"
import { EmptyArtwork, WarehouseArtwork } from "../warehouse-artwork"
import { byColor, readArcanaPage } from "./arcana-page-model"
import { buildGold, readBuildSet, type BuildPart } from "./build-model"
import { BuildRemove } from "./build-remove"
import type { BuildCatalog } from "./use-build-catalog"
import "./build-board.css"

/** The id of the panel under the board, which every part of the board opens itself in. */
export const BUILD_PANEL_ID = "wiki-build-panel"

/** Brings the panel into view where it opens under the board, unless the reader is about there already. */
export function revealBuildPanel() {
  requestAnimationFrame(() => {
    const panel = document.getElementById(BUILD_PANEL_ID)
    if (!panel || panel.getBoundingClientRect().top < 240) return
    panel.scrollIntoView({ block: "start", behavior: "smooth" })
  })
}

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
      {name && <BuildRemove name={name} held={chosen} piece={pick} onRemove={onRemove} />}
    </li>
  )
}

/**
 * The build at a glance, as the game's loadout lays it out, and the way into each of its parts: the item slots
 * themselves, then enchantments, arcana and talent. A part opens under the board. The overview reads them all, so its way
 * in is not here among the parts but with what is about the whole build: the stats beside the board, or the head's tools.
 */
export function BuildBoard({
  top,
  query,
  items,
  part,
  slot,
  onPart,
  onSlot,
  onRemove,
  catalog,
}: {
  /** What stands over the parts, about the build as a whole. */
  top: ReactNode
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
  const set = readBuildSet(query.set, (code) => catalog.enchantment.has(code))
  const page = byColor(readArcanaPage(query.slots, catalog.arcana.arcana), catalog.arcana.arcana)
  const spell = query.spell ? catalog.spell.get(query.spell) : undefined
  const filled = items.filter(Boolean).length
  const gold = buildGold(items, (code) => catalog.item.get(code)?.content.price)

  // On a phone the slots stay pinned over the shop, and the shop's own bar pins right under them (build-shop-bar.css).
  const slots = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const box = slots.current
    const page = box?.closest<HTMLElement>(".wiki-build-bench")
    if (!box || !page) return
    const size = new ResizeObserver(() =>
      page.style.setProperty("--wiki-build-slots-height", `${Math.floor(box.offsetHeight)}px`),
    )
    size.observe(box, { box: "border-box" })
    return () => size.disconnect()
  }, [])

  const cell = (key: BuildPart, body: ReactNode) => (
    <button
      type="button"
      className="wiki-build-part"
      data-part={key}
      aria-pressed={part === key}
      aria-controls={BUILD_PANEL_ID}
      onClick={() => onPart(key)}
    >
      <span className="wiki-build-part-name">{text(...PART_NAMES[key])}</span>
      <span className="wiki-build-part-body">{body}</span>
    </button>
  )

  return (
    <div className="wiki-build-board" role="group" aria-label={text("Các phần của build", "Parts of the build")}>
      {top}
      <div ref={slots} className="wiki-build-board-items" data-open={part === "items" || undefined} data-under-header>
        <div className="wiki-build-board-head">
          <button
            type="button"
            className="wiki-build-part-name"
            aria-pressed={part === "items"}
            aria-controls={BUILD_PANEL_ID}
            onClick={() => onPart("items")}
          >
            {text(...PART_NAMES.items)}
            <small>
              {filled}/{items.length}
            </small>
          </button>
          {gold > 0 && (
            <span className="wiki-build-gold">
              <GameCurrencyIcon currency="gold" size={18} />
              {formatGameNumber(gold)}
              <span className="sr-only">{text(" vàng", " gold")}</span>
            </span>
          )}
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
          set.map((code, at) => (
            <Socket key={at} entry={code ? catalog.enchantment.get(code) : undefined} kind="enchantments" />
          )),
        )}
        {cell(
          "arcana",
          page.length
            ? page.map(({ id, count }) => {
                const entry = catalog.arcana.pool.find((arcana) => arcana.code === id)
                return (
                  entry && (
                    <span key={id} className="wiki-build-gem">
                      <Socket entry={entry} kind="arcana" />
                      <span className="sr-only">{warehouseName(entry, locale)}</span>
                      <small>×{count}</small>
                    </span>
                  )
                )
              })
            : ARCANA_COLORS.map((color) => <Socket key={color} entry={undefined} kind="arcana" />),
        )}
        {cell(
          "spell",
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
