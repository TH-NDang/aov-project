import { useEffect, useRef, useState, type MouseEvent } from "react"
import { Link } from "react-router"
import { legName } from "@aov/community-contracts/stage-legs"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@aov/ui/components/hover-card"
import { LocalTime } from "@aov/ui/components/local-time"
import { PublicDrawer, PublicDrawerContent } from "@aov/ui/components/public-overlay"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { dayKeyInZone, formatCalendarDate, useUserTimeZone } from "@aov/ui/lib/time-zone"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { bracketRoundName } from "../../../lib/bracket-model"
import { matchUnderway } from "../../../lib/competition-model"
import { stageName } from "../../../lib/match-labels"
import { competitionMatchHref, matchState, type CompetitionMatch } from "../../../lib/match-model"
import { matchSides, type MatchSide } from "../../../lib/match-schedule"
import { dayMonth } from "../../../lib/match-time"
import { openingBox, type RoundBox, type RoundPart } from "../../../lib/schedule-rounds"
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
 * A schedule read by rounds, as league sites lay it out: a switch between the legs of a league and the stages after
 * it, then one small box for each round with its days, every match on one line, the side that won tinted. On a phone
 * the boxes stand in a row that slides, and the numbers of the rounds above it jump to one.
 */
export function ScheduleRounds({
  parts,
  part,
  onPart,
  upcoming,
}: {
  parts: RoundPart[]
  part: RoundPart
  onPart: (key: string) => void
  upcoming: (entry: CompetitionMatch) => boolean
}) {
  const { text, languageTag } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const [peek, setPeek] = useState<CompetitionMatch | null>(null)
  const row = useRef<HTMLDivElement>(null)
  const chips = useRef<HTMLDivElement>(null)
  const next = openingBox(part, upcoming)
  const [shown, setShown] = useState(next?.key ?? null)
  /** How far a box stands from the start of the row's content. */
  const offset = (box: HTMLElement, scroller: HTMLElement) =>
    box.getBoundingClientRect().left - scroller.getBoundingClientRect().left + scroller.scrollLeft
  const jump = (key: string, smooth = true) => {
    const scroller = row.current
    const box = scroller?.querySelector<HTMLElement>(`[data-box="${CSS.escape(key)}"]`)
    if (!box || !scroller) return
    scroller.scrollTo({ left: offset(box, scroller), behavior: smooth ? "smooth" : "auto" })
    setShown(key)
  }
  // A phone opens a part on the round of the match on now or next.
  useEffect(() => {
    if (compact && next) jump(next.key, false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compact, part.key])
  // The number of the round in view stays in sight in its own row, without moving the page.
  useEffect(() => {
    const strip = chips.current
    const chip = strip?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!strip || !chip) return
    const left = offset(chip, strip)
    if (left < strip.scrollLeft || left + chip.offsetWidth > strip.scrollLeft + strip.clientWidth)
      strip.scrollTo({ left: left - 12, behavior: "smooth" })
  }, [shown])
  /** The round in view once the row has slid: the box that starts nearest the row's start. */
  const slid = () => {
    const scroller = row.current
    if (!scroller) return
    const away = (box: HTMLElement) => Math.abs(offset(box, scroller) - scroller.scrollLeft)
    const boxes = [...scroller.querySelectorAll<HTMLElement>("[data-box]")]
    const nearest = boxes.reduce<HTMLElement | null>(
      (best, box) => (!best || away(box) < away(best) ? box : best),
      null,
    )
    if (nearest?.dataset.box) setShown(nearest.dataset.box)
  }
  const numbered = part.boxes.every((box) => box.number > 0)
  return (
    <div className="tn-rounds">
      {parts.length > 1 && (
        <div className="tn-rounds-parts" role="group" aria-label={text("Phần của lịch", "Part of the schedule")}>
          {parts.map((item) => {
            const span = roundSpan(item, text)
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={item.key === part.key}
                onClick={() => onPart(item.key)}
              >
                <b>{partName(item, parts, text)}</b>
                {item.days.length > 0 && (
                  <small>
                    {dayRange(item.days, languageTag)}
                    {span && ` · ${span}`}
                  </small>
                )}
              </button>
            )
          })}
        </div>
      )}
      {compact && numbered && part.boxes.length > 1 && (
        <div ref={chips} className="tn-rounds-jump" role="group" aria-label={text("Đến vòng", "Go to round")}>
          {part.boxes.map((box) => (
            <button key={box.key} type="button" aria-pressed={box.key === shown} onClick={() => jump(box.key)}>
              {box.kind === "BRACKET" && box.round
                ? bracketRoundName(box.round, languageTag)
                : text(`V${box.number}`, `R${box.number}`)}
            </button>
          ))}
        </div>
      )}
      <div
        ref={row}
        className="tn-rounds-boxes"
        data-slide={compact || undefined}
        onScroll={compact ? slid : undefined}
      >
        {part.boxes.map((box) => (
          <Box
            key={box.key}
            box={box}
            part={part}
            next={box.key === next?.key && part.boxes.some((other) => other.entries.some(upcoming))}
            onPeek={compact ? setPeek : undefined}
          />
        ))}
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
