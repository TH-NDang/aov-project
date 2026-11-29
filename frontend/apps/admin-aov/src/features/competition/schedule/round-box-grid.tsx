import { useEffect, useRef, useState } from "react"
import { useNavigationType } from "react-router"
import type { PlannedMatch } from "@aov/community-contracts"
import { Check } from "lucide-react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { dayKeyInZone, formatInZone } from "@aov/ui/lib/time-zone"
import { cn } from "@aov/ui/lib/utils"
import { TeamLogo } from "@/features/esports/components/primitives"
import type { RoundBox } from "../model/round-boxes"
import type { MatchPanelMode } from "../workspace/match-panel"
import { hasScore, slotText } from "../workspace/model"
import { Chip, type Workspace } from "../workspace/parts"
import { MatchSheet } from "./match-groups"

const WEEKDAYS = ["CN", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"]

/** A day as the boxes name it: the weekday, then day and month. */
export function boxDay(day: string) {
  const [year, month, date] = day.split("-").map(Number)
  const weekday = WEEKDAYS[new Date(Date.UTC(year!, month! - 1, date!)).getUTCDay()]
  return `${weekday} · ${shortDay(day)}`
}

const shortDay = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`

/** The days a box or a leg spans: "01/10" or "01/10 – 02/10". */
export function daySpan(first?: string, last?: string) {
  if (!first) return ""
  return last && last !== first ? `${shortDay(first)} – ${shortDay(last)}` : shortDay(first)
}

export function boxTitle(box: RoundBox) {
  if (box.kind === "ROUND") return `Vòng ${box.number}`
  if (box.kind === "WEEK") return `Tuần ${box.number}`
  if (box.kind === "MATCHDAY") return `Ngày thi đấu ${box.number}`
  if (box.kind === "DAY" && box.days[0]) return boxDay(box.days[0])
  return "Tất cả trận"
}

/** The short name of a box on a phone's jump chips. */
function boxChip(box: RoundBox) {
  if (box.kind === "ROUND") return `V${box.number}`
  if (box.kind === "WEEK") return `T${box.number}`
  if (box.kind === "MATCHDAY") return `N${box.number}`
  return box.days[0] ? shortDay(box.days[0]) : "–"
}

/** A match that should have been played by now and still has no score. */
const overdue = (ws: Workspace, match: PlannedMatch, now: number) =>
  !hasScore(ws.resolved.get(match.key)) && !!match.scheduledAt && Date.parse(match.scheduledAt) < now

/**
 * A league's matches, a box to each round: the round's days, then each match on one line with the winner's half
 * tinted. A wide screen lays the boxes out in a grid; a phone puts them side by side to swipe through, with a chip for
 * each round above them. A line opens its match in a sheet, which holds every action the detailed list has.
 */
export function RoundBoxGrid({
  ws,
  boxes,
  focus,
  focusMode,
}: {
  ws: Workspace
  boxes: RoundBox[]
  /** The open match, kept in the address. */
  focus?: string
  focusMode?: MatchPanelMode
}) {
  const compact = usePageLayout() === "compact"
  const track = useRef<HTMLDivElement>(null)
  const chips = useRef<HTMLDivElement>(null)
  const navigation = useNavigationType()
  // A link scrolls to the match it names once; Back leaves the scroll where it was.
  const [arrivedAt] = useState(() => (navigation === "POP" ? undefined : focus))
  const [now] = useState(() => Date.now())
  const opened = focus ? boxes.flatMap((box) => box.matches).find((match) => match.key === focus) : undefined
  // A phone opens on the round of the match asked for, else the first one still waiting for a score.
  const start = Math.max(
    0,
    boxes.findIndex((box) =>
      focus ? box.matches.some((match) => match.key === focus) : box.scored < box.matches.length,
    ),
  )
  const [current, setCurrent] = useState(start)
  const open = (key: string | null) => ws.keep({ key: key ?? undefined, match: undefined, open: undefined })

  const jump = (index: number, smooth = true) => {
    const list = track.current
    const box = list?.children[index] as HTMLElement | undefined
    if (!list || !box) return
    list.scrollTo({
      left: list.scrollLeft + box.getBoundingClientRect().left - list.getBoundingClientRect().left,
      behavior: smooth ? "smooth" : "auto",
    })
    setCurrent(index)
  }
  useEffect(() => {
    if (compact) jump(start, false)
    // Only where the list opens: later scores must not pull the reader back to another round.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compact])
  // The chip of the round in view stays in sight, centred when the row has to move.
  useEffect(() => {
    const row = chips.current
    const chip = row?.children[current] as HTMLElement | undefined
    if (!row || !chip) return
    const offset = chip.getBoundingClientRect().left - row.getBoundingClientRect().left
    if (offset < 16 || offset + chip.offsetWidth > row.clientWidth - 16)
      row.scrollBy({ left: offset - (row.clientWidth - chip.offsetWidth) / 2 })
  }, [current])
  const onScroll = () => {
    const list = track.current
    if (!list) return
    const left = list.getBoundingClientRect().left
    let nearest = 0
    Array.from(list.children).forEach((child, index) => {
      const distance = Math.abs(child.getBoundingClientRect().left - left)
      const best = Math.abs(list.children[nearest]!.getBoundingClientRect().left - left)
      if (distance < best) nearest = index
    })
    setCurrent(nearest)
  }

  return (
    <div className="space-y-2.5">
      {compact && boxes.length > 1 && (
        <div
          ref={chips}
          className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [&::-webkit-scrollbar]:hidden"
          role="group"
          aria-label="Đến vòng"
        >
          {boxes.map((box, index) => {
            const late = box.matches.some((match) => overdue(ws, match, now))
            const done = box.scored === box.matches.length
            return (
              <button
                key={box.key}
                type="button"
                aria-pressed={index === current}
                aria-label={boxTitle(box)}
                onClick={() => jump(index)}
                className={cn(
                  "type-label relative inline-flex h-9 min-w-11 shrink-0 items-center justify-center rounded-md border px-2.5 tabular-nums",
                  index === current
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-card text-muted-foreground",
                )}
              >
                {boxChip(box)}
                {(done || late) && (
                  <span
                    aria-hidden
                    className={cn(
                      "absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full",
                      late ? "bg-(--aov-warning)" : "bg-(--aov-success)",
                      index === current && "bg-primary-foreground",
                    )}
                  />
                )}
              </button>
            )
          })}
        </div>
      )}
      <div
        ref={track}
        onScroll={compact ? onScroll : undefined}
        className={cn(
          compact
            ? "-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [&::-webkit-scrollbar]:hidden [&>*]:w-[86%] [&>*]:shrink-0 [&>*]:snap-start"
            : "grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] items-start gap-3",
        )}
      >
        {boxes.map((box) => (
          <Box
            key={box.key}
            ws={ws}
            box={box}
            focus={focus}
            arrivedAt={compact ? undefined : arrivedAt}
            now={now}
            onOpen={open}
          />
        ))}
      </div>
      {compact && <p className="type-meta text-center">Vuốt ngang qua các vòng, chạm một trận để sửa.</p>}
      {opened && <MatchSheet ws={ws} match={opened} mode={focusMode} onClose={() => open(null)} />}
    </div>
  )
}

function Box({
  ws,
  box,
  focus,
  arrivedAt,
  now,
  onOpen,
}: {
  ws: Workspace
  box: RoundBox
  focus?: string
  arrivedAt?: string
  now: number
  onOpen: (key: string) => void
}) {
  const complete = box.scored === box.matches.length
  // A box of one day is headed by it; any other box names the day over its matches.
  const byDay = box.kind !== "DAY"
  const days = new Map<string, PlannedMatch[]>()
  for (const match of box.matches) {
    const day = (byDay && box.days.find((entry) => dayOf(ws, match) === entry)) || ""
    days.set(day, [...(days.get(day) ?? []), match])
  }
  return (
    <section className="admin-panel min-w-0 overflow-hidden" aria-label={boxTitle(box)}>
      <header className="flex min-h-11 items-center justify-between gap-2 border-b px-3 py-1.5">
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="type-section-title whitespace-nowrap">{boxTitle(box)}</span>
          {byDay && <span className="type-meta truncate">{daySpan(box.days[0], box.days.at(-1))}</span>}
        </span>
        {complete ? (
          <Chip tone="ok">
            <Check className="size-3.5" aria-label="Đủ tỷ số" />
          </Chip>
        ) : (
          <Chip tone="warn">
            {box.scored}/{box.matches.length}
          </Chip>
        )}
      </header>
      {[...days].map(([day, matches]) => (
        <div key={day || "none"}>
          {byDay && <p className="type-meta border-b bg-muted/40 px-3 py-1">{day ? boxDay(day) : "Chưa có lịch"}</p>}
          {matches.map((match) => (
            <BoxLine
              key={match.key}
              ws={ws}
              match={match}
              open={match.key === focus}
              arrived={match.key === arrivedAt}
              late={overdue(ws, match, now)}
              onOpen={() => onOpen(match.key)}
            />
          ))}
        </div>
      ))}
    </section>
  )
}

const dayOf = (ws: Workspace, match: PlannedMatch) =>
  match.scheduledAt ? dayKeyInZone(match.scheduledAt, ws.plan.timezone) : ""

function BoxLine({
  ws,
  match,
  open,
  arrived,
  late,
  onOpen,
}: {
  ws: Workspace
  match: PlannedMatch
  open: boolean
  /** The match a link asked for: it is scrolled into view once. */
  arrived: boolean
  /** Played by now and still without a score. */
  late: boolean
  onOpen: () => void
}) {
  const line = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (arrived) line.current?.scrollIntoView?.({ block: "center" })
  }, [arrived])
  const row = ws.resolved.get(match.key)
  const scored = hasScore(row)
  const won = (which: "a" | "b") =>
    scored && (which === "a" ? row!.scoreA! > row!.scoreB! : row!.scoreB! > row!.scoreA!)
  const half = (which: "a" | "b") => {
    const id = which === "a" ? row?.teamAId : row?.teamBId
    const score = which === "a" ? row?.scoreA : row?.scoreB
    const name = id ? ws.team(id).shortName : slotText(match[which], ws.plan, ws.teams)
    return (
      <span
        className={cn(
          "flex min-w-0 items-center gap-1.5 px-2",
          which === "a" && "flex-row-reverse",
          won(which) && "bg-(--aov-success-soft)",
        )}
      >
        <span
          className={cn(
            "type-body w-4 shrink-0 text-center tabular-nums",
            won(which) ? "font-semibold text-(--aov-success)" : "text-muted-foreground",
          )}
        >
          {scored ? score : ""}
        </span>
        {id ? <TeamLogo team={ws.team(id)} size={20} /> : <span className="size-5 shrink-0 rounded bg-muted" />}
        <span
          className={cn(
            "type-body min-w-0 truncate",
            won(which) && "font-semibold",
            scored && !won(which) && "text-muted-foreground",
            !id && "text-muted-foreground",
          )}
          title={id ? ws.team(id).name : name}
        >
          {name}
        </span>
      </span>
    )
  }
  return (
    <button
      ref={line}
      type="button"
      aria-haspopup="dialog"
      aria-current={open || undefined}
      aria-label={`${sideLabel(ws, match, "a")} gặp ${sideLabel(ws, match, "b")}${scored ? `, ${row!.scoreA} : ${row!.scoreB}` : late ? ", chưa có tỷ số" : ""}`}
      onClick={onOpen}
      className={cn(
        "grid min-h-10 w-full grid-cols-[3.25rem_minmax(0,1fr)_minmax(0,1fr)] items-stretch border-b text-left last:border-b-0 hover:bg-muted/60",
        late && "shadow-[inset_3px_0_0_var(--aov-warning)]",
        open && "outline-2 -outline-offset-2 outline-primary",
      )}
    >
      <span className={cn("type-meta flex items-center pl-3 tabular-nums", late && "text-(--aov-warning)")}>
        {match.scheduledAt
          ? formatInZone(match.scheduledAt, ws.plan.timezone, { hour: "2-digit", minute: "2-digit" })
          : "–"}
      </span>
      {half("a")}
      {half("b")}
    </button>
  )
}

const sideLabel = (ws: Workspace, match: PlannedMatch, which: "a" | "b") => {
  const id = which === "a" ? ws.resolved.get(match.key)?.teamAId : ws.resolved.get(match.key)?.teamBId
  return id ? ws.team(id).name : slotText(match[which], ws.plan, ws.teams)
}
