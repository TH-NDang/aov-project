import {
  useLayoutEffect,
  useRef,
  useState,
  type DOMAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react"
import {
  closestCenter,
  DndContext,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type Modifier,
} from "@dnd-kit/core"
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { formatGameNumber } from "@aov/ui/lib/game-number"
import { WikiIcon } from "../../../components/wiki-icon"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { warehouseName } from "../../../lib/warehouse-types"
import { WarehouseArtwork } from "../warehouse-artwork"
import {
  addPathPart,
  boughtParts,
  dropPathPart,
  goesInto,
  movePathStep,
  pathCosts,
  readBuildPath,
  recipeUnits,
  removePathStep,
  writeBuildPath,
  type PathStep,
} from "./build-path"
import { PiecePeek, type PeekProps } from "../../../components/piece-peek"
import { ItemCard } from "./build-readings"
import type { BuildCatalog } from "./use-build-catalog"
import "./build-path-list.css"

/** One purchase as the list shows it. */
interface Purchase extends PathStep {
  /** Names the step apart from another of the same item, also after it moves. */
  key: string
  name: string
  cost: number
  /** For a part, the name of what it is built into next. */
  into: string | null
  /** The parts before it that it is built from. */
  from: string[]
}

type Peek = (piece: string, press?: () => void) => PeekProps

const upright: Modifier = ({ transform }) => ({ ...transform, x: 0 })

/** The purchases of a build in order, each with what it still costs. */
function usePurchases(items: readonly (string | null)[], value: string | null, catalog: BuildCatalog) {
  const { locale } = useWikiContext()
  const steps = readBuildPath(value, items, catalog.pathItem)
  const into = goesInto(steps, catalog.pathItem)
  const costs = pathCosts(steps, catalog.pathItem)
  const nameOf = (code: string) => {
    const entry = catalog.item.get(code)
    return entry ? warehouseName(entry, locale) : code
  }
  const purchases = steps.map((step, at): Purchase => {
    const part = step.slot === null
    const same = steps.slice(0, at).filter((other) => other.code === step.code && (other.slot === null) === part)
    return {
      ...step,
      key: `${part ? "part" : "item"}|${step.code}|${same.length}`,
      name: nameOf(step.code),
      cost: costs[at]!,
      into: part ? nameOf(steps[into[at]!]!.code) : null,
      from: steps.filter((_, from) => into[from] === at).map((from) => from.code),
    }
  })
  return { steps, purchases }
}

/** What a purchase is: its picture, its name, what it becomes or is built from, and the gold it still takes. */
function Face({ purchase, catalog, peek }: { purchase: Purchase; catalog: BuildCatalog; peek: Peek }) {
  const text = useWikiText()
  const entry = catalog.item.get(purchase.code)
  return (
    <>
      <button type="button" className="wiki-build-path-piece" {...peek(purchase.code)}>
        <span>{entry && <WarehouseArtwork entry={entry} kind="items" />}</span>
        <strong>{purchase.name}</strong>
        {purchase.into ? (
          <small>{text(`Lên ${purchase.into}`, `Becomes ${purchase.into}`)}</small>
        ) : (
          purchase.from.length > 0 && (
            <small>
              {text("Lên từ", "Built from")}
              {purchase.from.map((code, at) => {
                const part = catalog.item.get(code)
                return part && <WarehouseArtwork key={at} entry={part} kind="items" />
              })}
            </small>
          )
        )}
      </button>
      <span className="wiki-build-path-cost">
        {formatGameNumber(purchase.cost)}
        <span className="sr-only">{text(" vàng", " gold")}</span>
      </span>
    </>
  )
}

/** The parts of an item to buy by themselves before it, each unit of its recipe a button. */
function Parts({
  slot,
  code,
  steps,
  catalog,
  peek,
  onEdit,
}: {
  slot: number
  code: string
  steps: readonly PathStep[]
  catalog: BuildCatalog
  peek: Peek
  onEdit: (steps: PathStep[], pressed: HTMLElement) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const bought = boughtParts(steps, slot, catalog.pathItem)
  const units = recipeUnits(code, catalog.pathItem)
  return (
    <div className="wiki-build-path-parts">
      <span>{text("Mua trước", "Buy first")}</span>
      {units.map((part, at) => {
        const entry = catalog.item.get(part)
        if (!entry) return null
        const unit = units.slice(0, at).filter((other) => other === part).length
        const taken = unit < (bought.get(part) ?? 0)
        const change = taken ? dropPathPart : addPathPart
        const card = peek(part)
        return (
          <button
            key={`${part}|${unit}`}
            type="button"
            aria-pressed={taken}
            aria-label={warehouseName(entry, locale)}
            data-peek-side="top"
            {...card}
            onClick={({ currentTarget }: MouseEvent<HTMLElement>) =>
              onEdit(change(steps, slot, part, catalog.pathItem), currentTarget)
            }
          >
            <WarehouseArtwork entry={entry} kind="items" lit={taken} />
            {entry.content.price != null && formatGameNumber(entry.content.price)}
          </button>
        )
      })}
    </div>
  )
}

/** A purchase a reader drags to another place, by the whole line with a mouse and by its grip with a finger. */
function Line({
  purchase,
  onMove,
  end,
  under,
  children,
}: {
  purchase: Purchase
  onMove: (by: 1 | -1) => void
  /** What a press at the end of the line does. */
  end: ReactNode
  under?: ReactNode
  children: ReactNode
}) {
  const text = useWikiText()
  const { setNodeRef, setActivatorNodeRef, listeners, transform, transition, isDragging } = useSortable({
    id: purchase.key,
  })
  const { onTouchStart, ...mouse } = (listeners ?? {}) as DOMAttributes<HTMLElement>
  const label = text(`Đổi thứ tự ${purchase.name}`, `Move ${purchase.name}`)
  return (
    <li
      ref={setNodeRef}
      data-step={purchase.slot === null ? "part" : "item"}
      data-dragging={isDragging || undefined}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <div className="wiki-build-path-line" {...mouse}>
        {children}
        {end}
        <button
          ref={setActivatorNodeRef}
          type="button"
          className="wiki-build-path-grip"
          aria-label={label}
          aria-keyshortcuts="ArrowUp ArrowDown"
          onKeyDown={(event: KeyboardEvent) => {
            const by = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : null
            if (!by) return
            event.preventDefault()
            onMove(by)
          }}
          onTouchStart={onTouchStart}
        />
      </div>
      {under}
    </li>
  )
}

/**
 * The buying path of a build as a list of purchases from first to last: the items of the build, and between them the
 * parts bought by themselves, each where the player buys it, so that a part of one item may come before another item is
 * finished. With `onChange` a purchase is dragged to its place, an item opens the parts to buy before it, and a part is
 * taken off by its cross. Boots and the jungle item start with their steps, the other items whole.
 */
export function BuildPathList({
  items,
  value,
  catalog,
  onChange,
}: {
  items: readonly (string | null)[]
  /** The path as the address keeps it (`path=`); null for the usual one. */
  value: string | null
  catalog: BuildCatalog
  onChange?: (next: { items: (string | null)[]; path: string | null }) => void
}) {
  const text = useWikiText()
  const { steps, purchases } = usePurchases(items, value, catalog)
  const [open, setOpen] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { distance: 4 } }),
  )
  // A part joins the list above the button that asked for it, which stays under the pointer.
  const pressed = useRef<{ button: HTMLElement; top: number } | null>(null)
  useLayoutEffect(() => {
    if (pressed.current) window.scrollBy(0, pressed.current.button.getBoundingClientRect().top - pressed.current.top)
    pressed.current = null
  }, [value])

  function edit(next: PathStep[], button?: HTMLElement) {
    if (button) pressed.current = { button, top: button.getBoundingClientRect().top }
    onChange?.(writeBuildPath(next, items, catalog.pathItem))
  }
  function drop({ active, over }: DragEndEvent) {
    setDragging(false)
    const from = purchases.findIndex((step) => step.key === active.id)
    const to = purchases.findIndex((step) => step.key === over?.id)
    if (from >= 0 && to >= 0 && from !== to) edit(movePathStep(steps, from, to, catalog.pathItem))
  }

  /** Moves a purchase past its neighbour, or as far as it takes for an item whose own parts come along with it. */
  function step(from: number, by: 1 | -1) {
    for (let to = from + by; to >= 0 && to < steps.length; to += by) {
      const next = movePathStep(steps, from, to, catalog.pathItem)
      if (next.some(({ code, slot }, at) => code !== steps[at]?.code || slot !== steps[at].slot)) return edit(next)
    }
  }

  if (!purchases.length) return <p className="wiki-build-path-none">{text("Chưa có món nào.", "No items yet.")}</p>
  const line = (purchase: Purchase, at: number, peek: Peek) => {
    const face = <Face purchase={purchase} catalog={catalog} peek={peek} />
    if (!onChange)
      return (
        <li key={purchase.key} data-step={purchase.slot === null ? "part" : "item"}>
          <div className="wiki-build-path-line">{face}</div>
        </li>
      )
    const { slot, code, key, name } = purchase
    const shown = open === key
    const recipe = slot !== null && recipeUnits(code, catalog.pathItem).length > 0
    const first = text("Mua trước món ghép", "Buy parts first")
    return (
      <Line
        key={key}
        purchase={purchase}
        onMove={(by) => step(at, by)}
        end={
          slot === null ? (
            <button
              type="button"
              className="wiki-build-path-end"
              aria-label={text(`Bỏ bước mua ${name}`, `Remove ${name}`)}
              onClick={() => edit(removePathStep(steps, at, catalog.pathItem))}
            >
              <WikiIcon name="close" size={14} />
            </button>
          ) : recipe ? (
            <WikiTip title={first}>
              <button
                type="button"
                className="wiki-build-path-end"
                aria-expanded={shown}
                aria-label={`${name}: ${first}`}
                onClick={() => setOpen(shown ? null : key)}
              >
                <WikiIcon name="chevron" size={16} />
              </button>
            </WikiTip>
          ) : (
            <span />
          )
        }
        under={
          shown &&
          slot !== null && <Parts slot={slot} code={code} steps={steps} catalog={catalog} peek={peek} onEdit={edit} />
        }
      >
        {face}
      </Line>
    )
  }

  return (
    <PiecePeek
      card={(code) => {
        const entry = dragging ? undefined : catalog.item.get(code)
        return entry && <ItemCard entry={entry} />
      }}
    >
      {(peek) => {
        const list = (
          <ol
            className="wiki-build-path"
            data-fixed={onChange ? undefined : ""}
            aria-label={text("Lộ trình lên đồ", "Build path")}
          >
            {purchases.map((purchase, at) => line(purchase, at, peek))}
          </ol>
        )
        if (!onChange) return list
        return (
          <DndContext
            sensors={sensors}
            modifiers={[upright]}
            collisionDetection={closestCenter}
            onDragStart={() => setDragging(true)}
            onDragCancel={() => setDragging(false)}
            onDragEnd={drop}
          >
            <SortableContext items={purchases.map((step) => step.key)} strategy={verticalListSortingStrategy}>
              {list}
            </SortableContext>
          </DndContext>
        )
      }}
    </PiecePeek>
  )
}
