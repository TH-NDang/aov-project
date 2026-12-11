import { useState, type ReactNode } from "react"
import type { Side, VodPause } from "@aov/community-contracts"
import { CirclePause, Plus } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { formatClock, lengthWords, parseClock } from "@/lib/clock"
import { PauseCaller } from "../../components/game/pause-caller"
import { usePlayheadValue } from "../../components/game/use-playhead"
import { atVideo } from "../../model/game-times"
import type { TeamView } from "../../model/game-view"
import {
  pauseChange,
  pauseRefusal,
  pauseSideChange,
  pauseSpans,
  removePauseChange,
  type PauseSpan,
} from "../../model/pauses"
import type { GameDesk } from "../game-desk"
import { Row } from "./game-tool-row"
import { PAUSE_KEY, pressPause } from "./pause-actions"
import "./game-tool.css"

/** What the form of the pauses holds: a new one, or the one of a stored pause. */
type Editing = { kind: "new" } | { kind: "edit"; pause: VodPause }

const teamsOf = ({ view }: GameDesk): Record<Side, TeamView> => ({
  BLUE: view.sides.BLUE.team,
  RED: view.sides.RED.team,
})

const sameEditing = (editing: Editing | null, pause: VodPause) =>
  editing?.kind === "edit" &&
  editing.pause.atSeconds === pause.atSeconds &&
  editing.pause.durationSeconds === pause.durationSeconds

/**
 * Where the game stood still while the broadcast ran: each pause at its second of the game clock, for so long of the
 * video, with the stretch of video it took and the team that called it. While recording, a pause is added, corrected,
 * given its team or removed here; it is taken live with the key of the pause in the moments tool.
 */
export function PauseRows({ desk }: { desk: GameDesk }) {
  const { chapter, editable, videoId, pauseStart } = desk
  const [editing, setEditing] = useState<Editing | null>(null)
  const stored = desk.entry.content.timeline?.pauses ?? []
  // Without its 0:00 in the video a game still lists its pauses, at their clock alone.
  const items: { pause: VodPause; span: PauseSpan | null }[] = chapter.live
    ? pauseSpans(chapter).map((span) => ({ pause: span.pause, span }))
    : stored.map((pause) => ({ pause, span: null }))
  if (!stored.length && (!editable || videoId === null)) return null
  const total = stored.reduce((sum, pause) => sum + Math.max(0, pause.durationSeconds), 0)
  const canAdd = editable && videoId !== null && chapter.live
  const close = () => setEditing(null)

  return (
    <div role="group" aria-label="Tạm dừng">
      <Row
        label="Tạm dừng"
        value={
          stored.length ? (
            <span>
              {stored.length} lần, tổng {lengthWords(total)}
            </span>
          ) : (
            <span className="esp-gt-none">{chapter.live ? "Không có" : "Đặt lúc vào trận trước"}</span>
          )
        }
        acts={
          canAdd && (
            <Button
              type="button"
              size="xs"
              variant="secondary"
              aria-expanded={editing?.kind === "new"}
              title={`Hoặc bấm ${PAUSE_KEY} lúc game dừng và lúc game chạy lại`}
              onClick={() => setEditing(editing?.kind === "new" ? null : { kind: "new" })}
            >
              <Plus aria-hidden /> Thêm
            </Button>
          )
        }
        under={editing?.kind === "new" && <PauseForm desk={desk} span={null} onDone={close} onCancel={close} />}
      />
      {pauseStart !== null && editable && (
        <Row
          label=""
          value={
            <>
              <span className="esp-gt-pause" data-live>
                <CirclePause aria-hidden /> Đang dừng từ {atVideo(pauseStart)}
              </span>
              <PauseCaller
                teams={teamsOf(desk)}
                side={desk.pauseSide}
                label="Đội xin tạm dừng"
                onSide={desk.onPauseSide}
              />
            </>
          }
          acts={
            <>
              <Button type="button" size="xs" variant="ghost" onClick={() => desk.onPauseStart(null)}>
                Hủy
              </Button>
              <Button type="button" size="xs" variant="secondary" onClick={() => pressPause(desk)}>
                Chạy lại
              </Button>
            </>
          }
        />
      )}
      {items.map(({ pause, span }, index) => (
        <PauseRow
          key={`${pause.atSeconds}-${pause.durationSeconds}-${index}`}
          desk={desk}
          number={index + 1}
          pause={pause}
          span={span}
          editing={sameEditing(editing, pause)}
          onEdit={() => setEditing(sameEditing(editing, pause) ? null : { kind: "edit", pause })}
          form={<PauseForm desk={desk} span={span} onDone={close} onCancel={close} />}
        />
      ))}
    </div>
  )
}

