import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode, type RefObject } from "react"
import { Link } from "react-router"
import { legName } from "@aov/community-contracts/stage-legs"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@aov/ui/components/hover-card"
import { LocalTime } from "@aov/ui/components/local-time"
import { PublicDrawer, PublicDrawerContent } from "@aov/ui/components/public-overlay"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { dayKeyInZone, formatCalendarDate, useUserTimeZone } from "@aov/ui/lib/time-zone"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { bracketRoundName } from "../../../lib/bracket-model"
import { matchUnderway } from "../../../lib/competition-model"
import { stageName } from "../../../lib/match-labels"
import { competitionMatchHref, matchState, type CompetitionMatch } from "../../../lib/match-model"
import { matchSides, type MatchSide } from "../../../lib/match-schedule"
import { dayMonth } from "../../../lib/match-time"
import { openingBox, openingPart, type RoundBox, type RoundPart } from "../../../lib/schedule-rounds"
import { useNow } from "../../../lib/use-now"
import { MatchPeek } from "./match-peek"
import "./schedule-rounds.css"

type Say = (vi: string, en: string) => string

const clockTime: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit" }

/** The first and last of some days, "05/09 – 06/09", or the one day. */
const dayRange = (days: string[], languageTag: string) =>
  [...new Set([days[0], days.at(-1)])]
    .filter((day) => day != null)
    .map((day) => dayMonth(day, languageTag))
    .join(" – ")

/** A part's name: the leg of a league, with its stage where the plan plays more than one league in legs. */
export function partName(part: RoundPart, parts: RoundPart[], text: Say) {
  const stage = stageName(part.stage.name)
  if (part.leg == null) return stage
  const leg = legName(part.leg, part.legs, text)
  const legged = new Set(parts.filter((other) => other.leg != null).map((other) => other.stage.code))
  return legged.size > 1 ? `${stage} · ${leg}` : leg
}

/** What a box is called: its round, week or match day, its round of the bracket, its day, or its stage. */
function boxName(box: RoundBox, part: RoundPart, text: Say, languageTag: string) {
  if (box.kind === "ROUND") return text(`Vòng ${box.number}`, `Round ${box.number}`)
  if (box.kind === "WEEK") return text(`Tuần ${box.number}`, `Week ${box.number}`)
  if (box.kind === "MATCHDAY") return text(`Ngày thi đấu ${box.number}`, `Matchday ${box.number}`)
  if (box.kind === "BRACKET" && box.round) return bracketRoundName(box.round, languageTag)
  if (box.kind === "DAY" && box.days[0]) return formatCalendarDate(box.days[0], { weekday: "long" }, languageTag)
  return stageName(part.stage.name)
}

/** Which rounds a part spans ("rounds 1–9"), where its boxes are numbered alike. */
function roundSpan(part: RoundPart, text: Say) {
  const [first, last] = [part.boxes[0]!, part.boxes.at(-1)!]
  if (first.kind !== last.kind || !first.number || !last.number) return null
  const span = first.number === last.number ? `${first.number}` : `${first.number}–${last.number}`
  if (first.kind === "ROUND") return text(`vòng ${span}`, `rounds ${span}`)
  if (first.kind === "WEEK") return text(`tuần ${span}`, `weeks ${span}`)
  if (first.kind === "MATCHDAY") return text(`ngày ${span}`, `matchdays ${span}`)
  return null
}

/** Short name, logo and score of one side; the side that won is tinted to its half of the row. */
function Side({ side }: { side: MatchSide }) {
  return (
    <span
      className="tn-roundbox-side"
      data-side={side.side}
      data-won={side.won || undefined}
      data-lost={side.lost || undefined}
      data-open={!side.known || undefined}
    >
      <b title={side.fullName}>{side.brief}</b>
      {side.known && <StreamImage src={side.logoUrl} darkSrc={side.logoDarkUrl} logo name={side.name} />}
      <span className="tn-roundbox-score">{side.score ?? "–"}</span>
    </span>
  )
}

