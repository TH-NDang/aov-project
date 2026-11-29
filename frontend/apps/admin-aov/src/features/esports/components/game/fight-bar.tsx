import { Plus, Swords } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { formatClock } from "@/lib/clock"

/** The key that starts and ends a teamfight. */
export const FIGHT_KEY = "T"

/**
 * Where a teamfight is recorded while the video plays: one press when it begins, one when it is over, and its form
 * opens with both times. A game without a video adds its fights at typed times instead.
 */
export function FightBar({
  number,
  clock,
  started,
  refusal,
  byHand,
  keycaps,
  onPress,
  onCancel,
}: {
  /** The number the next fight takes in the game. */
  number: number
  /** Game second on screen; null outside the game or without a video. */
  clock: number | null
  /** Game second the fight going on began; null while none is. */
  started: number | null
  refusal: string | null
  /** The game has no video: its fights are added at typed times. */
  byHand: boolean
  keycaps: boolean
  onPress: () => void
  onCancel: () => void
}) {
  const cap = keycaps && <kbd className="esp-pad-cap">{FIGHT_KEY}</kbd>
  if (started !== null)
    return (
      <div className="esp-fight-bar" data-live role="status">
        <span className="esp-fight-bar-dot" aria-hidden="true" />
        <span className="min-w-0">
          <b className="block truncate">Đang ghi giao tranh {number}</b>
          <span className="esp-num type-meta">
            từ {formatClock(started)}
            {clock !== null && clock >= started && ` · được ${formatClock(clock - started)}`}
          </span>
        </span>
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          Hủy
        </Button>
        <Button type="button" size="sm" aria-keyshortcuts={FIGHT_KEY} onClick={onPress}>
          Kết thúc {cap}
        </Button>
      </div>
    )
  return (
    <div className="esp-fight-bar">
      <button
        type="button"
        className="esp-fight-start"
        aria-keyshortcuts={FIGHT_KEY}
        aria-disabled={refusal ? true : undefined}
        title={refusal ?? undefined}
        onClick={onPress}
      >
        {byHand ? <Plus aria-hidden /> : <Swords aria-hidden />}
        <b>{byHand ? "Thêm giao tranh" : "Bắt đầu giao tranh"}</b>
        {cap}
        {clock !== null && <span className="esp-num type-meta ml-auto">lúc {formatClock(clock)}</span>}
      </button>
    </div>
  )
}