/** One pause: where the clock stood and for how long, who called it, the video it took, and what may be done with it. */
function PauseRow({
  desk,
  number,
  pause,
  span,
  editing,
  onEdit,
  form,
}: {
  desk: GameDesk
  number: number
  pause: VodPause
  /** Its place in the video; null while the game has none there. */
  span: PauseSpan | null
  editing: boolean
  onEdit: () => void
  form: ReactNode
}) {
  const { editable } = desk
  const clock = formatClock(pause.atSeconds)
  const teams = teamsOf(desk)
  const call = (side: Side | null) => void desk.record(pauseSideChange(pause, side, side && teams[side].shortName))
  return (
    <Row
      label={`Lần ${number}`}
      value={
        <>
          {span ? (
            <button
              type="button"
              className="esp-gt-time"
              aria-label={`Tới chỗ tạm dừng lúc ${clock}, ${atVideo(span.from)}`}
              onClick={() => desk.seekVideo(span.from)}
            >
              {clock}
            </button>
          ) : (
            <b>{clock}</b>
          )}
          <span>dừng {lengthWords(pause.durationSeconds)}</span>
          <PauseCaller
            teams={teams}
            side={pause.side ?? null}
            label={`Đội xin tạm dừng lúc ${clock}`}
            onSide={editable ? call : undefined}
          />
          {span && (
            <span className="esp-gt-none">
              {atVideo(span.from)}–{atVideo(span.to)}
            </span>
          )}
        </>
      }
      acts={
        editable && (
          <>
            {span && (
              <Button
                type="button"
                size="xs"
                variant="ghost"
                aria-label={`Sửa đoạn tạm dừng lúc ${clock}`}
                aria-expanded={editing}
                onClick={onEdit}
              >
                Sửa
              </Button>
            )}
            <Button
              type="button"
              size="xs"
              variant="ghost"
              aria-label={`Xóa đoạn tạm dừng lúc ${clock}`}
              onClick={() => void desk.record(removePauseChange(desk.chapter, pause))}
            >
              Xóa
            </Button>
          </>
        )
      }
      under={editing && span && form}
    />
  )
}

/**
 * The two seconds of the video a pause lies between, typed or taken from where the video stands. A new pause is added
 * with them, a stored one moved to them.
 */
function PauseForm({
  desk,
  span,
  onDone,
  onCancel,
}: {
  desk: GameDesk
  /** The pause the form corrects; null for a new one. */
  span: PauseSpan | null
  onDone: () => void
  onCancel: () => void
}) {
  const { chapter } = desk
  const [from, setFrom] = useState(span ? formatClock(span.from) : "")
  const [to, setTo] = useState(span ? formatClock(span.to) : "")
  const now = usePlayheadValue(desk.playhead, Math.floor)
  const begin = parseClock(from)
  const end = parseClock(to)
  const filled = !!from.trim() && !!to.trim()
  const refusal =
    !from.trim() && !to.trim()
      ? null
      : (from.trim() && begin === null) || (to.trim() && end === null)
        ? "Gõ mốc video dạng 1:02:30."
        : begin !== null && end !== null
          ? pauseRefusal(chapter, begin, end, { except: span?.pause ?? null })
          : null
  const changed = !span || begin !== span.from || end !== span.to
  const save = async () => {
    if (begin === null || end === null || refusal || !changed) return
    if (await desk.record(pauseChange(chapter, span?.pause ?? null, begin, end))) onDone()
  }
  const take = (set: (value: string) => void) => set(formatClock(desk.markNow() ?? now))
  const field = (value: string, set: (value: string) => void, label: string) => (
    <span className="esp-gt-line">
      <span className="esp-gt-none">{label}</span>
      <Input
        value={value}
        onChange={(event) => set(event.target.value)}
        className="esp-num h-8 w-22 px-1 text-center"
        inputMode="numeric"
        placeholder="1:02:30"
        aria-label={label}
        aria-invalid={!!refusal && !!value.trim()}
      />
      <Button
        type="button"
        size="xs"
        variant="secondary"
        aria-label={`Lấy ${atVideo(now)} làm ${label.toLocaleLowerCase("vi")}`}
        onClick={() => take(set)}
      >
        Lấy {atVideo(now)}
      </Button>
    </span>
  )
  return (
    <form
      className="esp-gt-pause-form"
      aria-label={span ? `Sửa đoạn tạm dừng lúc ${formatClock(span.pause.atSeconds)}` : "Thêm đoạn tạm dừng"}
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return
        event.stopPropagation()
        onCancel()
      }}
    >
      {field(from, setFrom, "Lúc game dừng")}
      {field(to, setTo, "Lúc game chạy lại")}
      <span className="esp-gt-line">
        <Button type="submit" size="sm" variant="outline" disabled={!filled || !!refusal || !changed}>
          {span ? "Lưu" : "Thêm"}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          Hủy
        </Button>
        {begin !== null && end !== null && end > begin && !refusal && (
          <span className="esp-gt-none">dừng {formatClock(end - begin)}</span>
        )}
      </span>
      {refusal && (
        <span className="text-xs text-destructive" role="alert">
          {refusal}
        </span>
      )}
    </form>
  )
}