/**
 * One match on a line of a round: its time, then both teams facing each other across their scores. Pointing at it
 * shows the match at a glance; on a phone a tap opens that in a sheet (`onPeek`), where the way on to its page is.
 */
function RoundMatch({ entry, onPeek }: { entry: CompetitionMatch; onPeek?: (entry: CompetitionMatch) => void }) {
  const { text, languageTag } = useStreamLocale()
  const now = useNow()
  const { match, competition } = entry
  const [a, b] = matchSides(entry, languageTag)
  const live = matchUnderway(entry, now)
  const peek = (event: MouseEvent) => {
    if (!onPeek || event.metaKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    onPeek(entry)
  }
  const said =
    a.score != null && b.score != null
      ? `${a.fullName} ${a.score}–${b.score} ${b.fullName}`
      : text(`${a.fullName} gặp ${b.fullName}`, `${a.fullName} vs ${b.fullName}`)
  const row = (
    <Link
      className="tn-roundbox-match"
      to={competitionMatchHref(competition.id, match.key)}
      onClick={peek}
      aria-label={said}
      data-live={live || undefined}
      data-pending={matchState(entry, now) === "PENDING" || undefined}
    >
      <span className="tn-roundbox-time">
        {live ? (
          <em>{text("Trực tiếp", "Live")}</em>
        ) : (
          <LocalTime
            value={match.scheduledAt}
            sourceTimeZone={competition.content.plan.timezone}
            format={clockTime}
            locale={languageTag}
            fallback="–"
          />
        )}
      </span>
      <Side side={a} />
      <Side side={b} />
    </Link>
  )
  if (onPeek) return row
  return (
    <HoverCard openDelay={280} closeDelay={120}>
      <HoverCardTrigger asChild>{row}</HoverCardTrigger>
      <HoverCardContent side="right" align="start" sideOffset={10} collisionPadding={12} className="tn-peek-card">
        <MatchPeek entry={entry} />
      </HoverCardContent>
    </HoverCard>
  )
}

/** The matches of a box under the day they are played on, where a box spans more than one. */
function dayGroups(box: RoundBox, timeZone: string) {
  const groups: { day: string | null; entries: CompetitionMatch[] }[] = []
  for (const entry of box.entries) {
    const at = Date.parse(entry.match.scheduledAt || "")
    const day = Number.isNaN(at) ? null : dayKeyInZone(at, timeZone)
    const last = groups.at(-1)
    if (last && last.day === day) last.entries.push(entry)
    else groups.push({ day, entries: [entry] })
  }
  return groups
}

function Box({
  box,
  part,
  next,
  onPeek,
}: {
  box: RoundBox
  part: RoundPart
  next: boolean
  onPeek?: (entry: CompetitionMatch) => void
}) {
  const { text, languageTag } = useStreamLocale()
  const timeZone = useUserTimeZone()
  const groups = dayGroups(box, timeZone)
  const titled = box.kind !== "DAY" && groups.length > 1
  return (
    <section
      className="tn-roundbox"
      data-box={box.key}
      data-next={next || undefined}
      aria-label={boxName(box, part, text, languageTag)}
    >
      <header className="tn-roundbox-head">
        <h3>{boxName(box, part, text, languageTag)}</h3>
        {box.kind !== "DAY" && box.days.length > 0 && <span>{dayRange(box.days, languageTag)}</span>}
      </header>
      {groups.map((group, index) => (
        <div key={`${group.day}:${index}`} className="tn-roundbox-day">
          {titled && (
            <p>
              {group.day
                ? `${formatCalendarDate(group.day, { weekday: "long" }, languageTag)} · ${dayMonth(group.day, languageTag)}`
                : text("Chờ xếp lịch", "To be scheduled")}
            </p>
          )}
          <ol>
            {group.entries.map((entry) => (
              <li key={entry.match.key}>
                <RoundMatch entry={entry} onPeek={onPeek} />
              </li>
            ))}
          </ol>
        </div>
      ))}
    </section>
  )
}

/** How many rows of boxes a wide screen shows before the rest folds away, and how much of the next row shows faded. */
const SHOWN_ROWS = 2
const PEEK = 76

/** The part of a folded frame in view: from where, how tall, how many rounds stay out of it, and whether some below. */
type Fold = { top: number; height: number; hidden: number; below: boolean }

/**
 * Folds a wide screen's frame of boxes to two rows, the rows of the round given (the match on now or next) where it
 * lies further down, with the edge of the next row fading out under them. Opening it shows every round, the box at
 * the top of the fold kept where it stood on the page; folding it again brings the frame back into view.
 */
function useFold(row: RefObject<HTMLDivElement | null>, enabled: boolean, start: string | null, version: string) {
  const [open, setOpen] = useState(false)
  const [fold, setFold] = useState<Fold | null>(null)
  const kept = useRef<{ key: string; y: number } | null>(null)
  useLayoutEffect(() => {
    const frame = row.current
    if (!frame || !enabled) return setFold(null)
    if (open) return
    const measure = () => {
      const origin = frame.getBoundingClientRect().top - frame.scrollTop
      const boxes = [...frame.querySelectorAll<HTMLElement>("[data-box]")].map((box) => ({
        box,
        top: Math.round(box.getBoundingClientRect().top - origin),
      }))
      const rows = [...new Set(boxes.map(({ top }) => top))].sort((x, y) => x - y)
      if (rows.length <= SHOWN_ROWS) return setFold(null)
      const asked = boxes.find(({ box }) => box.dataset.box === start)
      const first = Math.min(Math.max(0, asked ? rows.indexOf(asked.top) : 0), rows.length - SHOWN_ROWS)
      // A fold that starts further down keeps the name of its part over it.
      const head = boxes
        .find(({ top }) => top === rows[first])
        ?.box.closest(".tn-rounds-part")
        ?.querySelector<HTMLElement>(".tn-rounds-part-head")
      const top = first === 0 ? 0 : rows[first]! - (head?.offsetHeight ?? 0) - 8
      const after = rows[first + SHOWN_ROWS]
      const bottom = after == null ? frame.scrollHeight : after + PEEK
      const hidden = boxes.filter(({ top }) => top < rows[first]! || (after != null && top >= after)).length
      setFold((now) =>
        now && now.top === top && now.height === bottom - top && now.hidden === hidden
          ? now
          : { top, height: bottom - top, hidden, below: after != null },
      )
    }
    measure()
    if (typeof ResizeObserver === "undefined") return
    const watch = new ResizeObserver(measure)
    watch.observe(frame)
    for (const part of frame.querySelectorAll(".tn-rounds-part")) watch.observe(part)
    return () => watch.disconnect()
  }, [row, enabled, start, version, open])
  // The fold stands at its place in the frame, which does not scroll by itself.
  useLayoutEffect(() => {
    if (row.current && fold && !open) row.current.scrollTop = fold.top
  }, [row, fold, open])
  // Once opened or folded the page moves so that what was read stays in sight.
  useLayoutEffect(() => {
    const frame = row.current
    const held = kept.current
    kept.current = null
    if (!frame) return
    if (open && held) {
      const box = frame.querySelector<HTMLElement>(`[data-box="${CSS.escape(held.key)}"]`)
      if (box) window.scrollBy(0, box.getBoundingClientRect().top - held.y)
    } else if (!open) {
      const top = frame.getBoundingClientRect().top
      if (top < 0) window.scrollBy(0, top - 120)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  const toggle = () => {
    const frame = row.current
    if (frame && !open) {
      const edge = frame.getBoundingClientRect().top
      const box = [...frame.querySelectorAll<HTMLElement>("[data-box]")].find(
        (item) => item.getBoundingClientRect().bottom > edge + 1,
      )
      if (box?.dataset.box) kept.current = { key: box.dataset.box, y: box.getBoundingClientRect().top }
    }
    setOpen(!open)
  }
  return { open, fold: open ? null : fold, folds: fold != null, toggle }
}

/**
 * A schedule read by rounds, as league sites lay it out: one small box for each round with its days, every match on
 * one line, the side that won tinted. The latest comes first (the owner's choice): the last part, a league's second
 * leg or the stage after it, then the one before, each under its name, which stays in sight while its rounds pass, and
 * in each its last round first. There is no switch between parts. On a wide screen the boxes fill the width in columns,
 * two rows of them shown and the rest folded under a fade until asked for; on a phone they stand in one row that a
 * finger swipes, one in view with the edge of the next. Either opens on the round of the match on now or next, or at
 * the latest round once every match is played.
 */
export function ScheduleRounds({
  parts,
  upcoming,
  title,
}: {
  parts: RoundPart[]
  upcoming: (entry: CompetitionMatch) => boolean
  /** What names the row, over it. */
  title?: ReactNode
}) {
  const { text, languageTag } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const [peek, setPeek] = useState<CompetitionMatch | null>(null)
  const row = useRef<HTMLDivElement>(null)
  const ahead = parts.some((part) => part.boxes.some((box) => box.entries.some(upcoming)))
  const opening = ahead ? openingPart(parts, upcoming) : null
  const next = opening ? openingBox(opening, upcoming) : null
  // A phone's row opens on the round of the match on now or next, and again when the rounds shown change.
  const opened = `${parts.map((part) => part.key).join(",")}:${next?.key ?? ""}`
  useEffect(() => {
    const scroller = row.current
    if (!scroller || !compact) return
    const box = next && scroller.querySelector<HTMLElement>(`[data-box="${CSS.escape(next.key)}"]`)
    const left = box
      ? box.getBoundingClientRect().left - scroller.getBoundingClientRect().left + scroller.scrollLeft
      : 0
    scroller.scrollTo({ left })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, compact])
  const { open, fold, folds, toggle } = useFold(row, !compact, next?.key ?? null, opened)
  const named = parts.length > 1 || parts.some((part) => part.leg != null)
  return (
    <div className="tn-rounds">
      {title}
      <div
        ref={row}
        className="tn-rounds-row"
        data-phone={compact || undefined}
        data-folded={fold ? (fold.below ? "below" : "above") : undefined}
        style={fold ? { maxHeight: fold.height } : undefined}
      >
        {[...parts].reverse().map((part) => {
          const span = roundSpan(part, text)
          return (
            <section key={part.key} className="tn-rounds-part" aria-label={partName(part, parts, text)}>
              {named && (
                <header className="tn-rounds-part-head">
                  <b>{partName(part, parts, text)}</b>
                  {part.days.length > 0 && (
                    <small>
                      {dayRange(part.days, languageTag)}
                      {span && ` · ${span}`}
                    </small>
                  )}
                </header>
              )}
              <div className="tn-rounds-boxes">
                {[...part.boxes].reverse().map((box) => (
                  <Box
                    key={box.key}
                    box={box}
                    part={part}
                    next={box.key === next?.key}
                    onPeek={compact ? setPeek : undefined}
                  />
                ))}
              </div>
            </section>
          )
        })}
      </div>
      {folds && (
        <button type="button" className="tn-rounds-more" aria-expanded={open} onClick={toggle}>
          {open
            ? text("Thu gọn", "Show less")
            : text(`Xem thêm ${fold?.hidden ?? ""} vòng`, `Show ${fold?.hidden ?? ""} more rounds`)}
          <StreamIcon name={open ? "chevronUp" : "chevronDown"} size={14} />
        </button>
      )}
      {compact && (
        <PublicDrawer open={peek != null} onOpenChange={(open) => !open && setPeek(null)}>
          <PublicDrawerContent title={text("Xem nhanh trận đấu", "Match at a glance")}>
            {peek && <MatchPeek entry={peek} />}
          </PublicDrawerContent>
        </PublicDrawer>
      )}
    </div>
  )
}
