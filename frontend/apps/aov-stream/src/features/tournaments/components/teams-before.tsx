import type { CSSProperties } from "react"
import { Link } from "react-router"
import { EntityPageLink, EntityPicture } from "../../../components/go-link"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { TeamName } from "../../../components/team-name"
import { matchWinner } from "../../../lib/competition-model"
import { matchesBefore, meetingsBefore, sideBefore, type SideBefore } from "../../../lib/match-before"
import { competitionMatches, competitionMatchHref, type CompetitionMatch } from "../../../lib/match-model"
import { matchRound, matchSides, type MatchSide } from "../../../lib/match-schedule"
import type { FormMark } from "../../../lib/standings-model"
import { BeforeFigures } from "./before-figures"
import "./teams-before.css"

type Slot = "a" | "b"
type Text = (vi: string, en: string) => string
type Line = { label: string; a: string; b: string; shares?: [number, number]; ahead: Slot | null }

/** How many of each team's latest matches stand under its name. */
const LATEST = 5

const rate = (won: number, lost: number) => (won + lost ? won / (won + lost) : 0)
const ahead = (a: number, b: number): Slot | null => (a === b ? null : a > b ? "a" : "b")

/** The run a team came into the match on, under its name. */
function runWords({ record, streak }: SideBefore, text: Text) {
  const run = Math.abs(streak)
  if (!record.played) return text("Trận đầu tiên ở giải này", "Its first match of the tournament")
  if (streak > 1) return text(`Thắng ${run} trận liền`, `Won ${run} in a row`)
  if (streak < -1) return text(`Thua ${run} trận liền`, `Lost ${run} in a row`)
  return streak > 0
    ? text("Thắng trận gần nhất", "Won its last match")
    : text("Thua trận gần nhất", "Lost its last match")
}

/** A team facing the other, as the heads of a lineup do: its logo, its name and the run it came in on. */
function Head({ team, side, slot }: { team: MatchSide; side: SideBefore; slot: Slot }) {
  const { text } = useStreamLocale()
  return (
    <div className="tn-before-head" data-slot={slot}>
      <EntityPicture kind="TEAM" id={team.teamId}>
        <StreamImage src={team.logoUrl} darkSrc={team.logoDarkUrl} logo name={team.name} />
      </EntityPicture>
      <div>
        <h3>
          <EntityPageLink kind="TEAM" id={team.teamId!} name={team.fullName}>
            <TeamName team={{ name: team.fullName, shortName: team.name }} />
          </EntityPageLink>
        </h3>
        <p data-run={side.streak > 0 ? "won" : side.streak < 0 ? "lost" : undefined}>{runWords(side, text)}</p>
      </div>
    </div>
  )
}

/** What a team counts on a line, by the name of what is counted, with a bar of its share where it has one. */
function Value({ line, slot, team }: { line: Line; slot: Slot; team: MatchSide }) {
  const share = line.shares?.[slot === "a" ? 0 : 1]
  return (
    <span className="tn-before-value" data-slot={slot} data-ahead={line.ahead === slot || undefined}>
      <span className="sr-only">{team.fullName}: </span>
      <strong>{line[slot]}</strong>
      {share != null && (
        <i
          className="tn-before-bar"
          aria-hidden="true"
          style={{ "--share": `${Math.round(share * 100)}%` } as CSSProperties}
        />
      )}
    </span>
  )
}

/** The latest matches of a team, newest first: the score from its side, then whom it played and in which round. */
function Latest({ marks, team, slot }: { marks: FormMark[]; team: MatchSide; slot: Slot }) {
  const { text, languageTag } = useStreamLocale()
  if (!marks.length)
    return (
      <p className="tn-before-none" data-slot={slot}>
        {text("Chưa đấu trận nào", "No match yet")}
      </p>
    )
  return (
    <ol
      className="tn-before-latest"
      data-slot={slot}
      aria-label={text(`Trận gần nhất của ${team.fullName}`, `Latest matches of ${team.fullName}`)}
    >
      {marks.map(({ entry, won }) => {
        const [x, y] = matchSides(entry, languageTag)
        const [own, other] = x.teamId === team.teamId ? [x, y] : [y, x]
        const round = matchRound(entry, languageTag)
        return (
          <li key={entry.match.key}>
            <Link to={competitionMatchHref(entry.competition.id, entry.match.key)} data-won={won || undefined}>
              <span className="tn-before-score">
                <span className="sr-only">{won ? text("Thắng", "Won") : text("Thua", "Lost")} </span>
                {own.score}–{other.score}
              </span>
              <StreamImage src={other.logoUrl} darkSrc={other.logoDarkUrl} logo name={other.name} />
              <span className="tn-before-opponent">
                <span className="sr-only">{text("gặp", "against")} </span>
                <TeamName team={{ name: other.fullName, shortName: other.name }} bare />
              </span>
              {round && <span className="tn-before-round">{round}</span>}
            </Link>
          </li>
        )
      })}
    </ol>
  )
}

