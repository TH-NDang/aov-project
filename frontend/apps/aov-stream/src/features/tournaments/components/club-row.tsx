import { Link } from "react-router"
import type { CompetitionView } from "@aov/community-contracts"
import { BanSign } from "@aov/ui/components/draft-marks"
import { RankBadge, medalOf } from "@aov/ui/components/rank-badge"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { clubBans, clubHeroes, seasonMarks, seasonStages } from "../../../lib/club-model"
import { gamesText, ofMatches, recordText, score } from "../../../lib/feed-words"
import { stageName } from "../../../lib/match-labels"
import { ENOUGH_FOR_SHARE, shareWords } from "../../../lib/shares"
import { statsHref } from "../../../lib/statistics-routes"
import { teamMatches, teamTally, type TeamRecord } from "../../../lib/team-draft-model"
import { GameMarks } from "./game-marks"
import { HeroPortrait } from "./hero-portrait"
import type { StatsData } from "./stats-data"
import "./club-row.css"

/** Heroes a line shows of those a team picks, and of those it bans more than the others. */
const PICKS = 5
const BANS = 3

/** How tall the mark of a game won is. */
const HEIGHT = { wide: 26, compact: 22 }

/** The room the places of a list take before the crests: one for places such as "5–6", more for "13–16". */
export type PlaceRoom = "narrow" | "wide"

/** The room the places of a list need, none while it knows no place. */
export const placeRoom = (places: Iterable<string>): PlaceRoom | undefined => {
  const all = [...places]
  return all.length ? (all.some((place) => place.length > 3) ? "wide" : "narrow") : undefined
}

/** What the columns of the list hold, over its first line. */
export function ClubRowHead({ heroes, room }: { heroes: boolean; room?: PlaceRoom }) {
  const { text } = useStreamLocale()
  return (
    <div className="tn-club-row-head" data-heroes={heroes || undefined} data-placed={room} aria-hidden="true">
      <span>{text("Đội", "Team")}</span>
      <span>{text("Từng ván", "Game by game")}</span>
      {heroes && (
        <>
          <span>{text("Hay chọn, số trận", "Usual picks, in matches")}</span>
          <span>{text("Cấm hơn đội khác", "Bans more often")}</span>
        </>
      )}
    </div>
  )
}

/** The stages of a season under its marks, each named from where its first game stands. */
function Stages({ view, record }: { view: CompetitionView; record: TeamRecord }) {
  return (
    <span className="tn-club-row-stages" aria-hidden="true">
      {seasonStages(record).map(({ code, games }, index) => {
        const stage = view.content.plan.stages.find((item) => item.code === code)
        return (
          <span key={index} style={{ flexBasis: `${(games / record.games.length) * 100}%` }}>
            {stage && stageName(stage.name)}
          </span>
        )
      })}
    </span>
  )
}

/**
 * One team of the list on a line: the place it finished in, its record, every game it played in order, the heroes it
 * picks in most of its matches and those it bans more than the others do. The marks are as long as the team's share of
 * the longest season, so that the seasons compare, and where the list runs through stages each is named under them.
 * The whole line opens the team.
 */
export function ClubRow({
  data: { view, feed, period },
  record,
  most,
  heroes,
  staged,
  place,
  room,
}: {
  data: StatsData
  record: TeamRecord
  /** The games of the team that played most of them. */
  most: number
  /** Whether the games of the competition name their heroes. */
  heroes: boolean
  /** Whether the games of the list run through more than one stage. */
  staged: boolean
  /** The place the team finished in, as the table writes it, such as "5–6". */
  place?: string
  /** The room of the places, while the list knows any; a line without a place of its own keeps it empty. */
  room?: PlaceRoom
}) {
  const { text, languageTag } = useStreamLocale()
  const height = HEIGHT[usePageLayout()]
  const team = view.content.teams[record.teamId]
  const name = team?.name || text("Đội chưa có thông tin", "No team information yet")
  const { wins, losses } = teamTally(record)
  const decided = wins + losses
  const rate = decided >= ENOUGH_FOR_SHARE ? shareWords(wins / decided, text) : null
  const matches = teamMatches(record)
  const picks = clubHeroes(record).slice(0, PICKS)
  const bans = clubBans(feed, record, "own", BANS)
  const marks = seasonMarks(record)
  const placed = place ? text(`, hạng ${place}`, `, place ${place}`) : ""
  const said = [
    `${name}${placed}: ${recordText({ wins, losses }, text)}`,
    picks.length > 0 &&
      text(
        `hay chọn ${picks.map((pick) => `${pick.hero.name} ${ofMatches(pick.matches, matches, text)}`).join(", ")}`,
        `usual picks ${picks.map((pick) => `${pick.hero.name} in ${ofMatches(pick.matches, matches, text)}`).join(", ")}`,
      ),
    bans.length > 0 &&
      text(
        `cấm hơn đội khác ${bans.map((ban) => `${ban.hero.name} ${ban.games} ván`).join(", ")}`,
        `bans more than others ${bans.map((ban) => `${ban.hero.name} in ${gamesText(ban.games, text, languageTag)}`).join(", ")}`,
      ),
  ]
  return (
    <Link
      className="tn-club-row"
      data-heroes={heroes || undefined}
      data-placed={room}
      to={statsHref(view.id, { part: "teams", team: record.teamId, scope: period?.key })}
      aria-label={said.filter(Boolean).join("; ")}
    >
      <span className="tn-club-row-crest">
        {room && (
          <span className="tn-club-row-place">
            {place && (medalOf(place) ? <RankBadge place={place} size={20} /> : place)}
          </span>
        )}
        <StreamImage src={team?.logoUrl} darkSrc={team?.logoDarkUrl} logo name={team?.shortName || name} />
      </span>
      <strong className="tn-club-row-name">{name}</strong>
      <span className="tn-club-row-record">
        <b>{score({ wins, losses })}</b>
        {rate && <small>{text(`, thắng ${rate}`, `, ${rate} won`)}</small>}
      </span>
      <span className="tn-club-row-season">
        <span style={{ width: `${(marks.length / most) * 100}%` }}>
          <GameMarks marks={marks} height={height} fill />
          {staged && <Stages view={view} record={record} />}
        </span>
      </span>
      {heroes && (
        <>
          <span className="tn-club-row-faces" data-kind="picks">
            {picks.map((pick) => (
              <span key={pick.hero.key} title={pick.hero.name}>
                <HeroPortrait hero={pick.hero} />
                <small>
                  {pick.matches}/{matches}
                </small>
              </span>
            ))}
          </span>
          <span className="tn-club-row-faces" data-kind="bans">
            {bans.length > 0 && <BanSign className="tn-club-row-sign" />}
            {bans.map((ban) => (
              <span key={ban.hero.key} title={ban.hero.name}>
                <HeroPortrait hero={ban.hero} banned />
                <small>{ban.games}</small>
              </span>
            ))}
          </span>
        </>
      )}
    </Link>
  )
}
