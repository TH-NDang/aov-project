import type { CompetitionView } from "@aov/community-contracts"
import { Link } from "react-router"
import { BanSign } from "@aov/ui/components/draft-marks"
import { RankBadge, medalOf } from "@aov/ui/components/rank-badge"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { clubBans, clubHeroes, stageTallies, type StageColumn } from "../../../lib/club-model"
import { gamesText, ofMatches, recordText } from "../../../lib/feed-words"
import { stageName } from "../../../lib/match-labels"
import { statsHref } from "../../../lib/statistics-routes"
import { teamMatches, teamTally, type TeamRecord } from "../../../lib/team-draft-model"
import { GameCells } from "./game-marks"
import { HeroPortrait } from "./hero-portrait"
import type { StatsData } from "./stats-data"
import "./club-row.css"

/** Heroes a line shows of those a team picks, and of those it bans more than the others. */
const PICKS = 5
const BANS = 3

/** The room the places of a list take before the crests: one for places such as "5–6", more for "13–16". */
export type PlaceRoom = "narrow" | "wide"

/** The room the places of a list need, none while it knows no place. */
export const placeRoom = (places: Iterable<string>): PlaceRoom | undefined => {
  const all = [...places]
  return all.length ? (all.some((place) => place.length > 3) ? "wide" : "narrow") : undefined
}

/** The name of a stage of the plan, or a word for games of none. */
function useStageName(view: CompetitionView) {
  const { text } = useStreamLocale()
  return (code: string | null) => {
    const stage = view.content.plan.stages.find((item) => item.code === code)
    return stage ? stageName(stage.name) : text("Khác", "Other")
  }
}

/** The widths of the stage columns, as long as their longest seasons; the lines and the head share them. */
export const stageTracks = (columns: StageColumn[]) =>
  columns.map(({ most }) => `minmax(0, ${Math.max(1, most)}fr)`).join(" ")

/**
 * What the columns of the list hold, once over its first line, so that no line repeats it: the stages by name, and
 * what the numbers by the heroes count. On a narrower page, where the lines stack their parts, the same words stand in
 * one key over the list.
 */
export function ClubRowHead({
  view,
  columns,
  heroes,
  room,
}: {
  view: CompetitionView
  columns: StageColumn[]
  heroes: boolean
  room?: PlaceRoom
}) {
  const { text } = useStreamLocale()
  const nameOf = useStageName(view)
  const picks = text("Hay chọn (số trận)", "Usual picks (matches)")
  const bans = text("Cấm hơn đội khác (ván)", "Banned more than others (games)")
  const stages = columns.map(({ code }) => nameOf(code))
  return (
    <>
      <div className="tn-club-row-head" data-heroes={heroes || undefined} data-placed={room} aria-hidden="true">
        <span>{text("Đội", "Team")}</span>
        <span className="tn-club-row-stages">
          {stages.map((name, index) => (
            <span key={index}>{name}</span>
          ))}
        </span>
        {heroes && (
          <>
            <span>{picks}</span>
            <span>{bans}</span>
          </>
        )}
      </div>
      <p className="tn-club-row-key" aria-hidden="true">
        <span>{text(`Thắng–thua: ${stages.join(", ")}`, `Won–lost: ${stages.join(", ")}`)}</span>
        {heroes && (
          <>
            <span>{picks}</span>
            <span>
              <BanSign className="tn-club-row-sign" />
              {bans}
            </span>
          </>
        )}
      </p>
    </>
  )
}

/** A team's games won and lost in each stage of the list, in the stage's column; a stage it did not play stays empty. */
function StageCells({ record, columns }: { record: TeamRecord; columns: StageColumn[] }) {
  const tallies = stageTallies(record)
  return (
    <span className="tn-club-row-season" aria-hidden="true">
      {columns.map(({ code, most }) => {
        const tally = tallies.get(code)
        return (
          <span key={code ?? ""} className="tn-club-row-stage">
            {tally && (
              <>
                <span className="tn-club-row-bar">
                  <GameCells wins={tally.wins} losses={tally.losses} unit={0} whole={most} height={8} />
                </span>
                <span className="tn-club-row-score">
                  <b>{tally.wins}</b>–{tally.losses}
                </span>
              </>
            )}
          </span>
        )
      })}
    </span>
  )
}

/**
 * One team of the list on a line: the place it finished in, its games won and lost stage by stage, the heroes it picks
 * in most of its matches and those it bans more than the others do, each number on its hero; what the columns hold is
 * said once over the list. A stage's bars are as long as the team's share of the longest season of that stage, so
 * that the seasons compare. The whole line opens the team.
 */
export function ClubRow({
  data: { view, feed, period },
  record,
  columns,
  heroes,
  place,
  room,
}: {
  data: StatsData
  record: TeamRecord
  /** The stages of the list, as its columns. */
  columns: StageColumn[]
  /** Whether the games of the competition name their heroes. */
  heroes: boolean
  /** The place the team finished in, as the table writes it, such as "5–6". */
  place?: string
  /** The room of the places, while the list knows any; a line without a place of its own keeps it empty. */
  room?: PlaceRoom
}) {
  const { text, languageTag } = useStreamLocale()
  const team = view.content.teams[record.teamId]
  const name = team?.name || text("Đội chưa có thông tin", "No team information yet")
  const { wins, losses } = teamTally(record)
  const matches = teamMatches(record)
  const picks = clubHeroes(record).slice(0, PICKS)
  const bans = clubBans(feed, record, "own", BANS)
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
      <StageCells record={record} columns={columns} />
      {heroes && (
        <>
          {picks.length > 0 && (
            <span className="tn-club-row-faces" data-kind="picks">
              <span className="tn-club-row-face-list">
                {picks.map((pick) => (
                  <span
                    key={pick.hero.key}
                    className="tn-club-row-face"
                    title={text(
                      `${pick.hero.name}: chọn ở ${pick.matches}/${matches} trận`,
                      `${pick.hero.name}: picked in ${pick.matches} of ${matches} matches`,
                    )}
                  >
                    <HeroPortrait hero={pick.hero} />
                    <small>{pick.matches}</small>
                  </span>
                ))}
              </span>
            </span>
          )}
          {bans.length > 0 && (
            <span className="tn-club-row-faces" data-kind="bans">
              <span className="tn-club-row-face-list">
                <BanSign className="tn-club-row-sign" />
                {bans.map((ban) => (
                  <span
                    key={ban.hero.key}
                    className="tn-club-row-face"
                    title={text(
                      `${ban.hero.name}: cấm ${ban.games} ván`,
                      `${ban.hero.name}: banned in ${gamesText(ban.games, text, languageTag)}`,
                    )}
                  >
                    <HeroPortrait hero={ban.hero} banned />
                    <small>{ban.games}</small>
                  </span>
                ))}
              </span>
            </span>
          )}
        </>
      )}
    </Link>
  )
}
