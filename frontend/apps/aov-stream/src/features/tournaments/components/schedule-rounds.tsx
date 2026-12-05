import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react"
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

/**
 * A schedule read by rounds, as league sites lay it out: one small box for each round with its days, every match on
 * one line, the side that won tinted. The boxes stand in one row that slides sideways, two in view on a wide screen and
 * one on a phone, with no switch between parts: the legs of a league and the stages after it follow one another in the
 * row, each under its name, which stays in sight while its rounds pass. The row opens on the round of the match on now
 * or next; on a wide screen two buttons slide it a view at a time.
 */
export function ScheduleRounds({
  parts,
  upcoming,
  title,
}: {
  parts: RoundPart[]
  upcoming: (entry: CompetitionMatch) => boolean
  /** What names the row, set at its start, the buttons that slide it at its end. */
  title?: ReactNode
}) {
  const { text, languageTag } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const [peek, setPeek] = useState<CompetitionMatch | null>(null)
  const row = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ start: true, end: true })
  const opening = openingPart(parts, upcoming)
  const next = opening ? openingBox(opening, upcoming) : null
  const ahead = parts.some((part) => part.boxes.some((box) => box.entries.some(upcoming)))
  /** Whether the row stands at its start or its end, so the button that would go further rests. */
  const measure = () => {
    const scroller = row.current
    if (!scroller) return
    const left = Math.abs(scroller.scrollLeft)
    setEdges({ start: left < 4, end: left + scroller.clientWidth >= scroller.scrollWidth - 4 })
  }
  // The row opens on the round of the match on now or next, and again when the rounds shown change.
  const opened = `${parts.map((part) => part.key).join(",")}:${next?.key ?? ""}`
  useEffect(() => {
    const scroller = row.current
    const box = next && scroller?.querySelector<HTMLElement>(`[data-box="${CSS.escape(next.key)}"]`)
    if (scroller && box)
      scroller.scrollTo({
        left: box.getBoundingClientRect().left - scroller.getBoundingClientRect().left + scroller.scrollLeft,
      })
    measure()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, compact])
  const slide = (way: 1 | -1) => row.current?.scrollBy({ left: way * row.current.clientWidth, behavior: "smooth" })
  const named = parts.length > 1 || parts.some((part) => part.leg != null)
  const sliding = !compact && !(edges.start && edges.end)
  return (
    <div className="tn-rounds">
      {(title || sliding) && (
        <div className="tn-rounds-head">
          {title}
          {sliding && (
            <div className="tn-rounds-slide" role="group" aria-label={text("Xem các vòng", "Browse the rounds")}>
              <button
                type="button"
                aria-label={text("Các vòng trước", "Earlier rounds")}
                disabled={edges.start}
                onClick={() => slide(-1)}
              >
                <StreamIcon name="chevronLeft" size={16} />
              </button>
              <button
                type="button"
                aria-label={text("Các vòng sau", "Later rounds")}
                disabled={edges.end}
                onClick={() => slide(1)}
              >
                <StreamIcon name="chevronRight" size={16} />
              </button>
            </div>
          )}
        </div>
      )}
      <div ref={row} className="tn-rounds-row" data-phone={compact || undefined} onScroll={measure}>
        {parts.map((part) => {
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
                {part.boxes.map((box) => (
                  <Box
                    key={box.key}
                    box={box}
                    part={part}
                    next={ahead && box.key === next?.key}
                    onPeek={compact ? setPeek : undefined}
                  />
                ))}
              </div>
            </section>
          )
        })}
      </div>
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