/**
 * How the two teams came into the match, facing each other as their lineups do: their records, their meetings, how they
 * stand among the teams of the competition and their latest matches, all from what was played before it.
 */
export function TeamsBefore({ entry }: { entry: CompetitionMatch }) {
  const { text, languageTag } = useStreamLocale()
  const [a, b] = matchSides(entry, languageTag)
  if (!a.teamId || !b.teamId || !a.known || !b.known) return null
  const before = matchesBefore(entry, competitionMatches([entry.competition]))
  const [one, two] = [sideBefore(before, a.teamId, LATEST), sideBefore(before, b.teamId, LATEST)]
  if (!one.record.played && !two.record.played) return null
  const both = one.record.played > 0 && two.record.played > 0
  const met = both ? meetingsBefore(before, a.teamId, b.teamId) : []
  const wins = met.filter((meeting) => meeting.won).length
  const [x, y] = [one.record, two.record]
  const lines: Line[] = [
    {
      label: text("Trận thắng – thua", "Matches won – lost"),
      a: `${x.won}–${x.lost}`,
      b: `${y.won}–${y.lost}`,
      shares: [rate(x.won, x.lost), rate(y.won, y.lost)],
      ahead: ahead(rate(x.won, x.lost), rate(y.won, y.lost)),
    },
    {
      label: text("Ván thắng – thua", "Games won – lost"),
      a: `${x.gamesWon}–${x.gamesLost}`,
      b: `${y.gamesWon}–${y.gamesLost}`,
      shares: [rate(x.gamesWon, x.gamesLost), rate(y.gamesWon, y.gamesLost)],
      ahead: ahead(rate(x.gamesWon, x.gamesLost), rate(y.gamesWon, y.gamesLost)),
    },
    ...(met.length
      ? [
          {
            label: text("Đối đầu", "Head to head"),
            a: `${wins}`,
            b: `${met.length - wins}`,
            ahead: ahead(wins, met.length - wins),
          },
        ]
      : []),
  ]
  return (
    <section className="tn-block" aria-labelledby="teams-before">
      <div className="tn-heading">
        <h2 id="teams-before">
          {text("Hai đội trước trận", "The teams before this match")}{" "}
          <small>{text("trong giải này", "in this tournament")}</small>
        </h2>
      </div>
      <div className="tn-before">
        <Head team={a} side={one} slot="a" />
        <Head team={b} side={two} slot="b" />
        {both && (
          <div className="tn-before-tape">
            {lines.map((line) => (
              <div key={line.label} className="tn-before-row" role="group" aria-label={line.label}>
                <Value line={line} slot="a" team={a} />
                <span className="tn-before-label" aria-hidden="true">
                  {line.label}
                </span>
                <Value line={line} slot="b" team={b} />
              </div>
            ))}
            <p className="tn-before-met">
              {met.length ? (
                met.map(({ entry: meeting }) => {
                  const [first, second] = matchSides(meeting, languageTag)
                  // The score reads in the order of this page's teams, whoever was listed first that time.
                  const [own, other] = first.teamId === a.teamId ? [first, second] : [second, first]
                  const round = matchRound(meeting, languageTag)
                  return (
                    <Link key={meeting.match.key} to={competitionMatchHref(meeting.competition.id, meeting.match.key)}>
                      {round && <span>{round}</span>}
                      <strong>
                        {a.name} {own.score}–{other.score} {b.name}
                      </strong>
                    </Link>
                  )
                })
              ) : (
                <span>{text("Lần đầu gặp nhau ở giải này", "Their first meeting in this tournament")}</span>
              )}
            </p>
          </div>
        )}
        {both && <BeforeFigures entry={entry} teams={[a, b]} awaited={matchWinner(entry) == null} />}
        <p className="tn-before-caption">
          <span>{text("Trận gần nhất", "Latest matches")}</span>
        </p>
        <Latest marks={one.latest} team={a} slot="a" />
        <Latest marks={two.latest} team={b} slot="b" />
      </div>
    </section>
  )
}
