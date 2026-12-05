import { useEffect, useRef, useState, type ReactNode } from "react"
import { useNavigationType } from "react-router"
import { legName, type PlannedMatch } from "@aov/community-contracts"
import { Check, ChevronDown, ChevronUp } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { useFold } from "@aov/ui/hooks/use-fold"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { dayKeyInZone, formatInZone } from "@aov/ui/lib/time-zone"
import { cn } from "@aov/ui/lib/utils"
import { TeamLogo } from "@/features/esports/components/primitives"
import type { BoxPart, RoundBox } from "../model/round-boxes"
import type { MatchPanelMode } from "../workspace/match-panel"
import { hasScore, slotText } from "../workspace/model"
import { Chip, type Workspace } from "../workspace/parts"
import { resultHalf, resultLogo, resultName, resultScore, sideResult } from "../workspace/result-marks"
import { MatchSheet } from "./match-groups"
import { EditButtons, type StageEditing } from "./schedule-editor"
import "./round-box-grid.css"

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

/** A match that should have been played by now and still has no score. */
const overdue = (ws: Workspace, match: PlannedMatch, now: number) =>
  !hasScore(ws.resolved.get(match.key)) && !!match.scheduledAt && Date.parse(match.scheduledAt) < now

/** Which rounds a part spans ("rounds 10–18" in Vietnamese), where its boxes are numbered alike. */
function roundSpan(boxes: RoundBox[]) {
  const [first, last] = [boxes[0]!, boxes.at(-1)!]
  if (first.kind !== last.kind || !first.number || !last.number) return null
  const span = first.number === last.number ? `${first.number}` : `${first.number}–${last.number}`
  if (first.kind === "ROUND") return `vòng ${span}`
  if (first.kind === "WEEK") return `tuần ${span}`
  if (first.kind === "MATCHDAY") return `ngày ${span}`
  return null
}

/** The box a schedule opens on: the round of the match a link asked for, else the first one still waiting for a score. */
function openingBox(boxes: RoundBox[], asked?: string) {
  const box = asked
    ? boxes.find((entry) => entry.matches.some((match) => match.key === asked))
    : boxes.find((entry) => entry.scored < entry.matches.length)
  return box?.key ?? null
}

/**
 * A league's matches as Stream lays them out, a box to each round: the round's days, then each match on one line with
 * the winner's half tinted. The latest comes first: a league played twice shows its second leg, then its first, each
 * under its name with how far its scores are, and in each its last round first. On a wide screen the boxes fill the
 * width in columns, each leg folded on its own to two rows with the rest under a fade until asked for; on a phone they
 * stand in one row a finger swipes, one in view with the edge of the next. Either opens on the round of the match asked
 * for, else the first one still waiting for a score. A line opens its match in a sheet, which holds every action the detailed
 * list has.
 */
export function RoundBoxGrid({
  ws,
  parts,
  focus,
  focusMode,
  edit,
  editingRound,
}: {
  ws: Workspace
  parts: BoxPart[]
  /** The open match, kept in the address. */
  focus?: string
  focusMode?: MatchPanelMode
  /** The tables to enter a round's results or arrange its matches, for an editor. */
  edit?: StageEditing
  /** The round a table is open over, marked. */
  editingRound?: string
}) {
  const compact = usePageLayout() === "compact"
  const frame = useRef<HTMLDivElement>(null)
  const navigation = useNavigationType()
  // A link scrolls to the match it names once; Back leaves the scroll where it was.
  const [arrivedAt] = useState(() => (navigation === "POP" ? undefined : focus))
  const [now] = useState(() => Date.now())
  const boxes = parts.flatMap((part) => part.boxes)
  const opened = focus ? boxes.flatMap((box) => box.matches).find((match) => match.key === focus) : undefined
  // Where the rounds open is picked again only when other rounds show: a score entered or a match opened leaves the
  // rounds where the reader has them.
  const layout = boxes.map((box) => box.key).join(",")
  const [opening, setOpening] = useState(() => ({ layout, key: openingBox(boxes, arrivedAt) }))
  if (opening.layout !== layout) setOpening({ layout, key: openingBox(boxes) })
  const close = (key: string | null) => ws.keep({ key: key ?? undefined, match: undefined, open: undefined })
  useEffect(() => {
    const row = frame.current
    if (!row || !compact) return
    const box = opening.key && row.querySelector<HTMLElement>(`[data-box="${CSS.escape(opening.key)}"]`)
    const left = box ? box.getBoundingClientRect().left - row.getBoundingClientRect().left + row.scrollLeft : 0
    row.scrollTo({ left })
  }, [compact, opening])

  return (
    <div className="grid min-w-0 gap-2.5">
      <div
        ref={frame}
        className={cn("esp-rounds", compact && "-mx-4 scroll-px-4 px-4 pb-1")}
        data-phone={compact || undefined}
      >
        {[...parts].reverse().map((part) => (
          <FoldedPart key={part.key} part={part} folding={!compact} start={opening.key} version={layout}>
            {[...part.boxes].reverse().map((box) => (
              <Box
                key={box.key}
                ws={ws}
                box={box}
                focus={focus}
                arrivedAt={compact ? undefined : arrivedAt}
                now={now}
                onOpen={close}
                edit={edit}
                editing={box.key === editingRound}
              />
            ))}
          </FoldedPart>
        ))}
      </div>
      {compact && <p className="type-meta text-center">Vuốt ngang qua các vòng, chạm một trận để sửa.</p>}
      {opened && <MatchSheet ws={ws} match={opened} mode={focusMode} onClose={() => close(null)} />}
    </div>
  )
}

