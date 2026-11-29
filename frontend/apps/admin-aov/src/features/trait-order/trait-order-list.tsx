import { useState } from "react"
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core"
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { ArrowDown, ArrowUp, GripVertical, Plus, X } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { cn } from "@aov/ui/lib/utils"
import type { PublicHero } from "@/lib/public-heroes"
import type { TraitOrderHero } from "./trait-order-api"
import { kitNumbers, moveTo, skillPlace, unplace } from "./trait-order-model"

interface ListProps {
  /** The heroes of the trait, as the board lists them. */
  heroes: readonly TraitOrderHero[]
  /** The ids of the placed heroes, strongest first, with the unsaved moves. */
  order: readonly string[]
  names: ReadonlyMap<string, PublicHero>
  canWrite: boolean
  onChange: (order: string[]) => void
}

/**
 * The heroes of one trait in two parts: the placed ones in the editor's order, which readers see as ranks, and the
 * ones waiting for a place, lined up as their kits suggest. On a wide screen a hero is dragged by its handle; on any
 * screen its place can be typed, nudged up or down, or taken away. A hero moved since the last save is marked.
 */
export function TraitOrderList({ heroes, order, names, canWrite, onChange }: ListProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const byId = new Map(heroes.map((hero) => [hero.id, hero] as const))
  const placed = order.map((id) => byId.get(id)).filter((hero): hero is TraitOrderHero => !!hero)
  const placedIds = new Set(order)
  const rest = heroes.filter((hero) => !placedIds.has(hero.id))
  const nameOf = (hero: TraitOrderHero) => names.get(hero.code)?.name ?? hero.code

  function dragEnd(event: DragEndEvent) {
    const to = event.over ? order.indexOf(String(event.over.id)) : -1
    if (to >= 0 && event.active.id !== event.over?.id) onChange(moveTo(order, String(event.active.id), to + 1))
  }

  if (!heroes.length) return <p className="type-meta py-6 text-center">Chưa tướng nào có đặc điểm này.</p>

  return (
    <div className="space-y-5">
      <section aria-label="Đã xếp" className="space-y-2">
        <h2 className="type-label">Đã xếp · {placed.length}</h2>
        {placed.length ? (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={dragEnd}>
            <SortableContext items={[...order]} strategy={verticalListSortingStrategy}>
              <ol className="divide-y rounded-xl border bg-card">
                {placed.map((hero, index) => (
                  <PlacedRow
                    key={hero.id}
                    hero={hero}
                    name={nameOf(hero)}
                    head={names.get(hero.code)?.head}
                    place={index + 1}
                    total={placed.length}
                    canWrite={canWrite}
                    onMove={(place) => onChange(moveTo(order, hero.id, place))}
                    onRemove={() => onChange(unplace(order, hero.id))}
                  />
                ))}
              </ol>
            </SortableContext>
          </DndContext>
        ) : (
          <p className="type-meta rounded-xl border border-dashed px-3 py-4 text-center">
            Chưa xếp tướng nào. Wiki hiện “–” thay cho hạng.
          </p>
        )}
      </section>

      {!!rest.length && (
        <section aria-label="Chờ xếp" className="space-y-2">
          <h2 className="type-label">Chờ xếp · {rest.length}</h2>
          <p className="type-meta">Xếp sẵn theo bộ kỹ năng: nhiều chiêu, có nội tại, khống chế lâu, hồi chiêu ngắn.</p>
          <ul className="divide-y rounded-xl border border-dashed bg-card/60">
            {rest.map((hero) => (
              <WaitingRow
                key={hero.id}
                hero={hero}
                name={nameOf(hero)}
                head={names.get(hero.code)?.head}
                next={placed.length + 1}
                canWrite={canWrite}
                onPlace={(place) => onChange(moveTo(order, hero.id, place))}
              />
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function PlacedRow({
  hero,
  name,
  head,
  place,
  total,
  canWrite,
  onMove,
  onRemove,
}: {
  hero: TraitOrderHero
  name: string
  head: string | undefined
  place: number
  total: number
  canWrite: boolean
  onMove: (place: number) => void
  onRemove: () => void
}) {
  const sortable = useSortable({ id: hero.id, disabled: !canWrite })
  const moved = hero.rank !== place
  return (
    <li
      ref={sortable.setNodeRef}
      style={{
        transform: CSS.Transform.toString(sortable.transform),
        transition: sortable.transition,
        position: "relative",
        zIndex: sortable.isDragging ? 1 : undefined,
      }}
      data-moved={moved || undefined}
      className={cn(
        "grid grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-x-1.5 px-1.5 py-2 min-[900px]:gap-x-2 min-[900px]:px-3",
        moved && "bg-(--aov-warning-soft)",
        sortable.isDragging && "shadow-lg",
      )}
    >
      <button
        type="button"
        ref={sortable.setActivatorNodeRef}
        {...sortable.attributes}
        {...sortable.listeners}
        aria-label={`Kéo ${name}`}
        disabled={!canWrite}
        className="grid h-10 w-7 shrink-0 touch-none cursor-grab place-items-center rounded-lg text-muted-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring active:cursor-grabbing disabled:invisible min-[900px]:size-9"
      >
        <GripVertical className="size-4" />
      </button>
      <PlaceInput name={name} value={place} max={total} disabled={!canWrite} onCommit={onMove} />
      <HeroLabel hero={hero} name={name} head={head} hint={moved && hero.rank ? `trước: #${hero.rank}` : undefined} />
      <div className="flex items-center">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Đưa ${name} lên`}
          disabled={!canWrite || place === 1}
          onClick={() => onMove(place - 1)}
        >
          <ArrowUp className="size-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Đưa ${name} xuống`}
          disabled={!canWrite || place === total}
          onClick={() => onMove(place + 1)}
        >
          <ArrowDown className="size-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Bỏ ${name} khỏi thứ tự`}
          disabled={!canWrite}
          onClick={onRemove}
        >
          <X className="size-4" />
        </Button>
      </div>
    </li>
  )
}

function WaitingRow({
  hero,
  name,
  head,
  next,
  canWrite,
  onPlace,
}: {
  hero: TraitOrderHero
  name: string
  head: string | undefined
  /** The place after the last placed hero. */
  next: number
  canWrite: boolean
  onPlace: (place: number) => void
}) {
  const removed = hero.rank != null
  return (
    <li
      data-moved={removed || undefined}
      className={cn(
        "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-1.5 px-1.5 py-2 min-[900px]:gap-x-2 min-[900px]:px-3",
        removed && "bg-(--aov-warning-soft)",
      )}
    >
      <PlaceInput name={name} value={null} max={next} disabled={!canWrite} onCommit={onPlace} />
      <HeroLabel hero={hero} name={name} head={head} hint={removed ? `trước: #${hero.rank}` : undefined} />
      <Button
        variant="outline"
        size="sm"
        aria-label={`Xếp ${name} vào vị trí ${next}`}
        disabled={!canWrite}
        onClick={() => onPlace(next)}
      >
        <Plus className="size-4" />#{next}
      </Button>
    </li>
  )
}

function HeroLabel({
  hero,
  name,
  head,
  hint,
}: {
  hero: TraitOrderHero
  name: string
  head: string | undefined
  hint: string | undefined
}) {
  return (
    <div className="flex min-w-0 items-center gap-2 min-[900px]:gap-2.5">
      {head ? (
        <img src={head} alt="" className="size-8 shrink-0 rounded-md object-cover min-[900px]:size-9" loading="lazy" />
      ) : (
        <span
          className="type-label grid size-8 shrink-0 place-items-center rounded-md bg-muted min-[900px]:size-9"
          aria-hidden
        >
          {name.charAt(0).toUpperCase()}
        </span>
      )}
      <div className="min-w-0">
        <p className="type-body truncate">{name}</p>
        <p className="type-meta flex flex-wrap items-center gap-x-1.5 gap-y-1">
          {hero.skills.map((skill) => (
            <span
              key={skill.key}
              className="inline-flex max-w-full items-baseline gap-1 rounded-md bg-muted px-1.5 py-0.5"
              title={`${skillPlace(skill)}${skill.name ? `: ${skill.name}` : ""}`}
            >
              <strong className="shrink-0 font-medium text-foreground">{skillPlace(skill)}</strong>
              {skill.name && <span className="truncate">{skill.name}</span>}
            </span>
          ))}
          {[...kitNumbers(hero), ...(hint ? [hint] : [])].map((part, index) => (
            <span key={part} className="whitespace-nowrap">
              {index > 0 && "· "}
              {part}
            </span>
          ))}
        </p>
      </div>
    </div>
  )
}

/**
 * The place as a number to type: Enter or leaving the field moves the hero there; Escape puts the number back. A
 * waiting hero shows an empty field.
 */
function PlaceInput({
  name,
  value,
  max,
  disabled,
  onCommit,
  className,
}: {
  name: string
  value: number | null
  max: number
  disabled: boolean
  onCommit: (place: number) => void
  className?: string
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const shown = draft ?? (value == null ? "" : String(value))

  function commit() {
    const place = Number(draft)
    setDraft(null)
    if (draft != null && draft.trim() !== "" && Number.isFinite(place) && place >= 1 && place !== value) onCommit(place)
  }

  return (
    <Input
      type="text"
      inputMode="numeric"
      aria-label={value == null ? `Xếp ${name} vào vị trí` : `Vị trí của ${name}`}
      placeholder={value == null ? "#" : undefined}
      title={`Gõ vị trí từ 1 đến ${max} rồi bấm Enter`}
      disabled={disabled}
      value={shown}
      onChange={(event) => setDraft(event.target.value.replace(/[^\d]/g, ""))}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault()
          commit()
        } else if (event.key === "Escape") {
          setDraft(null)
        }
      }}
      className={cn(
        "type-label w-10 shrink-0 px-1 text-center tabular-nums min-[900px]:w-12 disabled:border-transparent disabled:opacity-100 disabled:shadow-none",
        className,
      )}
    />
  )
}
