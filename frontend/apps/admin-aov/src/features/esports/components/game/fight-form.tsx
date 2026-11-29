import { useEffect, useEffectEvent, useId, useRef, useState, type ReactNode } from "react"
import type { Fight, Side } from "@aov/community-contracts"
import { Minus, Plus, Star } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { Switch } from "@aov/ui/components/switch"
import { cn } from "@aov/ui/lib/utils"
import { formatClock, parseClock } from "@/lib/clock"
import { FIGHT_PLACES } from "../../model/fight-places"
import { MAX_FIGHT_SECONDS, fightSide, newFightId, objectivesIn, stepKills, type FightSide } from "../../model/fights"
import type { GameView } from "../../model/game-view"
import { OBJECTIVE_NAMES } from "../../model/quick-moment"
import type { TimelineEvent } from "../../model/timeline"
import { TeamLogo } from "../primitives"
import type { VideoClock } from "./event-composer"
import { FightMap } from "./fight-map"
import { ObjectiveIcon } from "./objective-icon"
import { ShortField, type ShortSource } from "./short-field"
import "./fights.css"

type Draft = {
  from: string
  to: string
  side: FightSide | null
  place: string | null
  blue: number | null
  red: number | null
  highlight: boolean
  videoId: string | null
  note: string
}

const MAX_NOTE = 500

function draftOf(fight: Fight | undefined, start: { from?: number; to?: number }, video?: VideoClock): Draft {
  const time = (second: number | undefined) => (second === undefined ? "" : formatClock(second))
  if (!fight)
    return {
      from: time(start.from),
      to: time(start.to),
      side: null,
      place: null,
      blue: null,
      red: null,
      highlight: false,
      videoId: null,
      note: "",
    }
  const shown = (second: number) => time(video ? video.toVideo(second) : second)
  return {
    from: shown(fight.fromSeconds),
    to: shown(fight.toSeconds),
    side: fightSide(fight),
    place: fight.place ?? null,
    blue: fight.blueKills ?? null,
    red: fight.redKills ?? null,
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

function Stepper({
  label,
  value,
  onChange,
}: {
  label: string
  value: number | null
  onChange: (value: number | null) => void
}) {
  return (
    <span className="esp-stepper" role="group" aria-label={label}>
      <Button
        type="button"
        size="icon-xs"
        variant="ghost"
        aria-label={`Bớt một mạng của ${label}`}
        disabled={value === null}
        onClick={() => onChange(stepKills(value, -1))}
      >
        <Minus aria-hidden />
      </Button>
      <b className="esp-num" aria-live="polite">
        {value ?? "?"}
      </b>
      <Button
        type="button"
        size="icon-xs"
        variant="ghost"
        aria-label={`Thêm một mạng cho ${label}`}
        onClick={() => onChange(stepKills(value, 1))}
      >
        <Plus aria-hidden />
      </Button>
    </span>
  )
}

/**
 * The form of one teamfight: when it began and ended, the team that came out ahead, where it happened, the lives each
 * team took when they were seen, whether it is a highlight and its Short. What it won is read from the objectives
 * recorded while it lasted. Times are video positions when the game is placed in its video.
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
  onSave,
  onCancel,
}: {
  game: GameView
  /** Its number among the fights of the game. */
  number: number
  video?: VideoClock
  knownDuration: number | null
  /** Video seconds of a fight just ended, or game seconds without a video. */
  start: { from?: number; to?: number }
  editing?: Fight
  refused?: Fight
  events: TimelineEvent[]
  shorts: ShortSource
  onSave: (fight: Fight) => void
  onCancel: () => void
}) {
  const [draft, setDraft] = useState(() => draftOf(refused ?? editing, start, video))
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
  const ready = !!span && draft.side !== null
  const save = () => {
    if (!ready || !span) return
    onSave({
      id: editing?.id ?? refused?.id ?? newFightId(),
      ...span,
      favoured: draft.side === "EVEN" ? null : draft.side,
      place: draft.place,
      blueKills: draft.blue,
      redKills: draft.red,
      highlight: draft.highlight,
      videoId: draft.videoId,
      note: draft.note.trim() || null,
    })
  }

  // The form itself takes the focus, so the keys of the video keep working while it is open.
  useEffect(() => {
    if (!form.current?.contains(document.activeElement)) form.current?.focus({ preventScroll: true })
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
          <TeamLogo team={team(side)} size={20} />
          <span className="truncate">{team(side).shortName}</span>
        </>
      )}
    </button>
  )

  return (
    <form
      ref={form}
      tabIndex={-1}
      className="esp-form esp-fight-form"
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
            {formatClock(span.fromSeconds)} – {formatClock(span.toSeconds)} · {span.toSeconds - span.fromSeconds} giây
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
          <div className="esp-form-picks">
            {FIGHT_PLACES.map((place) => (
              <button
                key={place.code}
                type="button"
                className="esp-form-pick"
                aria-pressed={draft.place === place.code}
                onClick={() => set({ place: draft.place === place.code ? null : place.code })}
              >
                {place.name}
              </button>
            ))}
          </div>
        </div>
      </Field>

      <div className="esp-fight-pair">
        <Field label="Số mạng, nếu thấy">
          <div className="esp-fight-score">
            <TeamLogo team={team("BLUE")} size={20} />
            <Stepper label={team("BLUE").shortName} value={draft.blue} onChange={(blue) => set({ blue })} />
            <span aria-hidden="true">–</span>
            <Stepper label={team("RED").shortName} value={draft.red} onChange={(red) => set({ red })} />
            <TeamLogo team={team("RED")} size={20} />
          </div>
        </Field>
        <Field label="Lấy được">
          {won.length ? (
            <div className="esp-form-picks">
              {won.map((event) => (
                <span key={event.id} className="esp-fight-won" data-side={event.side}>
                  <ObjectiveIcon objective={event.objective} size={18} /> {OBJECTIVE_NAMES[event.objective]} ·{" "}
                  {team(event.side).shortName}
                </span>
              ))}
            </div>
          ) : (
            <span className="type-meta">Mục tiêu ghi trong lúc này tự hiện ở đây.</span>
          )}
        </Field>
      </div>

      <label className="esp-fight-highlight">
        <Star aria-hidden className="size-4" />
        <span className="min-w-0 flex-1">
          <b>Highlight</b> <span className="type-meta">· pha đáng xem lại</span>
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
