import { useLayoutEffect, useRef, useState, type RefObject } from "react"
import { Link } from "react-router"
import type { CompetitionView } from "@aov/community-contracts"
import { dayKeyInZone, useUserTimeZone } from "@aov/ui/lib/time-zone"
import { Abbr, BestOf } from "../../../components/abbr"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { matchUnderway, matchWinner } from "../../../lib/competition-model"
import { competitionMatchHref, planZone, type CompetitionMatch } from "../../../lib/match-model"
import { dayRuns, matchClock } from "../../../lib/match-time"
import type { SwissExit, SwissGroup, SwissMap as Map } from "../../../lib/swiss-map"
import { useNow } from "../../../lib/use-now"
import { TeamTag } from "./team-tag"
import "./swiss-map.css"

const sideTeam = (entry: CompetitionMatch, side: "a" | "b") =>
  (side === "a" ? entry.result?.teamAId : entry.result?.teamBId) || entry.match[side].teamId || null

const record = (won: number, lost: number) => `${won}-${lost}`

/**
 * A match of a group as a line of the sheet: its two teams, or a blank for each side still to be drawn, and between them
 * the score once there is one, LIVE while it is on, else its hour where it has one. The middle opens the match.
 */
function Row({ view, entry, now }: { view: CompetitionView; entry: CompetitionMatch; now: number }) {
  const { text, languageTag } = useStreamLocale()
  const timeZone = useUserTimeZone()
  const won = matchWinner(entry)
  const [a, b] = [sideTeam(entry, "a"), sideTeam(entry, "b")]
  const live = !won && matchUnderway(entry, now)
  const start = Date.parse(entry.match.scheduledAt ?? "")
  const scored = entry.result?.scoreA != null && entry.result.scoreB != null
  const middle = scored
    ? `${entry.result!.scoreA}–${entry.result!.scoreB}`
    : live
      ? "LIVE"
      : Number.isNaN(start)
        ? "vs"
        : matchClock(start, timeZone, languageTag)
  const side = (team: string | null, key: "a" | "b") => (
    <span data-won={won === key || undefined} data-lost={(won && won !== key) || undefined}>
      {team ? <TeamTag view={view} id={team} small /> : <i className="tn-swiss-blank" aria-hidden="true" />}
    </span>
  )
  return (
    <li data-live={live || undefined} data-open={(!a && !b) || undefined}>
      {side(a, "a")}
      <Link
        to={competitionMatchHref(view.id, entry.match.key)}
        aria-label={text("Xem trận", "Open the match")}
        className="tn-swiss-score"
        data-state={scored ? "score" : live ? "live" : Number.isNaN(start) ? "open" : "time"}
      >
        {middle}
      </Link>
      {side(b, "b")}
    </li>
  )
}

/**
 * A group of a round, as the organizer's sheet draws it: a box for each day it plays, the first headed by its record,
 * each with its best-of and its day, a line for every match, drawn or not; the teams that wait to be drawn close it.
 */
function Group({ view, group, now, today }: { view: CompetitionView; group: SwissGroup; now: number; today: string }) {
  const { text, languageTag } = useStreamLocale()
  const lean = group.won > group.lost ? "up" : group.won < group.lost ? "down" : "even"
  const teams = view.content.teams
  const sittings = group.sittings.length ? group.sittings : [{ day: null, bestOf: group.bestOf, matches: [] }]
  return (
    <div className="tn-swiss-record" data-lean={lean} data-record={record(group.won, group.lost)}>
      {sittings.map((sitting, index) => (
        <section key={sitting.day ?? "open"} className="tn-swiss-group" data-sitting="">
          <header>
            {index === 0 && (
              <strong>
                <Abbr
                  short={`${group.won}–${group.lost}`}
                  long={text(
                    `Nhóm ${group.won} thắng, ${group.lost} thua`,
                    `Group of ${group.won} won, ${group.lost} lost`,
                  )}
                />
              </strong>
            )}
            <span>
              {sitting.bestOf.map((games) => (
                <BestOf key={games} games={games} />
              ))}
              {sitting.day && (
                <small data-today={sitting.day === today || undefined}>{dayRuns([sitting.day], languageTag)}</small>
              )}
            </span>
          </header>
          {sitting.matches.length > 0 && (
            <ul>
              {sitting.matches.map((entry) => (
                <Row key={entry.match.key} view={view} entry={entry} now={now} />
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

/** A record that ends a team's stage: the teams that reached it, then a slot for every place still open, in one line. */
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

/**
 * The lines of the sheet, drawn the way the organizer draws them: from the middle of a round one line into the gap, where
 * a bar runs the height of the next round and meets every record of it at its head. They are measured from the cards as
 * they stand, and again whenever the sheet changes size.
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
      const columns = [...box.querySelectorAll("[data-column]")].map((column) =>
        [...column.querySelectorAll("[data-record]")].map((card) => {
          const rect = card.getBoundingClientRect()
          const head = (card.querySelector("header") ?? card).getBoundingClientRect()
          return {
            left: x(rect.left),
            right: x(rect.right),
            top: y(rect.top),
            bottom: y(rect.bottom),
            head: y(head.top + head.height / 2),
          }
        }),
      )
      const paths: string[] = []
      columns.forEach((from, index) => {
        const to = columns[index + 1]
        if (!from.length || !to?.length) return
        const start = Math.max(...from.map(({ right }) => right))
        const end = Math.min(...to.map(({ left }) => left))
        if (end <= start) return
        const turn = Math.round(start + (end - start) / 2)
        const middle = Math.round(
          (Math.min(...from.map(({ top }) => top)) + Math.max(...from.map(({ bottom }) => bottom))) / 2,
        )
        const heads = to.map(({ head }) => head)
        paths.push(
          [
            `M${start} ${middle}H${turn}`,
            `M${turn} ${Math.min(middle, ...heads)}V${Math.max(middle, ...heads)}`,
            ...to.map(({ left, head }) => `M${turn} ${head}H${left}`),
          ].join(""),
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
 * the teams that share a record spread down its height, a box for every day a group plays and a line for every match
 * with its hour or its score, the records that send teams on or out among them; between the columns the lines that lead
 * each round into the next. On a phone the columns slide sideways.
 */
export function SwissMap({ view, map }: { view: CompetitionView; map: Map }) {
  const { text } = useStreamLocale()
  const now = useNow()
  const today = dayKeyInZone(now, planZone(view.content.plan))
  const sheet = useRef<HTMLDivElement>(null)
  const ties = useTies(sheet, map)
  return (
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
              <Group key={record(group.won, group.lost)} view={view} group={group} now={now} today={today} />
            ))}
            {column.out.map((exit) => (
              <Exit key={record(exit.won, exit.lost)} view={view} exit={exit} />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
