import { useEffect } from "react"
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type Modifier,
} from "@dnd-kit/core"
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { EyeOff, GripVertical, ImageIcon, PencilLine } from "lucide-react"
import { Link, useSearchParams } from "react-router"
import { EmptyState } from "@/components/query-state"
import { Segmented } from "@/components/segmented"
import { useListSteps } from "@/hooks/use-list-steps"
import { useSearchParam } from "@/hooks/use-search-param"
import type { AdminSummary, ModeGroup } from "./game-mode-api"
import "./mode-list.css"

const GROUPS: readonly (readonly [ModeGroup | null, string])[] = [
  ["PVP", "PVP"],
  ["ENTERTAINMENT", "Giải trí"],
  [null, "Chưa chọn nhóm"],
]

const LACKS = {
  art: ["Thiếu ảnh", (mode: AdminSummary) => !mode.art],
  draft: ["Bản nháp", (mode: AdminSummary) => !!mode.draft],
} as const
type Lack = keyof typeof LACKS

/** A row only moves up and down. */
const upright: Modifier = ({ transform }) => ({ ...transform, x: 0 })

/** The modes in the order readers get them, group by group. Whoever may publish drags a row to its new place. */
export function ModeList({
  modes,
  current,
  beside,
  onPlace,
}: {
  modes: AdminSummary[]
  /** The mode being read. */
  current?: string
  /** The mode stands next to the list, so moving along the list opens each one in passing. */
  beside: boolean
  /** Takes the modes of a group in their new order; none for someone who may not change it. */
  onPlace?: (ids: string[]) => void
}) {
  const [show, setShow] = useSearchParam("show")
  const { list, step, linkOf } = useListSteps<HTMLDivElement>(beside && !!current)
  // The open mode stays in sight, also when a link opened it or the list was narrowed around it.
  useEffect(() => {
    if (current) linkOf(current)?.scrollIntoView?.({ block: "nearest" })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `linkOf` only reads the list as it stands.
  }, [current])

  const lacking = (Object.keys(LACKS) as Lack[]).map((key) => [key, modes.filter(LACKS[key][1])] as const)
  const shown = lacking.find(([key]) => key === show)?.[1] ?? modes
  return (
    <>
      <div className="gml-lead">
        <Segmented
          label="Chế độ nào"
          value={shown === modes ? "" : show}
          options={[
            ["", `Tất cả ${modes.length}`],
            ...lacking.flatMap(([key, { length }]) =>
              length || key === show ? [[key as string, `${LACKS[key][0]} ${length}`] as const] : [],
            ),
          ]}
          onChange={setShow}
        />
      </div>
      {!shown.length && <EmptyState className="gml-state">Không còn chế độ nào</EmptyState>}
      <div
        ref={list}
        className="gml-groups"
        // On the grip the arrow keys move the row that is held.
        onKeyDown={(event) => !(event.target as Element).closest(".gml-grip") && step(event)}
      >
        {GROUPS.map(([group, title]) => {
          const rows = shown.filter((mode) => mode.group === group)
          return (
            rows.length > 0 && (
              <section key={title} aria-label={title}>
                <h2 className="gml-title type-meta">
                  {title} <span>{rows.length}</span>
                </h2>
                <Rows
                  rows={rows}
                  current={current}
                  beside={beside}
                  onMove={
                    onPlace &&
                    ((moved, onto) => {
                      // The places are the whole group's, also while the list shows only some of it.
                      const ids = modes.filter((mode) => mode.group === group).map((mode) => mode.id)
                      onPlace(arrayMove(ids, ids.indexOf(moved), ids.indexOf(onto)))
                    })
                  }
                />
              </section>
            )
          )
        })}
      </div>
    </>
  )
}

function Rows({
  rows,
  current,
  beside,
  onMove,
}: {
  rows: AdminSummary[]
  current?: string
  beside: boolean
  onMove?: (moved: string, onto: string) => void
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const nameOf = (id: string | number) => rows.find((row) => row.id === id)?.name ?? ""
  const placeOf = (id: string | number) => rows.findIndex((row) => row.id === id) + 1
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Đang dời ${nameOf(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${nameOf(active.id)} ở vị trí ${placeOf(over.id)}/${rows.length}.` : undefined,
    onDragEnd: ({ active, over }) => `Đã đặt ${nameOf(active.id)} ở vị trí ${placeOf(over?.id ?? active.id)}.`,
    onDragCancel: ({ active }) => `${nameOf(active.id)} giữ chỗ cũ.`,
  }
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[upright]}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable: "Nhấn phím cách để nhấc, mũi tên lên xuống để dời, phím cách để đặt, Esc để thôi.",
        },
      }}
      onDragEnd={({ active, over }) => {
        if (over && over.id !== active.id) onMove?.(String(active.id), String(over.id))
      }}
    >
      <SortableContext items={rows.map((row) => row.id)} strategy={verticalListSortingStrategy}>
        <ul>
          {rows.map((mode) => (
            <Row key={mode.id} mode={mode} open={mode.id === current} beside={beside} movable={!!onMove} />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  )
}

function Row({
  mode,
  open,
  beside,
  movable,
}: {
  mode: AdminSummary
  open: boolean
  beside: boolean
  movable: boolean
}) {
  const [params] = useSearchParams()
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({
    id: mode.id,
    disabled: !movable,
  })
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className="gml-row"
      data-open={open || undefined}
      data-dragging={isDragging || undefined}
    >
      {movable && (
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`Dời ${mode.name}`}
          title="Kéo để đổi thứ tự"
          className="gml-grip"
        >
          <GripVertical aria-hidden />
        </button>
      )}
      <Link
        to={{ pathname: `/game-modes/${mode.id}`, search: params.toString() }}
        replace={beside}
        state={{ fromList: !beside }}
        data-entry={mode.id}
        aria-current={open ? "page" : undefined}
        className="gml-link"
        draggable={false}
      >
        <span className="gml-art">
          {mode.art ? <img src={mode.art.url} alt="" loading="lazy" draggable={false} /> : <ImageIcon aria-hidden />}
        </span>
        <span className="type-label min-w-0 flex-1 truncate">{mode.name}</span>
        {!mode.published ? (
          <Mark icon={EyeOff} label="Chưa có trên Wiki" />
        ) : (
          mode.draft && <Mark icon={PencilLine} label="Có bản nháp" />
        )}
      </Link>
    </li>
  )
}

function Mark({ icon: Icon, label }: { icon: typeof EyeOff; label: string }) {
  return (
    <Icon role="img" aria-label={label} className="size-4 shrink-0 text-muted-foreground">
      <title>{label}</title>
    </Icon>
  )
}
