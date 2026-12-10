import { useEffect, useEffectEvent, useId, useRef, useState, type ReactNode } from "react"
import type { Fight, ObjectiveKind, Side } from "@aov/community-contracts"
import { Plus, Star, X } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { Switch } from "@aov/ui/components/switch"
import { cn } from "@aov/ui/lib/utils"
import { formatClock, parseClock } from "@/lib/clock"
import { PLACE_GROUPS } from "../../model/fight-places"
import {
  MAX_FIGHT_SECONDS,
  fightSide,
  newFightId,
  objectivesIn,
  readScoreboard,
  scoreAtEnd,
  scoreAtStart,
  startBoard,
  tallyFight,
  type FightSide,
  type ScoreBefore,
  type Scoreboard,
  type StartBoard,
} from "../../model/fights"
import type { GameView } from "../../model/game-view"
import { OBJECTIVE_NAMES, PAD_OBJECTIVES } from "../../model/quick-moment"
import type { ObjectiveEvent, TimelineEvent } from "../../model/timeline"
import { TeamLogo } from "../primitives"
import type { VideoClock } from "./event-composer"
import { FightMap } from "./fight-map"
import { ObjectiveIcon } from "./objective-icon"
import { PlaceIcon } from "./place-icon"
import { ShortField, type ShortSource } from "./short-field"
import { showHead } from "./show-head"
import "./fights.css"

type Draft = {
  from: string
  to: string
  side: FightSide | null
  place: string | null
  /** The scoreboard as typed when the fight began and when it ended, blue then red. */
  start: [string, string]
  end: [string, string]
  /** Where the start was taken from while nobody changed it. */
  startFrom: string | null
  highlight: boolean
  videoId: string | null
  note: string
}

const MAX_NOTE = 500

const typed = (board: Scoreboard | null): [string, string] => (board ? [`${board.blue}`, `${board.red}`] : ["", ""])

/** Where a new fight is: its two times, and the scoreboard read when it began while the video played. */
type FormStart = { from?: number; to?: number; board?: StartBoard }

function draftOf(fight: Fight | undefined, start: FormStart, before: ScoreBefore, video?: VideoClock): Draft {
  const time = (second: number | undefined) => (second === undefined ? "" : formatClock(second))
  if (!fight) {
    const board = start.board ?? startBoard(before)
    return {
      from: time(start.from),
      to: time(start.to),
      side: null,
      place: null,
      start: board.board,
      end: ["", ""],
      startFrom: board.guess,
      highlight: false,
      videoId: null,
      note: "",
    }
  }
  const shown = (second: number) => time(video ? video.toVideo(second) : second)
  const own = scoreAtStart(fight)
  return {
    from: shown(fight.fromSeconds),
    to: shown(fight.toSeconds),
    side: fightSide(fight),
    place: fight.place ?? null,
    start: own ? typed(own) : startBoard(before).board,
    end: typed(scoreAtEnd(fight)),
    startFrom: own ? null : startBoard(before).guess,
    highlight: fight.highlight,
    videoId: fight.videoId ?? null,
    note: fight.note ?? "",
  }
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="esp-fight-field" role="group" aria-label={label}>
      <span className="esp-form-label">{label}</span>
      {children}
    </div>
  )
}

/** One reading of the scoreboard: the kills of each team as the broadcast shows them, and a way to look at it. */
function BoardRow({
  label,
  value,
  teams,
  onChange,
  onSeek,
  hint,
  children,
}: {
  label: string
  value: [string, string]
  teams: [string, string]
  onChange: (value: [string, string]) => void
  onSeek?: () => void
  hint?: string | null
  children?: ReactNode
}) {
  const cell = (index: 0 | 1) => (
    <Input
      value={value[index]}
      onChange={(event) => onChange(index === 0 ? [event.target.value, value[1]] : [value[0], event.target.value])}
      onFocus={(event) => event.currentTarget.select()}
      className="esp-num h-8 w-11 px-1 text-center"
      inputMode="numeric"
      maxLength={3}
      aria-label={`${teams[index]} ${label.toLowerCase()}`}
    />
  )
  return (
    <>
      <span className="esp-form-label">{label}</span>
      {cell(0)}
      <span aria-hidden="true">–</span>
      {cell(1)}
      <span className="esp-fight-board-more">
        {onSeek && (
          <Button
            type="button"
            size="xs"
            variant="ghost"
            aria-label={`Tua video tới ${label.toLowerCase()} để xem tỉ số`}
            onClick={onSeek}
          >
            ▸ Xem
          </Button>
        )}
        {children}
        {hint && <span className="type-meta truncate">{hint}</span>}
      </span>
    </>
  )
}

