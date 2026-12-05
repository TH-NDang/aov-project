import { useLayoutEffect, useRef, useState, type MouseEvent, type RefObject } from "react"
import { Link } from "react-router"
import type { CompetitionView } from "@aov/community-contracts"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@aov/ui/components/hover-card"
import { PublicDrawer, PublicDrawerContent } from "@aov/ui/components/public-overlay"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { dayKeyInZone, useUserTimeZone } from "@aov/ui/lib/time-zone"
import { Abbr, BestOf } from "../../../components/abbr"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { matchUnderway, matchWinner } from "../../../lib/competition-model"
import { competitionMatchHref, planZone, type CompetitionMatch } from "../../../lib/match-model"
import { matchSides, type MatchSide } from "../../../lib/match-schedule"
import { dayMonth, matchClock } from "../../../lib/match-time"
import type { SwissExit, SwissGroup, SwissMap as Map } from "../../../lib/swiss-map"
import { useNow } from "../../../lib/use-now"
import { useSidewaysPlace } from "../../../lib/use-sideways-place"
import { DayWhen } from "./day-when"
import { MatchPeek } from "./match-peek"
import { TeamTag } from "./team-tag"
import "./swiss-map.css"

const record = (won: number, lost: number) => `${won}-${lost}`

type Peek = (entry: CompetitionMatch) => void

/** A side of a match line: the team's logo and short name, or a blank while it is still to be drawn. */
function Side({ side }: { side: MatchSide }) {
  return (
    <span
      className="tn-swiss-side"
      data-side={side.side}
      data-won={side.won || undefined}
      data-lost={side.lost || undefined}
    >
      {side.teamId ? (
        <>
          <StreamImage src={side.logoUrl} darkSrc={side.logoDarkUrl} logo name={side.fullName} />
          <b title={side.fullName}>{side.name}</b>
        </>
      ) : (
        <i className="tn-swiss-blank" aria-hidden="true" />
      )}
    </span>
  )
}

/**
 * A match of a group as a line of the sheet: its two teams, or a blank for each side still to be drawn, and between them
 * the score once there is one, LIVE while it is on, else its hour where it has one. The whole line leads to the match;
 * pointing at it shows the match at a glance beside it, and on a phone a tap opens that in a sheet (`onPeek`).
 */
