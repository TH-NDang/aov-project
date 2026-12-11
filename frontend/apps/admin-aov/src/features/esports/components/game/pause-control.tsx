import type { Side } from "@aov/community-contracts"
import { ChevronRight, CirclePause, Play, X } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { formatClock } from "@/lib/clock"
import type { TeamView } from "../../model/game-view"
import { PauseCaller } from "./pause-caller"
import "./pause-control.css"

/**
 * Where a pause of the game is recorded while the video plays, on a line under the teamfight: one press when the clock
 * on screen stops, one when it runs again. While the game stands the line says since when and for how long, so the
 * second press is not forgotten, and takes the team that called it, which the pause is written with.
 */
export function PauseControl({
  count,
  started,
  clock,
  now,
  refusal,
  keycaps,
  shortcut,
  teams,
  side,
  onSide,
  onPress,
  onCancel,
  onList,
}: {
  /** Pauses recorded in the game. */
  count: number
  /** Video second the game stopped at; null while it runs. */
  started: number | null
  /** Game clock the game stopped at; null while it runs. */
  clock: number | null
  /** Video second on screen. */
  now: number
  /** Why no pause can begin where the video is; null when one can. */
  refusal: string | null
  keycaps: boolean
  shortcut: string
  teams: Record<Side, TeamView>
  /** The team named as the one that called the open pause. */
  side: Side | null
  onSide: (side: Side | null) => void
  onPress: () => void
  onCancel: () => void
  /** Opens the list of the pauses. */
  onList: () => void
}) {
  const cap = keycaps && <kbd className="esp-pad-cap">{shortcut}</kbd>
  if (started !== null)
    return (
      <div className="esp-pause" data-live>
        <CirclePause className="esp-pause-icon" aria-hidden />
        <span className="min-w-0 flex-1" role="status">
          <b className="block">Đang dừng{clock !== null && ` ở ${formatClock(clock)}`}</b>
          <span className="esp-num type-meta">
            từ ▸{formatClock(started)}
            {now >= started && `, được ${formatClock(now - started)}`}
          </span>
          <span className="esp-pause-who">
            Đội xin dừng
            <PauseCaller teams={teams} side={side} label="Đội xin tạm dừng" onSide={onSide} />
          </span>
        </span>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          aria-label="Hủy tạm dừng đang ghi"
          title="Hủy, không ghi gì"
          onClick={onCancel}
        >
          <X aria-hidden />
        </Button>
        <Button type="button" size="sm" aria-keyshortcuts={shortcut} onClick={onPress}>
          <Play aria-hidden /> Chạy lại {cap}
        </Button>
      </div>
    )
  return (
    <div className="esp-pause">
      <button
        type="button"
        className="esp-pause-start"
        aria-keyshortcuts={shortcut}
        aria-disabled={refusal ? true : undefined}
        title={refusal ?? "Bấm khi đồng hồ game dừng, bấm lại khi game chạy tiếp"}
        onClick={onPress}
      >
        <CirclePause aria-hidden />
        <span>Tạm dừng</span>
        {cap}
      </button>
      {count > 0 && (
        <button
          type="button"
          className="esp-pause-count"
          aria-label={`${count} lần tạm dừng, mở danh sách`}
          title="Xem, sửa các lần tạm dừng"
          onClick={onList}
        >
          {count} lần dừng <ChevronRight aria-hidden />
        </button>
      )}
    </div>
  )
}