/** What a team got out of the fight, under its name where the side that came out ahead is chosen. */
function Gains({ kills, taken }: { kills: number | null; taken: ObjectiveEvent[] }) {
  const kinds = PAD_OBJECTIVES.flatMap((objective) => {
    const count = taken.filter((event) => event.objective === objective).length
    return count ? [{ objective, count }] : []
  })
  const others = taken.length - kinds.reduce((sum, kind) => sum + kind.count, 0)
  if (kills === null && !taken.length) return null
  return (
    <span className="esp-fight-gain">
      {kills !== null && <span className="esp-num">{kills} mạng</span>}
      {kinds.map(({ objective, count }) => (
        <span key={objective} className="esp-fight-gain-kind" title={OBJECTIVE_NAMES[objective]}>
          <ObjectiveIcon objective={objective} size={16} />
          {count > 1 && <span className="esp-num">×{count}</span>}
        </span>
      ))}
      {others > 0 && <span>+{others} khác</span>}
    </span>
  )
}

/**
 * The objectives taken while the fight lasted, each with its time and team, and a key per objective of each team to add
 * one that was not recorded while the video played.
 */
function Taken({
  game,
  won,
  at,
  onAdd,
  onRemove,
}: {
  game: GameView
  won: ObjectiveEvent[]
  /** Game second an added objective takes; null while the times of the fight are not right. */
  at: number | null
  onAdd?: (side: Side, objective: ObjectiveKind, at: number) => void
  onRemove?: (event: ObjectiveEvent) => void
}) {
  const team = (side: Side) => game.sides[side].team
  return (
    <>
      {won.length > 0 && (
        <div className="esp-form-picks">
          {won.map((event) => (
            <span key={event.id} className="esp-fight-won" data-side={event.side}>
              <ObjectiveIcon objective={event.objective} size={18} />
              <span className="esp-num type-meta">{formatClock(event.at)}</span>
              {OBJECTIVE_NAMES[event.objective]} <b>{team(event.side).shortName}</b>
              {onRemove && (
                <button
                  type="button"
                  className="esp-fight-won-out"
                  aria-label={`Xóa ${OBJECTIVE_NAMES[event.objective]} của ${team(event.side).shortName} lúc ${formatClock(event.at)}`}
                  onClick={() => onRemove(event)}
                >
                  <X aria-hidden />
                </button>
              )}
            </span>
          ))}
        </div>
      )}
      {onAdd && at !== null ? (
        <div className="esp-fight-adds">
          {(["BLUE", "RED"] as const).map((side) => (
            <span key={side} className="esp-fight-add-side" data-side={side} role="group" aria-label={team(side).name}>
              <TeamLogo team={team(side)} size={20} />
              {PAD_OBJECTIVES.map((objective) => (
                <button
                  key={objective}
                  type="button"
                  className="esp-fight-add"
                  aria-label={`Thêm ${OBJECTIVE_NAMES[objective]} của ${team(side).shortName}`}
                  title={`Thêm ${OBJECTIVE_NAMES[objective]} của ${team(side).shortName}`}
                  onClick={() => onAdd(side, objective, at)}
                >
                  <ObjectiveIcon objective={objective} size={22} />
                  <Plus aria-hidden className="esp-fight-add-plus" />
                </button>
              ))}
            </span>
          ))}
          <span className="type-meta esp-num">thêm lúc {formatClock(at)}</span>
        </div>
      ) : (
        !won.length && <span className="type-meta">Mục tiêu ghi trong lúc này tự hiện ở đây.</span>
      )}
    </>
  )
}

