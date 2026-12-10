import type { KeyboardEvent, ReactNode } from "react"
import type { Side } from "@aov/community-contracts"
import { Plus, Swords } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { formatClock } from "@/lib/clock"
import type { StartBoard } from "../../model/fights"
import type { TeamView } from "../../model/game-view"
import { OBJECTIVE_NAMES } from "../../model/quick-moment"
import type { ObjectiveEvent } from "../../model/timeline"
import { TeamLogo } from "../primitives"
import { handToDesk } from "../series/handed-keys"
import { ObjectiveIcon } from "./objective-icon"

/** The key that starts and ends a teamfight. */
export const FIGHT_KEY = "T"

/**
 * A box of the scoreboard keeps digits alone: Enter and Esc hand the keys back to the video, and any other letter goes
 * to the desk, so T still ends the fight and Space still plays from inside it.
 */
function onBoardKey(event: KeyboardEvent<HTMLInputElement>) {
  if (event.key === "Enter" || event.key === "Escape") {
    event.preventDefault()
    event.currentTarget.blur()
  } else if (event.key.length === 1 && !/\d/.test(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey)
    handToDesk(event.nativeEvent)
}

/** The scoreboard when the fight began, checked against the screen while it goes on. */
function StartScore({
  teams,
  board,
  onBoard,
}: {
  teams: Record<Side, TeamView>
  board: StartBoard
  onBoard: (board: [string, string]) => void
}) {
  const [blue, red] = board.board
  const cell = (side: Side) => {
    const index = side === "BLUE" ? 0 : 1
    return (
      <Input
        value={board.board[index]}
        placeholder="?"
        onChange={(event) => {
          const value = event.target.value.replace(/\D/g, "")
          onBoard(index === 0 ? [value, red] : [blue, value])
        }}
        onFocus={(event) => event.currentTarget.select()}
        onKeyDown={onBoardKey}
        className="esp-num h-8 w-11 px-1 text-center"
        inputMode="numeric"
        maxLength={3}
        aria-label={`${teams[side].shortName} lúc bắt đầu`}
      />
    )
  }
  return (
    <div className="esp-fight-bar-board" role="group" aria-label="Tỉ số lúc bắt đầu">
      <span className="esp-form-label">Tỉ số lúc bắt đầu</span>
      <span className="esp-fight-bar-score">
        <TeamLogo team={teams.BLUE} size={20} />
        {cell("BLUE")}
        <span aria-hidden="true">–</span>
        {cell("RED")}
        <TeamLogo team={teams.RED} size={20} />
      </span>
      <span className="type-meta">
        {board.guess ? `${board.guess}, sửa nếu khác` : blue && red ? null : "nhìn màn hình rồi gõ"}
      </span>
    </div>
  )
}

/** The objectives taken since the fight began, as the pad over the bar records them, to judge who came out ahead. */
function Taken({ teams, taken }: { teams: Record<Side, TeamView>; taken: ObjectiveEvent[] }) {
  return (
    <div className="esp-fight-bar-board" role="group" aria-label="Mục tiêu trong giao tranh">
      <span className="esp-form-label">Mục tiêu</span>
      {taken.length ? (
        taken.map((event) => (
          <span key={event.id} className="esp-fight-won" data-side={event.side}>
            <ObjectiveIcon objective={event.objective} size={16} />
            {OBJECTIVE_NAMES[event.objective]} <b>{teams[event.side].shortName}</b>
          </span>
        ))
      ) : (
        <span className="type-meta">chưa có, ghi ở bảng trên</span>
      )}
    </div>
  )
}

/**
 * Where a teamfight is recorded while the video plays: one press when it begins, one when it is over, and its form
 * opens with both times. While it goes on, the scoreboard it began from stands in the bar to be checked against the
 * screen, so that only the scoreboard at its end is left to read once it is over, with the objectives taken meanwhile.
 * A game without a video adds its fights at typed times instead.
 */
export function FightBar({
  number,
  clock,
  started,
  teams,
  board,
  taken,
  refusal,
  byHand,
  keycaps,
  onPress,
  onBoard,
  onCancel,
  children,
}: {
  /** The number the next fight takes in the game. */
  number: number
  /** Game second on screen; null outside the game or without a video. */
  clock: number | null
  /** Game second the fight going on began; null while none is. */
  started: number | null
  teams: Record<Side, TeamView>
  /** The scoreboard when the fight going on began, as typed; null while none is. */
  board: StartBoard | null
  /** The objectives taken since the fight going on began. */
  taken: ObjectiveEvent[]
  refusal: string | null
  /** The game has no video: its fights are added at typed times. */
  byHand: boolean
  keycaps: boolean
  onPress: () => void
  onBoard: (board: [string, string]) => void
  onCancel: () => void
  /** What else stands in the bar: the pause of the game. */
  children?: ReactNode
}) {
  const cap = keycaps && <kbd className="esp-pad-cap">{FIGHT_KEY}</kbd>
  if (started !== null)
    return (
      <div className="esp-fight-bar" data-live>
        <span className="esp-fight-bar-dot" aria-hidden="true" />
        <span className="min-w-0" role="status">
          <b className="block truncate">Đang ghi giao tranh {number}</b>
          <span className="esp-num type-meta">
            từ {formatClock(started)}
            {clock !== null && clock >= started && `, được ${formatClock(clock - started)}`}
          </span>
        </span>
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          Hủy
        </Button>
        <Button type="button" size="sm" aria-keyshortcuts={FIGHT_KEY} onClick={onPress}>
          Kết thúc {cap}
        </Button>
        {children}
        {board && <StartScore teams={teams} board={board} onBoard={onBoard} />}
        <Taken teams={teams} taken={taken} />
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
      {children}
    </div>
  )
}
