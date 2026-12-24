import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { HeadingHelp } from "../../../components/heading-help"
import { RadarChart, RadarKey } from "../../../components/radar-chart"
import { Explained } from "../../../components/score-per-game"
import { useStreamLocale } from "../../../components/stream-locale"
import { gameFeed } from "../../../lib/game-feed"
import { gamesOf, matchesBefore } from "../../../lib/match-before"
import { competitionMatches, type CompetitionMatch } from "../../../lib/match-model"
import type { MatchSide } from "../../../lib/match-schedule"
import { betterPlace } from "../../../lib/peer-places"
import { teamRecords } from "../../../lib/team-draft-model"
import {
  figureHead,
  figureName,
  teamBeside,
  teamFigure,
  teamPlaceShort,
  teamTold,
} from "../../../lib/team-figure-words"
import {
  isCharted,
  isNeutral,
  TEAM_AXES,
  teamField,
  teamShape,
  teamValue,
  type TeamFigure,
  type TeamMember,
} from "../../../lib/team-figures"
import { lineupsQuery } from "../../../lib/tournament-api"
import "./before-figures.css"

/** Games a team needs before the match for its figures to say how it plays. */
const LEAST_GAMES = 3
/** The figures beside the chart; what the teams won of all their games stands over it already. */
const ROWS: TeamFigure[] = ["blue", "red", "lead", "towers", "dragons", "slayers", "length"]

type Slot = "a" | "b"

/** The teams of a competition set against each other in the games played before a match; undefined while those load. */
function useFieldBefore(entry: CompetitionMatch) {
  const view = entry.competition
  const { data, isPending } = useQuery(lineupsQuery(view.id))
  return useMemo(() => {
    if (!data) return isPending ? undefined : null
    const { games } = gameFeed(view, data)
    return teamField(
      teamRecords({ games: gamesOf(games, matchesBefore(entry, competitionMatches([view]))) }),
      LEAST_GAMES,
    )
  }, [data, isPending, view, entry])
}

/** A figure of one of the teams with what stands beside it, the better of the two in bold. */
function Figure({
  member,
  figure,
  slot,
  ahead,
}: {
  member: TeamMember
  figure: TeamFigure
  slot: Slot
  ahead: boolean
}) {
  const { text, languageTag } = useStreamLocale()
  const beside = teamBeside(member, figure, text, languageTag)
  return (
    <span className="tn-figures-value" data-slot={slot} data-ahead={ahead || undefined}>
      <strong>
        <Explained told={teamTold(member.sums, figure, member.games, text, languageTag)}>
          {teamFigure(figure, teamValue(member.sums, figure), languageTag)}
        </Explained>
      </strong>
      {beside && <small>{beside}</small>}
    </span>
  )
}

/**
 * How the two teams of a match played before it, as broadcasts show it while the players take their seats: both on one
 * chart of their places among the teams of the competition, with the figures of each on its own side. `awaited` keeps
 * its room while the games load. Nothing where too little was read of either team.
 */
export function BeforeFigures({
  entry,
  teams: [a, b],
  awaited,
}: {
  entry: CompetitionMatch
  teams: [MatchSide, MatchSide]
  awaited: boolean
}) {
  const { text, languageTag } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const field = useFieldBefore(entry)
  if (field === undefined) return awaited ? <div className="tn-figures-room hub-skeleton" aria-hidden="true" /> : null
  const of = ({ teamId }: MatchSide) => field?.members.find((member) => member.teamId === teamId)
  const [one, two] = [of(a), of(b)]
  if (!field || !one || !two || !isCharted(field, one) || !isCharted(field, two)) return null
  const count = field.members.length
  const value = (slot: Slot, figure: TeamFigure) => {
    const better = isNeutral(figure) ? null : betterPlace(one.places[figure], two.places[figure])
    return (
      <Figure
        member={slot === "a" ? one : two}
        figure={figure}
        slot={slot}
        ahead={better === (slot === "a" ? "own" : "other")}
      />
    )
  }
  const chart = (
    <div className="tn-figures-chart">
      <RadarChart
        axes={TEAM_AXES.map((axis) => ({
          key: axis,
          name: figureName(axis, text),
          quiet: isNeutral(axis),
          told: {
            label: figureHead(axis, text),
            line: [one, two]
              .map((member, index) => {
                const said = teamFigure(axis, teamValue(member.sums, axis), languageTag)
                const place = member.places[axis]
                return [`${[a, b][index]!.name} ${said}`, place && teamPlaceShort(axis, place, text)]
                  .filter(Boolean)
                  .join(", ")
              })
              .join("; "),
          },
        }))}
        shape={teamShape(one)}
        other={teamShape(two)}
        size={compact ? "medium" : "large"}
        label={text(
          `Biểu đồ của ${a.name} và ${b.name} giữa ${count} đội của giải`,
          `Chart of ${a.name} and ${b.name} among the ${count} teams of the tournament`,
        )}
      />
      <RadarKey own={a.name} other={b.name} middle={text("Mức giữa", "Middle")} />
    </div>
  )
  return (
    <>
      <div className="tn-before-caption">
        <span>{text(`So với ${count} đội của giải`, `Among the ${count} teams`)}</span>
        <HeadingHelp>
          {text(
            "Chỉ tính các ván đã đấu trước trận này. Trên biểu đồ, càng xa tâm thì hạng càng cao; riêng Ván dài chỉ cho biết đội hay đánh ván dài hay ngắn.",
            "Only the games played before this match count. Further out on the chart is a higher place; Long games only tells whether a team tends to play long or short ones.",
          )}
        </HeadingHelp>
      </div>
      {compact ? (
        <div className="tn-figures" data-form="tape">
          {chart}
          {ROWS.map((figure) => (
            <div key={figure} className="tn-figures-row" role="group" aria-label={figureHead(figure, text)}>
              {value("a", figure)}
              <span aria-hidden="true">{figureHead(figure, text)}</span>
              {value("b", figure)}
            </div>
          ))}
        </div>
      ) : (
        <div className="tn-figures" data-form="sides">
          {(["a", "b"] as const).map((slot) => (
            <dl key={slot} className="tn-figures-side" data-slot={slot} aria-label={(slot === "a" ? a : b).fullName}>
              {ROWS.map((figure) => (
                <div key={figure}>
                  <dt>{figureHead(figure, text)}</dt>
                  <dd>{value(slot, figure)}</dd>
                </div>
              ))}
            </dl>
          ))}
          {chart}
        </div>
      )}
    </>
  )
}
