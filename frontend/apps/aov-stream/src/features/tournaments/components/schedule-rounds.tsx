import { useEffect, useRef, type MouseEvent, type ReactNode } from "react"
import { Link } from "react-router"
import { legName } from "@aov/community-contracts/stage-legs"
import { HoverCard, HoverCardTrigger } from "@aov/ui/components/hover-card"
import { InfoPip } from "@aov/ui/components/info-pip"
import { LocalTime } from "@aov/ui/components/local-time"
import { PublicDrawer, PublicDrawerContent } from "@aov/ui/components/public-overlay"
import { useFold } from "@aov/ui/hooks/use-fold"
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
import { useGlanceSheet } from "../../../lib/use-glance-sheet"
import { useNow } from "../../../lib/use-now"
import { MatchPeek, MatchPeekCard } from "./match-peek"
import "./schedule-rounds.css"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { Tip } from "../../../components/stream-tip"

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
  return legged.size > 1 ? `${stage}, ${leg}` : leg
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
  if (first.kind === "ROUND") return text(`Vòng ${span}`, `Rounds ${span}`)
  if (first.kind === "WEEK") return text(`Tuần ${span}`, `Weeks ${span}`)
  if (first.kind === "MATCHDAY") return text(`Ngày ${span}`, `Matchdays ${span}`)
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
      <Tip label={side.fullName} cut>
        <b>{side.brief}</b>
      </Tip>
      {side.known && <StreamImage src={side.logoUrl} darkSrc={side.logoDarkUrl} logo name={side.name} />}
      <span className="tn-roundbox-score">{side.score ?? "–"}</span>
    </span>
  )
}

/** Opens a match in the sheet; `from` is the line pressed, where the focus goes back once the sheet closes. */
type RoundPeek = (entry: CompetitionMatch, from: HTMLElement) => void

/**
 * One match on a line of a round: its time, then both teams facing each other across their scores, an "i" between
 * them saying there is more to see. Pointing at it shows the match at a glance; on a phone a tap opens that in a sheet
 * (`onPeek`), where the way on to its page is.
 */
