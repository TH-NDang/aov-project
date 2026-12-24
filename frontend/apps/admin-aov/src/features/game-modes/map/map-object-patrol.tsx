import { useState } from "react"
import { Route, Trash2 } from "lucide-react"
import type { MapContent, MapObject, MapPatrol, PatrolStep } from "@aov/ui/lib/battle-map"
import { Button } from "@aov/ui/components/button"
import { Checkbox } from "@aov/ui/components/checkbox"
import { MapCanvas } from "./map-canvas"
import { TimingFields } from "./map-object-texts"

/** The way a monster and its forms walk from a time of the match on, drawn point by point from where they come out. */
export function ObjectPatrol({
  content,
  object,
  background,
  onChange,
}: {
  content: MapContent
  object: MapObject
  background?: string
  onChange: (object: MapObject) => void
}) {
  const [point, setPoint] = useState<number | null>(null)
  const { patrol } = object
  if (!patrol)
    return (
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="justify-self-start"
        onClick={() => onChange({ ...object, patrol: { seconds: 1200, note: null, path: [] } })}
      >
        <Route /> Thêm đường đi tuần
      </Button>
    )
  /** Nothing leaps to the start, whatever point it was before. */
  const started = ([first, ...rest]: PatrolStep[]) => (first ? [{ x: first.x, y: first.y }, ...rest] : [])
  const update = (changes: Partial<MapPatrol>) => onChange({ ...object, patrol: { ...patrol, ...changes } })
  const { path } = patrol
  return (
    <div className="grid gap-3">
      <TimingFields
        title="Bắt đầu đi tuần"
        timing={patrol}
        onChange={(timing) => update({ seconds: timing?.seconds ?? 0, note: timing?.note ?? null })}
      />
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)]">
        <MapCanvas
          label={`Đường đi tuần của ${object.name || "đối tượng"}`}
          content={content}
          background={background}
          shape="route"
          points={path.map((row, index) => ({ ...row, id: String(index), mark: String(index + 1) }))}
          selected={point == null ? null : String(point)}
          onSelect={(id) => setPoint(Number(id))}
          onMove={(id, next) =>
            update({ path: path.map((row, index) => (index === Number(id) ? { ...row, x: next.x, y: next.y } : row)) })
          }
          onAdd={(next) => {
            update({ path: [...path, next] })
            setPoint(path.length)
          }}
        />
        <div className="grid content-start gap-2">
          <p className={`type-body ${path.length < 2 ? "text-(--aov-warning)" : ""}`}>
            {path.length < 2 ? "Chạm vào bản đồ để vẽ, cần ít nhất 2 điểm." : `${path.length} điểm trên đường đi`}
          </p>
          {!!point && path[point] && (
            <label className="type-body flex items-center gap-2">
              <Checkbox
                checked={!!path[point].leap}
                onCheckedChange={(leap) =>
                  update({
                    path: path.map((row, index) =>
                      index === point ? { x: row.x, y: row.y, ...(leap && { leap: true }) } : row,
                    ),
                  })
                }
              />
              Nhảy tới điểm {point + 1} qua cổng, không đi bộ
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={point == null}
              onClick={() => {
                update({ path: started(path.filter((_, index) => index !== point)) })
                setPoint(null)
              }}
            >
              <Trash2 /> Xóa điểm đang chọn
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                onChange({ ...object, patrol: null })
                setPoint(null)
              }}
            >
              Bỏ đường đi tuần
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