/**
 * The form of one teamfight: when it began and ended, the scoreboard at its two ends, the objectives taken while it
 * lasted, the team that came out ahead, where it happened, whether it is a highlight and its Short. The lives each team
 * took are what the scoreboard grew by, so nobody has to keep count while it lasts; what it won is read from the
 * objectives recorded while it lasted, and what was not recorded can be added here. Both stand under each team where the
 * side that came out ahead is chosen. Times are video positions when the game is placed in its video.
 */
export function FightForm({
  game,
  number,
  video,
  knownDuration,
  start,
  editing,
  refused,
  events,
  shorts,
  scoreBefore,
  onSeek,
  onAddObjective,
  onRemoveObjective,
  onSave,
  onCancel,
}: {
  game: GameView
  /** Its number among the fights of the game. */
  number: number
  video?: VideoClock
  knownDuration: number | null
  /** Video seconds of a fight just ended with the scoreboard read when it began, or game seconds without a video. */
  start: FormStart
  editing?: Fight
  refused?: Fight
  events: TimelineEvent[]
  shorts: ShortSource
  /** The scoreboard a new fight starts from, as the fight before it left it. */
  scoreBefore: ScoreBefore
  /** Moves the video to a second of the game, to read the scoreboard there. */
  onSeek?: (gameSecond: number) => void
  /** Records an objective a team took during the fight, at a game second inside it, and takes one out. */
  onAddObjective?: (side: Side, objective: ObjectiveKind, at: number) => void
  onRemoveObjective?: (event: ObjectiveEvent) => void
  onSave: (fight: Fight) => void
  onCancel: () => void
}) {
  const [draft, setDraft] = useState(() => draftOf(refused ?? editing, start, scoreBefore, video))
  const set = (change: Partial<Draft>) => setDraft((current) => ({ ...current, ...change }))
  const form = useRef<HTMLFormElement>(null)
  const hintId = useId()

  const gameSecond = (text: string) => {
    const typed = parseClock(text)
    if (typed === null) return undefined
    const second = video ? video.toGame(typed) : typed
    return second === null ? null : Math.floor(second)
  }
  const from = gameSecond(draft.from)
  const to = gameSecond(draft.to)
  const last = knownDuration ?? 86_400
  const problem =
    from === undefined || to === undefined
      ? "Gõ giờ dạng phút:giây, ví dụ 7:41."
      : from === null || to === null
        ? `Mốc này nằm trước khi ván ${game.number} bắt đầu.`
        : to > last
          ? `Mốc này nằm sau khi ván ${game.number} kết thúc.`
          : to <= from
            ? "Lúc kết thúc phải sau lúc bắt đầu."
            : to - from > MAX_FIGHT_SECONDS
              ? "Một giao tranh dài tối đa 10 phút."
              : null
  const span = !problem && from != null && to != null ? { fromSeconds: from, toSeconds: to } : null
  const won = span ? objectivesIn(span, events) : []
  // A fight counted before the scoreboard was read keeps its lives until someone reads it.
  const kept =
    editing && scoreAtEnd(editing) === null ? { blue: editing.blueKills ?? null, red: editing.redKills ?? null } : null
  const began = readScoreboard(...draft.start)
  const ended = readScoreboard(...draft.end)
  const tally = tallyFight(began, ended, kept)
  // Nobody died: the scoreboard ended where it began.
  const unchanged =
    typeof began === "object" && typeof ended === "object" && began.blue === ended.blue && began.red === ended.red
  const ready = !!span && draft.side !== null && tally.problem === null
  const save = () => {
    if (!ready || !span) return
    onSave({
      id: editing?.id ?? refused?.id ?? newFightId(),
      ...span,
      favoured: draft.side === "EVEN" ? null : draft.side,
      place: draft.place,
      blueKills: tally.blueKills,
      redKills: tally.redKills,
      blueScore: tally.score?.blue ?? null,
      redScore: tally.score?.red ?? null,
      highlight: draft.highlight,
      videoId: draft.videoId,
      note: draft.note.trim() || null,
    })
  }

  // The form itself takes the focus, so the keys of the video keep working while it is open. It scrolls with the list,
  // so one opened from a card further down is brought up until its head is in sight.
  useEffect(() => {
    const node = form.current
    if (!node) return
    if (!node.contains(document.activeElement)) node.focus({ preventScroll: true })
    showHead(node)
  }, [])
  const onPageKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === "Enter" && !event.defaultPrevented && event.target === document.body) save()
  })
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onPageKey(event)
    window.addEventListener("keydown", listen)
    return () => window.removeEventListener("keydown", listen)
  }, [])

  const team = (side: Side) => game.sides[side].team
  const teams: [string, string] = [team("BLUE").shortName, team("RED").shortName]
  const tallyWords = () => {
    if (tally.problem) return tally.problem
    if (unchanged) return `Không ai chết${won.length ? "" : ", không mục tiêu nào"}.`
    if (tally.score && tally.blueKills !== null && tally.redKills !== null)
      return `Giao tranh này: ${teams[0]} ${tally.blueKills} – ${tally.redKills} ${teams[1]} mạng.`
    if (tally.score) return "Gõ tỉ số lúc bắt đầu để tính số mạng."
    if (tally.blueKills !== null || tally.redKills !== null)
      return `Đang giữ ${tally.blueKills ?? 0}–${tally.redKills ?? 0} mạng đã đếm; gõ tỉ số để tính lại.`
    return "Gõ tỉ số trên màn hình lúc kết thúc, số mạng tự tính."
  }
  const sideButton = (side: FightSide) => (
    <button
      key={side}
      type="button"
      className="esp-fight-side"
      data-side={side === "EVEN" ? undefined : side}
      aria-pressed={draft.side === side}
      onClick={() => set({ side: draft.side === side ? null : side })}
    >
      {side === "EVEN" ? (
        "Cân"
      ) : (
        <>
          <span className="esp-fight-side-team">
            <TeamLogo team={team(side)} size={20} />
            <span className="truncate">{team(side).shortName}</span>
          </span>
          <Gains
            kills={side === "BLUE" ? tally.blueKills : tally.redKills}
            taken={won.filter((event) => event.side === side)}
          />
        </>
      )}
    </button>
  )
  // An objective added from the form takes the second the video shows inside the fight, or else its end.
  const shownAt = video?.now == null ? null : video.toGame(video.now)
  const addAt = span
    ? Math.min(span.toSeconds, Math.max(span.fromSeconds, Math.floor(shownAt ?? span.toSeconds)))
    : null

  return (
    <form
      ref={form}
      tabIndex={-1}
      className="esp-form esp-fight-form"
      data-long=""
      aria-label={editing ? `Sửa giao tranh ${number}` : `Ghi giao tranh ${number}`}
      onSubmit={(event) => {
        event.preventDefault()
        save()
      }}
      onMouseDown={(event) => {
        if (event.target instanceof Element && event.target.closest("button")) event.preventDefault()
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation()
          onCancel()
        } else if (event.key === "Enter" && event.target === event.currentTarget) {
          event.preventDefault()
          save()
        }
      }}
    >
      <div className="esp-fight-form-head">
        <h3>Giao tranh {number}</h3>
        {span && (
          <span className="esp-num type-meta">
            {formatClock(span.fromSeconds)} – {formatClock(span.toSeconds)} ({span.toSeconds - span.fromSeconds} giây)
          </span>
        )}
      </div>
      <div className="esp-fight-times">
        {(["from", "to"] as const).map((end) => (
          <label key={end} className="esp-fight-time">
            <span className="esp-form-label">{end === "from" ? "Bắt đầu" : "Kết thúc"}</span>
            <span className="relative">
              {video && (
                <span
                  aria-hidden="true"
                  className="absolute top-1/2 left-2 -translate-y-1/2 text-xs text-muted-foreground"
                >
                  ▸
                </span>
              )}
              <Input
                value={draft[end]}
                onChange={(event) => set({ [end]: event.target.value })}
                className={cn("esp-num h-8 w-[84px] px-2", video && "pl-5")}
                inputMode="numeric"
                aria-invalid={!!problem}
                aria-describedby={hintId}
              />
            </span>
          </label>
        ))}
        <span id={hintId} aria-live="polite" className={cn("type-meta", problem && "text-destructive")}>
          {problem ?? (video ? "mốc video" : "giờ trong ván")}
        </span>
      </div>

      <Field label="Số mạng (theo tỉ số trên màn hình)">
        <div className="esp-fight-board">
          <span />
          <TeamLogo team={team("BLUE")} size={20} />
          <span />
          <TeamLogo team={team("RED")} size={20} />
          <span />
          <BoardRow
            label="Lúc bắt đầu"
            value={draft.start}
            teams={teams}
            onChange={(value) => set({ start: value, startFrom: null })}
            onSeek={onSeek && typeof from === "number" ? () => onSeek(from) : undefined}
            hint={draft.startFrom}
          />
          <BoardRow
            label="Lúc kết thúc"
            value={draft.end}
            teams={teams}
            onChange={(value) => set({ end: value })}
            onSeek={onSeek && typeof to === "number" ? () => onSeek(to) : undefined}
          >
            <Button
              type="button"
              size="xs"
              variant="outline"
              className="esp-fight-quiet"
              aria-pressed={unchanged}
              disabled={typeof began !== "object"}
              title={typeof began === "object" ? "Tỉ số giữ nguyên như lúc bắt đầu" : "Gõ tỉ số lúc bắt đầu trước"}
              onClick={() =>
                set(
                  unchanged
                    ? { end: ["", ""] }
                    : { end: [...draft.start], side: draft.side ?? (won.length ? null : "EVEN") },
                )
              }
            >
              Không ai chết
            </Button>
          </BoardRow>
        </div>
        <span aria-live="polite" className={cn("type-meta", tally.problem && "text-destructive")}>
          {tallyWords()}
        </span>
      </Field>

      <Field label="Mục tiêu trong giao tranh">
        <Taken game={game} won={won} at={addAt} onAdd={onAddObjective} onRemove={onRemoveObjective} />
      </Field>

      <Field label="Bên được lợi">
        <div className="esp-fight-sides">{(["BLUE", "EVEN", "RED"] as const).map(sideButton)}</div>
      </Field>

      <Field label="Ở đâu">
        <div className="esp-fight-where">
          <FightMap
            place={draft.place}
            size={104}
            onPlace={(code) => set({ place: draft.place === code ? null : code })}
          />
          <div className="esp-place-groups">
            {PLACE_GROUPS.map((group) => (
              <div key={group.name} className="esp-place-group" role="group" aria-label={group.name}>
                <span className="esp-place-group-name">{group.name}</span>
                <div className="esp-place-picks">
                  {group.places.map((place) => (
                    <button
                      key={place.code}
                      type="button"
                      className="esp-form-pick esp-place-pick"
                      aria-pressed={draft.place === place.code}
                      aria-label={place.name}
                      title={place.name}
                      onClick={() => set({ place: draft.place === place.code ? null : place.code })}
                    >
                      <PlaceIcon place={place} size={20} />
                      <span className="truncate">{place.short}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </Field>

      <label className="esp-fight-highlight">
        <Star aria-hidden className="size-4" />
        <span className="min-w-0 flex-1">
          <b>Highlight</b> <span className="type-meta">(pha đáng xem lại)</span>
        </span>
        <Switch checked={draft.highlight} onCheckedChange={(highlight) => set({ highlight })} />
      </label>

      <Field label="Short của kênh giải">
        <ShortField value={draft.videoId} source={shorts} onChange={(videoId) => set({ videoId })} />
      </Field>

      <Field label="Ghi chú">
        <Input
          value={draft.note}
          maxLength={MAX_NOTE}
          onChange={(event) => set({ note: event.target.value })}
          aria-label="Ghi chú"
          className="h-8"
        />
      </Field>

      <div className="flex items-center justify-end gap-2">
        {span && draft.side === null && <span className="type-meta mr-auto">Chọn bên được lợi để lưu.</span>}
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Hủy
        </Button>
        <Button type="submit" size="sm" disabled={!ready}>
          {editing ? "Cập nhật" : "Lưu giao tranh"}
        </Button>
      </div>
    </form>
  )
}
