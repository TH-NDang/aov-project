import type { CSSProperties } from "react"
import { Link } from "react-router"
import type { CompetitionView } from "@aov/community-contracts"
import { Abbr, BestOf } from "../../../components/abbr"
import { useStreamLocale } from "../../../components/stream-locale"
import { matchUnderway, matchWinner } from "../../../lib/competition-model"
import { competitionMatchHref, type CompetitionMatch } from "../../../lib/match-model"
import { dayMonth } from "../../../lib/match-time"
import type { SwissExit, SwissGroup, SwissMap as Map } from "../../../lib/swiss-map"
import { useNow } from "../../../lib/use-now"
import { TeamTag } from "./team-tag"
import "./swiss-map.css"

const sideTeam = (entry: CompetitionMatch, side: "a" | "b") =>
  (side === "a" ? entry.result?.teamAId : entry.result?.teamBId) || entry.match[side].teamId || null

/** A paired match of a group: the two teams, the score once there is one, a red edge while it is on. */
function Pairing({ view, entry, now }: { view: CompetitionView; entry: CompetitionMatch; now: number }) {
  const { text } = useStreamLocale()
  const won = matchWinner(entry)
  const [a, b] = [sideTeam(entry, "a")!, sideTeam(entry, "b")!]
  const score = entry.result?.scoreA != null && entry.result.scoreB != null
  return (
    <li data-live={(!won && matchUnderway(entry, now)) || undefined}>
      <span data-won={won === "a" || undefined} data-lost={won === "b" || undefined}>
        <TeamTag view={view} id={a} />
      </span>
      <Link
        to={competitionMatchHref(view.id, entry.match.key)}
        aria-label={text("Xem trận", "Open the match")}
        className="tn-swiss-score"
      >
        {score ? `${entry.result!.scoreA}–${entry.result!.scoreB}` : text("vs", "vs")}
      </Link>
      <span data-won={won === "b" || undefined} data-lost={won === "a" || undefined}>
        <TeamTag view={view} id={b} />
      </span>
    </li>
  )
}

/** A group of a round: its record, its best-of and days, then its pairings and how many still wait for theirs. */
function Group({ view, group, now }: { view: CompetitionView; group: SwissGroup; now: number }) {
  const { text, languageTag } = useStreamLocale()
  const paired = group.matches.filter((entry) => sideTeam(entry, "a") && sideTeam(entry, "b"))
  const waiting = group.matches.length - paired.length
  const lean = group.won > group.lost ? "up" : group.won < group.lost ? "down" : "even"
  return (
    <section className="tn-swiss-group" data-lean={lean}>
      <header>
        <strong>
          <Abbr
            short={`${group.won}–${group.lost}`}
            long={text(`Nhóm ${group.won} thắng, ${group.lost} thua`, `Group of ${group.won} won, ${group.lost} lost`)}
          />
        </strong>
        <span>
          {group.bestOf.map((games) => (
            <BestOf key={games} games={games} />
          ))}
          {group.days.length > 0 && <small>{group.days.map((day) => dayMonth(day, languageTag)).join(", ")}</small>}
        </span>
      </header>
      {paired.length > 0 && (
        <ul>
          {paired.map((entry) => (
            <Pairing key={entry.match.key} view={view} entry={entry} now={now} />
          ))}
        </ul>
      )}
      {waiting > 0 && (
        <div className="tn-swiss-wait">
          <p>
            {paired.length
              ? text(`+${waiting} trận chờ xếp cặp`, `+${waiting} ${waiting === 1 ? "match" : "matches"} to be paired`)
              : text(`${waiting} trận chờ xếp cặp`, `${waiting} ${waiting === 1 ? "match" : "matches"} to be paired`)}
          </p>
          {group.waiting.length > 0 && (
            <ul aria-label={text("Các đội chờ cặp đấu", "Teams waiting for a pairing")}>
              {group.waiting.map((team) => (
                <li key={team}>
                  <TeamTag view={view} id={team} />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}

/** A record that ends a team's stage: the teams that reached it, or how many places it still holds. */
function Exit({ view, exit }: { view: CompetitionView; exit: SwissExit }) {
  const { text } = useStreamLocale()
  const open = Math.max(0, exit.places - exit.teams.length)
  return (
    <section className="tn-swiss-exit" data-ends={exit.ends}>
      <header>
        <strong>{`${exit.won}–${exit.lost}`}</strong>
        <span>{exit.ends === "ON" ? text("Đi tiếp", "Through") : text("Bị loại", "Out")}</span>
      </header>
      {exit.teams.length > 0 && (
        <ul>
          {exit.teams.map((team) => (
            <li key={team}>
              <TeamTag view={view} id={team} />
            </li>
          ))}
        </ul>
      )}
      {open > 0 && <p>{text(`${open} suất`, `${open} ${open === 1 ? "place" : "places"}`)}</p>}
    </section>
  )
}

/**
 * A Swiss stage as its organizer's draw sheet lays it out: a column a round, each with the groups of the teams that
 * share a record, and between them the records that send teams on or out. On a phone the columns slide sideways.
 */
export function SwissMap({ view, map }: { view: CompetitionView; map: Map }) {
  const { text } = useStreamLocale()
  const now = useNow()
  // A round with pairings drawn needs room for two names and a score; one that waits on them reads in less.
  const widths = map.columns.map(({ groups }) =>
    groups.some((group) => group.matches.some((entry) => sideTeam(entry, "a") && sideTeam(entry, "b")))
      ? "minmax(232px, 1.5fr)"
      : "minmax(160px, 1fr)",
  )
  return (
    <div
      className="tn-swiss"
      role="list"
      aria-label={text("Sơ đồ vòng Swiss", "Swiss stage map")}
      style={{ "--tn-swiss-columns": widths.join(" ") } as CSSProperties}
    >
      {map.columns.map((column, index) => (
        <div key={index} className="tn-swiss-column" role="listitem">
          <h3>{column.round ? text(`Lượt ${column.round}`, `Round ${column.round}`) : text("Kết thúc", "End")}</h3>
          {column.on.map((exit) => (
            <Exit key={`${exit.won}-${exit.lost}`} view={view} exit={exit} />
          ))}
          {column.groups.map((group) => (
            <Group key={`${group.won}-${group.lost}`} view={view} group={group} now={now} />
          ))}
          {column.out.map((exit) => (
            <Exit key={`${exit.won}-${exit.lost}`} view={view} exit={exit} />
          ))}
        </div>
      ))}
    </div>
  )
}
