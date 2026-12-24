import { Fragment, type ReactNode } from "react"
import {
  closestCenter,
  DndContext,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core"
import { rectSortingStrategy, SortableContext, useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/public-overlay"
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
  movePathStep,
  pathCosts,
  pathGoals,
  readBuildPath,
  recipeUnits,
  removePathStep,
  writeBuildPath,
  type PathStep,
} from "./build-path"
import type { BuildCatalog } from "./use-build-catalog"
import "./build-path-strip.css"

/** A step as the strip shows it. */
interface ShownStep extends PathStep {
  /** Names the step apart from another of the same item, also after it moves. */
  key: string
  name: string
  cost: number
}

/** Room the cards keep from the window's edges, the header among them. */
const CLEAR = { top: 68, right: 12, bottom: 12, left: 12 }

type Edit = (steps: PathStep[]) => void

/** The picture of a step with what it still costs under it. */
function StepFace({ step, catalog }: { step: ShownStep; catalog: BuildCatalog }) {
  const entry = catalog.item.get(step.code)
  return (
    <>
      {entry && <WarehouseArtwork entry={entry} kind="items" />}
      <span className="wiki-build-step-cost">{formatGameNumber(step.cost)}</span>
    </>
  )
}

/** The parts of an item to buy by themselves before it, each unit a button. */
function Parts({
  slot,
  code,
  steps,
  catalog,
  onEdit,
}: {
  slot: number
  code: string
  steps: readonly PathStep[]
  catalog: BuildCatalog
  onEdit: Edit
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const bought = boughtParts(steps, slot, catalog.pathItem)
  const units = recipeUnits(code, catalog.pathItem).map((part, at, all) => ({
    part,
    unit: all.slice(0, at).filter((other) => other === part).length,
  }))
  return (
    <ul className="wiki-build-step-parts">
      {units.map(({ part, unit }) => {
        const entry = catalog.item.get(part)
        if (!entry) return null
        const taken = unit < (bought.get(part) ?? 0)
        return (
          <li key={`${part}|${unit}`}>
            <button
              type="button"
              aria-pressed={taken}
              onClick={() =>
                onEdit(
                  taken
                    ? dropPathPart(steps, slot, part, catalog.pathItem)
                    : addPathPart(steps, slot, part, catalog.pathItem),
                )
              }
            >
              <WarehouseArtwork entry={entry} kind="items" lit={taken} />
              <span>{warehouseName(entry, locale)}</span>
              {entry.content.price != null && <small>{formatGameNumber(entry.content.price)}</small>}
              <span className="sr-only">{text(", mua trước", ", buy first")}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** One step a reader can drag to another place, or press to move it and to choose what is bought before it. */
function EditableStep({
  step,
  at,
  steps,
  goal,
  catalog,
  onEdit,
}: {
  step: ShownStep
  at: number
  steps: readonly PathStep[]
  /** The name of the item a part goes into. */
  goal: string | undefined
  catalog: BuildCatalog
  onEdit: Edit
}) {
  const text = useWikiText()
  const { setNodeRef, listeners, transform, transition, isDragging } = useSortable({ id: step.key })
  const move = (to: number) => movePathStep(steps, at, to, catalog.pathItem)
  /** A move is offered only where it changes the path: a part cannot pass the item it goes into. */
  const moves = (to: number) => to >= 0 && to < steps.length && move(to).some((other, index) => other !== steps[index])
  return (
    <li
      ref={setNodeRef}
      className="wiki-build-step"
      data-part={step.slot === null || undefined}
      data-dragging={isDragging || undefined}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <Popover>
        <WikiTip title={step.name} disabled={isDragging}>
          <PopoverTrigger
            className="wiki-build-step-main"
            aria-label={text(
              `Bước ${at + 1}: ${step.name}, ${formatGameNumber(step.cost)} vàng`,
              `Step ${at + 1}: ${step.name}, ${formatGameNumber(step.cost)} gold`,
            )}
            {...listeners}
          >
            <StepFace step={step} catalog={catalog} />
          </PopoverTrigger>
        </WikiTip>
        <PopoverContent
          className="wiki-build-step-card"
          drawerTitle={step.name}
          sideOffset={8}
          collisionPadding={CLEAR}
        >
          <div className="wiki-build-step-body">
            <div className="wiki-build-step-head">
              <strong>{step.name}</strong>
              {goal && <span>{text(`Ghép vào ${goal}`, `Goes into ${goal}`)}</span>}
            </div>
            {step.slot !== null && recipeUnits(step.code, catalog.pathItem).length > 0 && (
              <section>
                <h4>{text("Mua trước món ghép", "Buy parts first")}</h4>
                <Parts slot={step.slot} code={step.code} steps={steps} catalog={catalog} onEdit={onEdit} />
              </section>
            )}
            <div className="wiki-build-step-moves">
              <button type="button" disabled={!moves(at - 1)} onClick={() => onEdit(move(at - 1))}>
                <WikiIcon name="chevron" size={16} />
                {text("Sớm hơn", "Earlier")}
              </button>
              <button type="button" disabled={!moves(at + 1)} onClick={() => onEdit(move(at + 1))}>
                {text("Muộn hơn", "Later")}
                <WikiIcon name="chevron" size={16} />
              </button>
              {step.slot === null && (
                <button type="button" onClick={() => onEdit(removePathStep(steps, at, catalog.pathItem))}>
                  <WikiIcon name="close" size={14} />
                  {text("Bỏ bước này", "Drop this step")}
                </button>
              )}
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </li>
  )
}

/**
 * The buying path of a build as a strip of pictures in order, each with the gold it still costs: the items of the build
 * large, the parts bought by themselves on the way to one of them small. With `onChange` a reader arranges it: a step is
 * dragged to its place (held first on a touch screen), a press on it moves it or picks what is bought before it, and the
 * plus lists the parts of every item. Boots and the jungle item start with their steps, the other items without.
 */
export function BuildPathStrip({
  items,
  value,
  catalog,
  onChange,
  end,
}: {
  items: readonly (string | null)[]
  /** The path as the address keeps it (`path=`); null for the usual one. */
  value: string | null
  catalog: BuildCatalog
  onChange?: (next: { items: (string | null)[]; path: string | null }) => void
  /** What the head says at its end. */
  end?: ReactNode
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
  )
  const { pathItem } = catalog
  const steps = readBuildPath(value, items, pathItem)
  const goals = pathGoals(steps, pathItem)
  const costs = pathCosts(steps, pathItem)
  const nameOf = (code: string) => {
    const entry = catalog.item.get(code)
    return entry ? warehouseName(entry, locale) : code
  }
  const shown = steps.map((step, at): ShownStep => {
    const same = steps
      .slice(0, at)
      .filter((other) => other.code === step.code && (other.slot === null) === (step.slot === null))
    return {
      ...step,
      key: `${step.slot === null ? "part" : "item"}|${step.code}|${same.length}`,
      name: nameOf(step.code),
      cost: costs[at]!,
    }
  })
  const title = text("Lộ trình lên đồ", "Build path")
  const edit: Edit = (next) => onChange?.(writeBuildPath(next, items, pathItem))

  function drop({ active, over }: DragEndEvent) {
    const from = shown.findIndex((step) => step.key === active.id)
    const to = shown.findIndex((step) => step.key === over?.id)
    if (from >= 0 && to >= 0 && from !== to) edit(movePathStep(steps, from, to, pathItem))
  }

  const finished = steps.filter((step) => step.slot !== null)
  return (
    <section className="wiki-build-path" aria-label={title}>
      <header>
        <h3>{title}</h3>
        {end}
        {onChange && value !== null && (
          <button type="button" onClick={() => onChange({ items: [...items], path: null })}>
            <WikiIcon name="reset" size={14} />
            {text("Mặc định", "Usual")}
          </button>
        )}
        {onChange && finished.length > 0 && (
          <Popover>
            <PopoverTrigger>
              <WikiIcon name="plus" size={14} />
              {text("Món ghép", "Parts")}
            </PopoverTrigger>
            <PopoverContent
              className="wiki-build-step-card wiki-build-step-all"
              drawerTitle={text("Mua trước món ghép", "Buy parts first")}
              align="end"
              sideOffset={8}
              collisionPadding={CLEAR}
            >
              <div className="wiki-build-step-body">
                {finished.map(
                  ({ code, slot }) =>
                    recipeUnits(code, pathItem).length > 0 && (
                      <section key={slot}>
                        <h4>{nameOf(code)}</h4>
                        <Parts slot={slot!} code={code} steps={steps} catalog={catalog} onEdit={edit} />
                      </section>
                    ),
                )}
              </div>
            </PopoverContent>
          </Popover>
        )}
      </header>
      {!shown.length ? (
        <p>{text("Chưa có món nào.", "No items yet.")}</p>
      ) : onChange ? (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={drop}>
          <SortableContext items={shown.map((step) => step.key)} strategy={rectSortingStrategy}>
            <ol>
              {shown.map((step, at) => (
                <EditableStep
                  key={step.key}
                  step={step}
                  at={at}
                  steps={steps}
                  goal={step.slot === null ? nameOf(steps[goals[at]!]!.code) : undefined}
                  catalog={catalog}
                  onEdit={edit}
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      ) : (
        <ol>
          {shown.map((step) => (
            <Fragment key={step.key}>
              <li className="wiki-build-step" data-part={step.slot === null || undefined}>
                <WikiTip title={step.name}>
                  <span className="wiki-build-step-main" role="img" aria-label={step.name}>
                    <StepFace step={step} catalog={catalog} />
                  </span>
                </WikiTip>
              </li>
            </Fragment>
          ))}
        </ol>
      )}
    </section>
  )
}