function RoundMatch({ entry, onPeek }: { entry: CompetitionMatch; onPeek?: RoundPeek }) {
  const { text, languageTag } = useStreamLocale()
  const now = useNow()
  const { match, competition } = entry
  const [a, b] = matchSides(entry, languageTag)
  const live = matchUnderway(entry, now)
  const peek = (event: MouseEvent) => {
    if (!onPeek || event.metaKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    onPeek(entry, event.currentTarget as HTMLElement)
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
      aria-haspopup={onPeek ? "dialog" : undefined}
      aria-label={said}
      data-live={live || undefined}
      data-pending={matchState(entry, now) === "PENDING" || undefined}
    >
      <span className="tn-roundbox-time">
        {live ? (
          <em>{text("Trực tiếp", "Live")}</em>
        ) : (
          <LocalTime
            className="tn-roundbox-clock"
            value={match.scheduledAt}
            sourceTimeZone={competition.content.plan.timezone}
            format={clockTime}
            locale={languageTag}
            fallback="–"
          />
        )}
      </span>
      <Side side={a} />
      <span className="tn-roundbox-more" aria-hidden="true">
        <InfoPip size={12} />
      </span>
      <Side side={b} />
    </Link>
  )
  if (onPeek) return row
  return (
    <HoverCard openDelay={280} closeDelay={120}>
      <HoverCardTrigger asChild>{row}</HoverCardTrigger>
      <MatchPeekCard entry={entry} offset={10} />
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

function Box({ box, part, next, onPeek }: { box: RoundBox; part: RoundPart; next: boolean; onPeek?: RoundPeek }) {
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
                ? `${formatCalendarDate(group.day, { weekday: "long" }, languageTag)}, ${dayMonth(group.day, languageTag)}`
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
 * One part of the rounds, a leg or a stage: its name over its boxes. On a wide screen it folds on its own to two rows of
 * boxes, those of the round on now or next where that is further down, with a button for the rest under the fade.
 */
function FoldedPart({
  name,
  meta,
  folding,
  start,
  version,
  children,
}: {
  /** Absent where the schedule has one part, which needs no name. */
  name?: string
  /** Its days and the rounds it spans, beside the name. */
  meta: [days: string, rounds: string | null] | []
  folding: boolean
  start: string | null
  version: string
  children: ReactNode
}) {
  const { text } = useStreamLocale()
  const frame = useRef<HTMLElement>(null)
  const { open, fold, folds, toggle } = useFold(frame, { enabled: folding, start, version })
  const label = open
    ? text("Thu gọn", "Show less")
    : text(`Xem thêm ${fold?.hidden ?? ""} vòng`, `Show ${fold?.hidden ?? ""} more rounds`)
  const [days, rounds] = meta
  return (
    <>
      <section
        ref={frame}
        className="tn-rounds-part"
        data-fold-part
        data-folded={fold ? (fold.below ? "below" : "above") : undefined}
        style={fold ? { maxHeight: fold.height } : undefined}
        aria-label={name}
      >
        {name && (
          <header className="tn-rounds-part-head" data-fold-head>
            <b>{name}</b>
            {days && (
              <small>
                <MetaFacts
                  oneLine
                  facts={[
                    { key: "days", icon: <StreamIcon name="calendar" size={13} />, value: days },
                    rounds && { key: "rounds", icon: <StreamIcon name="list" size={13} />, value: rounds },
                  ]}
                />
              </small>
            )}
          </header>
        )}
        <div className="tn-rounds-boxes">{children}</div>
      </section>
      {folds && (
        <button
          type="button"
          className="tn-rounds-more"
          aria-expanded={open}
          aria-label={name && `${label} · ${name}`}
          data-over={fold?.below || undefined}
          onClick={toggle}
        >
          {label}
          <StreamIcon name={open ? "chevronUp" : "chevronDown"} size={14} />
        </button>
      )}
    </>
  )
}

/**
 * A schedule read by rounds, as league sites lay it out: one small box for each round with its days, every match on
 * one line, the side that won tinted. The latest comes first (the owner's choice): the last part, a league's second
 * leg or the stage after it, then the one before, each under its name, which stays in sight while its rounds pass, and
 * in each its last round first. There is no switch between parts. On a wide screen the boxes fill the width in columns,
 * each part folded on its own to two rows with the rest under a fade until asked for; on a phone they stand in one row
 * that a finger swipes, one in view with the edge of the next. Either opens on the round of the match on now or next, or at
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
  const sheet = useGlanceSheet<CompetitionMatch>()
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
  const named = parts.length > 1 || parts.some((part) => part.leg != null)
  return (
    <div className="tn-rounds">
      {title}
      <div ref={row} className="tn-rounds-row" data-phone={compact || undefined}>
        {[...parts].reverse().map((part) => (
          <FoldedPart
            key={part.key}
            name={named ? partName(part, parts, text) : undefined}
            meta={part.days.length > 0 ? [dayRange(part.days, languageTag), roundSpan(part, text)] : []}
            folding={!compact}
            start={next?.key ?? null}
            version={opened}
          >
            {[...part.boxes].reverse().map((box) => (
              <Box
                key={box.key}
                box={box}
                part={part}
                next={box.key === next?.key}
                onPeek={compact ? sheet.show : undefined}
              />
            ))}
          </FoldedPart>
        ))}
      </div>
      {compact && (
        <PublicDrawer {...sheet.root}>
          <PublicDrawerContent title={text("Xem nhanh trận đấu", "Match at a glance")} {...sheet.content}>
            {sheet.shown && <MatchPeek entry={sheet.shown} />}
          </PublicDrawerContent>
        </PublicDrawer>
      )}
    </div>
  )
}
