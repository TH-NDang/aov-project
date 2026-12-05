import { useLayoutEffect, useRef, useState, type MouseEvent, type RefObject } from "react"
import { Link } from "react-router"
import type { CompetitionView } from "@aov/community-contracts"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@aov/ui/components/hover-card"
import { PublicDrawer, PublicDrawerContent } from "@aov/ui/components/public-overlay"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { dayKeyInZone, formatCalendarDate, useUserTimeZone } from "@aov/ui/lib/time-zone"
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
  const lean = group.won > group.lost ? "up" : group.won < group.lost ? "down" : "even"
  const teams = view.content.teams
  const sittings = group.sittings.length ? group.sittings : [{ day: null, bestOf: group.bestOf, matches: [] }]
  const mixed = group.bestOf.length > 1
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
                    {sitting.day === today
                      ? text("Hôm nay", "Today")
                      : formatCalendarDate(sitting.day, { weekday: "long" }, languageTag)}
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

/**
 * The lines across one gap of the sheet: a single upright line, the trunk, down the middle of the gap, from the highest
 * tag on either side to the lowest; a short line from every frame on the left (`from`) and on the right (`to`) meets it
 * level with the frame's tag. The two that reach the trunk's ends bend into it, rounded; the rest meet it square.
 */
function trunk(trunkAt: number, from: { edge: number; level: number }[], to: { edge: number; level: number }[]) {
  // Tags a few pixels apart share one level, so their lines run straight on instead of stepping.
  const snap = new Map<number, number>()
  let shared = -Infinity
  for (const level of [...new Set([...from, ...to].map(({ level }) => level))].sort((a, b) => a - b)) {
    if (level - shared > 4) shared = level
    snap.set(level, shared)
  }
  const ends = [...from, ...to].map(({ edge, level }) => ({ edge, level: snap.get(level) ?? level }))
  const top = Math.min(...ends.map(({ level }) => level))
  const bottom = Math.max(...ends.map(({ level }) => level))
  const room = Math.min(...ends.map(({ edge }) => Math.abs(trunkAt - edge)))
  const bend = Math.min(BEND, (bottom - top) / 2, room)
  const reach = ({ edge, level }: { edge: number; level: number }) => {
    const side = Math.sign(trunkAt - edge)
    if (bend < 1 || (level !== top && level !== bottom)) return `M${edge} ${level}H${trunkAt}`
    const toward = level === top ? 1 : -1
    return `M${edge} ${level}H${trunkAt - side * bend}Q${trunkAt} ${level} ${trunkAt} ${level + toward * bend}`
  }
  return [...ends.map(reach), bottom - top > 2 * bend ? `M${trunkAt} ${top + bend}V${bottom - bend}` : ""].join("")
}

/**
 * The lines of the sheet: each group sits in a frame and the lines meet the frame level with its tag, the group's name,
 * so a tall group of many matches does not pull them down into its matches. In each gap one trunk joins every group of
 * a round to every record of the next, as the organizer's bar does. They are measured from the frames as they stand,
 * and again whenever the sheet changes size.
 */
function useTies(sheet: RefObject<HTMLDivElement | null>, map: Map) {
  const [ties, setTies] = useState<{ size: [number, number]; paths: string[] }>({ size: [0, 0], paths: [] })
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
        return { left: x(rect.left), right: x(rect.right), level: y(tag.top + tag.height / 2) }
      }
      const columns = [...box.querySelectorAll("[data-column]")].map((column) => ({
        // Every record of the round, the ones that end a stage too.
        heads: [...column.querySelectorAll("[data-record]")].map(frame),
        // The groups of the round; the records that end a stage lead nowhere.
        groups: [...column.querySelectorAll("[data-record]:not([data-ends])")].map(frame),
      }))
      const paths: string[] = []
      columns.forEach(({ groups }, index) => {
        const heads = columns[index + 1]?.heads ?? []
        if (!groups.length || !heads.length) return
        const start = Math.max(...groups.map(({ right }) => right))
        const end = Math.min(...heads.map(({ left }) => left))
        if (end - start < 12) return
        paths.push(
          trunk(
            Math.round((start + end) / 2),
            groups.map(({ right, level }) => ({ edge: right, level })),
            heads.map(({ left, level }) => ({ edge: left, level })),
          ),
        )
      })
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
          {ties.paths.map((path) => (
            <path key={path} d={path} />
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