function Row({ entry, now, onPeek }: { entry: CompetitionMatch; now: number; onPeek?: Peek }) {
  const { text, languageTag } = useStreamLocale()
  const timeZone = useUserTimeZone()
  const won = matchWinner(entry)
  const live = !won && matchUnderway(entry, now)
  const start = Date.parse(entry.match.scheduledAt ?? "")
  const scored = entry.result?.scoreA != null && entry.result.scoreB != null
  const state = scored ? "score" : live ? "live" : Number.isNaN(start) ? "open" : "time"
  const middle = scored
    ? `${entry.result!.scoreA}–${entry.result!.scoreB}`
    : live
      ? "LIVE"
      : Number.isNaN(start)
        ? "vs"
        : matchClock(start, timeZone, languageTag)
  const [a, b] = matchSides(entry, languageTag)
  const drawn = !!(a.teamId || b.teamId)
  const peek = (event: MouseEvent) => {
    if (!onPeek || event.metaKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    onPeek(entry)
  }
  const line = (
    <Link
      to={competitionMatchHref(entry.competition.id, entry.match.key)}
      onClick={peek}
      className="tn-swiss-match"
      data-live={live || undefined}
      data-open={!drawn || undefined}
      aria-label={drawn ? undefined : text("Trận chưa bốc cặp", "Match not drawn yet")}
    >
      <Side side={a} />
      <span className="tn-swiss-score" data-state={state}>
        {middle}
      </span>
      <Side side={b} />
    </Link>
  )
  if (onPeek) return <li>{line}</li>
  return (
    <li>
      <HoverCard openDelay={280} closeDelay={120}>
        <HoverCardTrigger asChild>{line}</HoverCardTrigger>
        <HoverCardContent side="right" align="start" sideOffset={14} collisionPadding={12} className="tn-peek-card">
          <MatchPeek entry={entry} />
        </HoverCardContent>
      </HoverCard>
    </li>
  )
}

/**
 * A group of a round in a frame of its own. The group's tag heads it once, with its record and best-of; under it every day
 * it plays has a quieter line of its own, the weekday and date, before a line for each of that day's matches, drawn or
 * not. The teams that wait to be drawn close it. The lines of the sheet meet the frame level with its tag.
 */
function Group({
  view,
  group,
  now,
  today,
  onPeek,
}: {
  view: CompetitionView
  group: SwissGroup
  now: number
  today: string
  onPeek?: Peek
}) {
  const { text, languageTag } = useStreamLocale()
  const timeZone = useUserTimeZone()
  const lean = group.won > group.lost ? "up" : group.won < group.lost ? "down" : "even"
  const teams = view.content.teams
  const sittings = group.sittings.length ? group.sittings : [{ day: null, bestOf: group.bestOf, matches: [] }]
  const mixed = group.bestOf.length > 1
  // How many matches a day holds and the hours they start, in the reader's zone, for the tip of its date.
  const hoursOf = (matches: CompetitionMatch[]) => {
    if (!matches.length) return undefined
    const starts = matches
      .map(({ match }) => Date.parse(match.scheduledAt ?? ""))
      .filter((at) => !Number.isNaN(at))
      .sort((a, b) => a - b)
    const count = text(`${matches.length} trận`, `${matches.length} ${matches.length === 1 ? "match" : "matches"}`)
    if (!starts.length) return text(`${count}, chưa có giờ`, `${count}, hours to come`)
    const [first, last] = [starts[0], starts.at(-1)!].map((at) => matchClock(at, timeZone, languageTag))
    const hours = first === last ? first : `${first}–${last}`
    return text(`${count}, ${hours} theo giờ của bạn`, `${count}, ${hours} your time`)
  }
  return (
    <div className="tn-swiss-record" data-lean={lean} data-record={record(group.won, group.lost)}>
      <header className="tn-swiss-tag">
        <strong>
          <small>{text("Nhóm", "Group")}</small>
          <Abbr
            short={`${group.won}–${group.lost}`}
            long={text(`Nhóm ${group.won} thắng, ${group.lost} thua`, `Group of ${group.won} won, ${group.lost} lost`)}
          />
        </strong>
        {!mixed && group.bestOf[0] != null && (
          <span>
            <BestOf games={group.bestOf[0]} />
          </span>
        )}
      </header>
      {sittings.map((sitting, index) => (
        <section key={sitting.day ?? "open"} className="tn-swiss-sitting" data-sitting="">
          {(sitting.day || mixed) && (
            <h4 className="tn-swiss-day" data-today={sitting.day === today || undefined}>
              {sitting.day && (
                <time dateTime={sitting.day}>
                  <span>
                    <DayWhen day={sitting.day} today={today} more={hoursOf(sitting.matches)} />
                  </span>
                  {dayMonth(sitting.day, languageTag)}
                </time>
              )}
              {mixed &&
                sitting.bestOf.map((games) => (
                  <small key={games}>
                    <BestOf games={games} />
                  </small>
                ))}
            </h4>
          )}
          {sitting.matches.length > 0 && (
            <ul>
              {sitting.matches.map((entry) => (
                <Row key={entry.match.key} entry={entry} now={now} onPeek={onPeek} />
              ))}
            </ul>
          )}
          {index === sittings.length - 1 && group.waiting.length > 0 && (
            <p className="tn-swiss-waiting">
              <span>{text("Chờ bốc cặp", "To be drawn")}</span>
              {group.waiting.map((id) => {
                const team = teams[id]
                const name = team?.shortName || team?.name || id
                return (
                  <span key={id} title={team?.name ?? name}>
                    <StreamImage src={team?.logoUrl} darkSrc={team?.logoDarkUrl} logo name={name} />
                    <span className="sr-only">{name}</span>
                  </span>
                )
              })}
            </p>
          )}
        </section>
      ))}
    </div>
  )
}

/**
 * A record that ends a team's stage, as the sheet's "3-0 Qualified", in a frame of its own: a solid tag, then a line with
 * the teams that reached it and a slot for every place still open.
 */
function Exit({ view, exit }: { view: CompetitionView; exit: SwissExit }) {
  const { text } = useStreamLocale()
  const open = Math.max(0, exit.places - exit.teams.length)
  return (
    <section className="tn-swiss-exit" data-ends={exit.ends} data-record={record(exit.won, exit.lost)}>
      <header>
        <strong>{`${exit.won}–${exit.lost}`}</strong>
        <span>{exit.ends === "ON" ? text("Đi tiếp", "Through") : text("Bị loại", "Out")}</span>
      </header>
      <ul>
        {exit.teams.map((team) => (
          <li key={team}>
            <TeamTag view={view} id={team} small />
          </li>
        ))}
        {Array.from({ length: open }, (_, index) => (
          <li key={`open-${index}`} data-open="" title={text("Chờ đội", "To be decided")}>
            <span className="sr-only">{text("Chờ đội", "To be decided")}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** How round the bends of the sheet's lines are, in pixels. */
const BEND = 6

type Tie = { ends: "won" | "lost" | "from"; path: string }

/**
 * A line from the right edge of a group at `y1` to the left edge of a record at `y2`: across to its lane, up or down
 * it, and across again, both bends rounded. Heights a few pixels apart make one straight line.
 */
function lane(x1: number, y1: number, turn: number, y2: number, x2: number) {
  const fall = y2 - y1
  if (Math.abs(fall) <= 4) return `M${x1} ${y1}H${x2}`
  const bend = Math.min(BEND, Math.abs(fall) / 2, turn - x1, x2 - turn)
  const down = Math.sign(fall)
  return (
    `M${x1} ${y1}H${turn - bend}Q${turn} ${y1} ${turn} ${y1 + down * bend}` +
    `V${y2 - down * bend}Q${turn} ${y2} ${turn + bend} ${y2}H${x2}`
  )
}

/**
 * The lines of the sheet, one for every way a team can go: from each group a line to the record its winners reach
 * and one to the record its losers fall to, so a 1-0 leads to 2-0 and 1-1 and never to 0-2. Lines meet each frame
 * level with its tag, the group's name, so a tall group of many matches does not pull them down into its matches.
 * Winners' lines turn in a lane of their own, nearer the round they leave, losers' in another, so two lines never run
 * on one upright and read as one. They are measured from the frames as they stand, and again whenever the sheet
 * changes size.
 */
function useTies(sheet: RefObject<HTMLDivElement | null>, map: Map) {
  const [ties, setTies] = useState<{ size: [number, number]; paths: Tie[] }>({ size: [0, 0], paths: [] })
  useLayoutEffect(() => {
    const box = sheet.current
    if (!box) return
    const measure = () => {
      const origin = box.getBoundingClientRect()
      const x = (at: number) => Math.round(at - origin.left + box.scrollLeft)
      const y = (at: number) => Math.round(at - origin.top + box.scrollTop)
      const frame = (element: Element) => {
        const rect = element.getBoundingClientRect()
        const tag = (element.querySelector(":scope > header") ?? element).getBoundingClientRect()
        return {
          record: element.getAttribute("data-record") ?? "",
          left: x(rect.left),
          right: x(rect.right),
          level: y(tag.top + tag.height / 2),
        }
      }
      const columns = [...box.querySelectorAll("[data-column]")].map((column) => ({
        // Every record of the round, the ones that end a stage too.
        heads: [...column.querySelectorAll("[data-record]")].map(frame),
        // The groups of the round; the records that end a stage lead nowhere.
        groups: [...column.querySelectorAll("[data-record]:not([data-ends])")].map(frame),
      }))
      const paths: Tie[] = []
      columns.forEach(({ groups }, index) => {
        const heads = columns[index + 1]?.heads ?? []
        if (!groups.length || !heads.length) return
        const start = Math.max(...groups.map(({ right }) => right))
        const end = Math.min(...heads.map(({ left }) => left))
        if (end - start < 12) return
        const turn = { won: Math.round(start + (end - start) / 3), lost: Math.round(start + ((end - start) * 2) / 3) }
        for (const group of groups) {
          const [won, lost] = group.record.split("-").map(Number)
          const goes = { won: record(won + 1, lost), lost: record(won, lost + 1) }
          for (const ends of ["won", "lost"] as const) {
            const head = heads.find((next) => next.record === goes[ends])
            if (head) paths.push({ ends, path: lane(group.right, group.level, turn[ends], head.level, head.left) })
          }
          // The stretch both lines share leaves the frame plain, and they part in their colours.
          paths.push({ ends: "from", path: `M${group.right} ${group.level}H${turn.won - BEND}` })
        }
      })
      // Winners' lines over losers' where they share a stretch, the plain stretch over both.
      const order = { lost: 0, won: 1, from: 2 }
      paths.sort((a, b) => order[a.ends] - order[b.ends])
      setTies({ size: [box.scrollWidth, box.scrollHeight], paths })
    }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(box)
    for (const card of box.querySelectorAll("[data-record]")) watch.observe(card)
    return () => watch.disconnect()
  }, [sheet, map])
  return ties
}

/**
 * A Swiss stage as its organizer's draw sheet lays it out: a column a round, all of one width, each with the groups of
 * the teams that share a record spread down its height, each under its tag, a line for every day it plays and every match
 * with its hour or its score, the records that send teams on or out among them; between the columns the lines that lead
 * each round into the next. Pointing at a match shows it at a glance; on a phone a tap opens that in a sheet, and the
 * columns slide sideways. Back from a match the sheet stands where it was left.
 */
export function SwissMap({ view, map }: { view: CompetitionView; map: Map }) {
  const { text } = useStreamLocale()
  const now = useNow()
  const today = dayKeyInZone(now, planZone(view.content.plan))
  const compact = usePageLayout() === "compact"
  const [peek, setPeek] = useState<CompetitionMatch | null>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const ties = useTies(sheet, map)
  // A first visit opens at the round being played, the first with a match still to be won, when it is out of sight.
  const current = map.columns.findIndex((column) =>
    column.groups.some((group) =>
      group.sittings.some((sitting) => sitting.matches.some((entry) => !matchWinner(entry))),
    ),
  )
  useSidewaysPlace(
    sheet,
    `swiss place:${view.id}`,
    (box) => {
      const column = box.querySelectorAll<HTMLElement>("[data-column]")[current]
      if (!column || current < 1 || column.offsetLeft + column.offsetWidth <= box.clientWidth) return null
      return column.offsetLeft - parseFloat(getComputedStyle(box).paddingLeft || "0")
    },
    map,
  )
  const onPeek = compact ? setPeek : undefined
  return (
    <>
      <div ref={sheet} className="tn-swiss" role="list" aria-label={text("Sơ đồ vòng Swiss", "Swiss stage map")}>
        <svg className="tn-swiss-ties" width={ties.size[0]} height={ties.size[1]} aria-hidden="true">
          {ties.paths.map(({ ends, path }) => (
            <path key={path} d={path} data-ends={ends} />
          ))}
        </svg>
        {map.columns.map((column, index) => (
          <div key={index} className="tn-swiss-column" role="listitem" data-column="">
            <h3>{column.round ? text(`Lượt ${column.round}`, `Round ${column.round}`) : text("Kết thúc", "End")}</h3>
            <div className="tn-swiss-body">
              {column.on.map((exit) => (
                <Exit key={record(exit.won, exit.lost)} view={view} exit={exit} />
              ))}
              {column.groups.map((group) => (
                <Group
                  key={record(group.won, group.lost)}
                  view={view}
                  group={group}
                  now={now}
                  today={today}
                  onPeek={onPeek}
                />
              ))}
              {column.out.map((exit) => (
                <Exit key={record(exit.won, exit.lost)} view={view} exit={exit} />
              ))}
            </div>
          </div>
        ))}
      </div>
      {compact && (
        <PublicDrawer open={peek != null} onOpenChange={(open) => !open && setPeek(null)}>
          <PublicDrawerContent title={text("Xem nhanh trận đấu", "Match at a glance")}>
            {peek && <MatchPeek entry={peek} />}
          </PublicDrawerContent>
        </PublicDrawer>
      )}
    </>
  )
}