/**
 * One leg of a league, or every round of one played once: its name over its boxes. On a wide screen it folds on its own
 * to two rows of boxes, those of the round it opens on where that is further down, with a button for the rest under the fade.
 */
function FoldedPart({
  part,
  folding,
  start,
  version,
  children,
}: {
  part: BoxPart
  folding: boolean
  start: string | null
  version: string
  children: ReactNode
}) {
  const frame = useRef<HTMLElement>(null)
  const { open, fold, folds, toggle } = useFold(frame, { enabled: folding, start, version })
  const span = roundSpan(part.boxes)
  const leg = part.leg
  const name = leg ? legName(leg.leg, leg.count, (vietnamese) => vietnamese) : undefined
  return (
    <>
      <section
        ref={frame}
        className="esp-rounds-part"
        data-fold-part
        data-folded={fold ? (fold.below ? "below" : "above") : undefined}
        style={fold ? { maxHeight: fold.height } : undefined}
        aria-label={name}
      >
        {leg && (
          <header className="esp-rounds-head" data-fold-head>
            <span className="type-label whitespace-nowrap text-primary">{name}</span>
            <span className="type-meta truncate">
              {[daySpan(leg.first, leg.last), span].filter(Boolean).join(" · ")}
            </span>
            <Chip tone={leg.scored === leg.total ? "ok" : "warn"}>
              {leg.scored}/{leg.total}
            </Chip>
          </header>
        )}
        <div className="esp-rounds-boxes">{children}</div>
      </section>
      {folds && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={cn("relative z-[2] justify-self-center rounded-full", fold?.below ? "-mt-[2.875rem]" : "-mt-2")}
          aria-expanded={open}
          aria-label={name && `${open ? "Thu gọn" : `Xem thêm ${fold?.hidden ?? ""} vòng`} của ${name}`}
          onClick={toggle}
        >
          {open ? "Thu gọn" : `Xem thêm ${fold?.hidden ?? ""} vòng`}
          {open ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />}
        </Button>
      )}
    </>
  )
}

function Box({
  ws,
  box,
  focus,
  arrivedAt,
  now,
  onOpen,
  edit,
  editing,
}: {
  ws: Workspace
  box: RoundBox
  focus?: string
  arrivedAt?: string
  now: number
  onOpen: (key: string) => void
  edit?: StageEditing
  editing: boolean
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
    <section
      className={cn("admin-panel min-w-0 overflow-hidden", editing && "border-primary")}
      data-box={box.key}
      aria-label={boxTitle(box)}
    >
      <header className="flex min-h-11 items-center gap-2 border-b py-1.5 pr-1.5 pl-3">
        <span className="flex min-w-0 flex-1 items-baseline gap-2">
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
        {edit && <EditButtons editing={edit.editing} onEdit={edit.onEdit} round={box.key} what={boxTitle(box)} menu />}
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
    // Nearest, so a folded frame keeps its place and only the page moves.
    if (arrived) line.current?.scrollIntoView?.({ block: "nearest" })
  }, [arrived])
  const row = ws.resolved.get(match.key)
  const scored = hasScore(row)
  const half = (which: "a" | "b") => {
    const id = which === "a" ? row?.teamAId : row?.teamBId
    const score = which === "a" ? row?.scoreA : row?.scoreB
    const name = id ? ws.team(id).shortName : slotText(match[which], ws.plan, ws.teams)
    const result = sideResult(row, which)
    return (
      <span
        className={cn(
          "flex min-w-0 items-center gap-1.5 px-2",
          which === "a" && "flex-row-reverse",
          resultHalf(result),
        )}
      >
        <span className={cn("type-body w-4 shrink-0 text-center tabular-nums", resultScore(result))}>
          {scored ? score : ""}
        </span>
        {id ? (
          <TeamLogo team={ws.team(id)} size={20} className={resultLogo(result)} />
        ) : (
          <span className="size-5 shrink-0 rounded bg-muted" />
        )}
        <span
          className={cn("type-body min-w-0 truncate", resultName(result), !id && "text-muted-foreground")}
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
