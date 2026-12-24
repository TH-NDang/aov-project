import { useMemo, useState } from "react"
import type { Lane } from "@aov/community-contracts"
import { HeroLaneIcon } from "@aov/ui/components/hero-marks"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { RadarChart } from "../../../components/radar-chart"
import { Explained } from "../../../components/score-per-game"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { gamesText, laneName } from "../../../lib/feed-words"
import {
  isScored,
  laneFields,
  PLAYER_AXES,
  scoredStages,
  shapeOf,
  type LaneField,
  type LaneMember,
} from "../../../lib/lane-field"
import { axisName, axisPlaceTold, scoreFigure, scoreRule, scoreTold } from "../../../lib/lane-field-words"
import { laneLeaders, playerLines, type PlayerLine } from "../../../lib/player-lines"
import { LANES } from "../../../lib/tournament-model"
import { PartMenu } from "./part-menu"
import { Faces, PlayerLink, PlayerName, TeamLogo } from "./player-marks"
import { Section } from "./section"
import { statsOf, type StatsData } from "./stats-data"
import "./stats-player-lanes.css"

/** Players each lane shows, the first one large. */
const PER_LANE = 4
/** Heroes beside the first player of a lane where no score is shown. */
const LEAD_FACES = 3

/** A player who leads their lane, with their place in it where the players of the lane are scored. */
type Leader = { line: PlayerLine; member: LaneMember | null }
export type LaneLeaders = { lane: Lane; field: LaneField | null; players: Leader[] }

/**
 * The first players of each lane: by their score where every lane has one, else by the games that named them MVP, where
 * any did. Without either a lane could only rank its players by their wins, which are their teams' and would repeat the
 * order of the teams under every lane.
 */
export function leadersByLane({ feed }: Pick<StatsData, "feed">, lines: PlayerLine[], named: boolean): LaneLeaders[] {
  const fields = laneFields(feed)
  if (fields.length === LANES.length) {
    const byId = new Map(lines.map((line) => [line.playerId, line]))
    return fields.map((field) => ({
      lane: field.lane,
      field,
      players: field.members.slice(0, PER_LANE).map((member) => ({ line: byId.get(member.playerId)!, member })),
    }))
  }
  if (!named) return []
  return LANES.map((lane) => ({
    lane,
    field: null,
    players: laneLeaders(lines, lane, PER_LANE).map((line) => ({ line, member: null })),
  })).filter(({ players }) => players.length > 0)
}

/** What ranks a player in their lane: their score, or how many games named them MVP; each says so when pointed at. */
function Rank({ leader: { line, member }, field }: { leader: Leader; field: LaneField | null }) {
  const { text, languageTag } = useStreamLocale()
  if (member && field)
    return (
      <Explained told={scoreTold(member, field, text, languageTag)}>
        {scoreFigure(member.score.value, languageTag)}
      </Explained>
    )
  const count = line.mvps.toLocaleString(languageTag)
  return (
    <Tip label={text(`MVP ở ${count} ván`, `MVP in ${count} games`)}>
      <span tabIndex={0}>{count}</span>
    </Tip>
  )
}

/** The chart of the player who leads a lane, small, each axis telling its place in the lane. */
function LeadChart({ data, member, field }: { data: StatsData; member: LaneMember; field: LaneField }) {
  const { text, languageTag } = useStreamLocale()
  const name = data.view.content.players[member.playerId]?.nickname ?? ""
  return (
    <div className="tn-lanes-chart">
      <RadarChart
        size="small"
        axes={PLAYER_AXES.map((axis) => ({
          key: axis,
          name: axisName(axis, text),
          told: axisPlaceTold(member, axis, field, text, languageTag),
          quiet: !isScored(axis),
        }))}
        shape={shapeOf(member)}
        label={text(`Biểu đồ của ${name} so với người cùng đường`, `Chart of ${name} against the lane`)}
      />
    </div>
  )
}

/** One lane: its first player large, with their chart or the heroes they played most, and those after them. */
function LaneColumn({ data, leaders: { lane, field, players } }: { data: StatsData; leaders: LaneLeaders }) {
  const { text, languageTag } = useStreamLocale()
  const [lead, ...rest] = players
  if (!lead) return null
  const { line, member } = lead
  const team = line.teamId ? data.view.content.teams[line.teamId] : undefined
  const number = (value: number) => value.toLocaleString(languageTag)
  return (
    <section className="tn-lanes-lane">
      <h4>
        <HeroLaneIcon lane={lane} size={18} />
        {laneName(lane, text)}
      </h4>
      <div className="tn-lanes-lead">
        <TeamLogo data={data} teamId={line.teamId} />
        <PlayerName data={data} playerId={line.playerId} large>
          {team?.shortName || team?.name}
        </PlayerName>
        <span className="tn-lanes-rank">
          <b>
            <Rank leader={lead} field={field} />
          </b>
          <small>{field ? text("điểm", "score") : "MVP"}</small>
        </span>
      </div>
      {member && field && <LeadChart data={data} member={member} field={field} />}
      <p className="tn-lanes-record">
        {gamesText(line.games, text, languageTag)}
        {text(`, thắng ${number(line.wins)}`, `, won ${number(line.wins)}`)}
        {field && line.mvps > 0 && `, ${number(line.mvps)} MVP`}
      </p>
      {!field && <Faces heroes={line.heroes} count={LEAD_FACES} />}
      {rest.length > 0 && (
        <ol>
          {rest.map((other) => (
            <li key={other.line.playerId}>
              <TeamLogo data={data} teamId={other.line.teamId} />
              <PlayerLink data={data} playerId={other.line.playerId} />
              <b>
                <Rank leader={other} field={field} />
              </b>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

/**
 * The first players of each lane side by side, five columns on one plate, which a phone slides sideways. Where they are
 * scored, the stages of the competition can be looked at alone, as broadcasts name the best line-up of each.
 */
export function PlayerLanes({ data: all, lanes: allLanes }: { data: StatsData; lanes: LaneLeaders[] }) {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const [part, setPart] = useState<string | null>(null)
  const scored = allLanes.some(({ field }) => field)
  const stages = useMemo(() => (scored ? scoredStages(all.whole) : []), [scored, all.whole])
  const { data, lanes } = useMemo(() => {
    if (!stages.some(({ key }) => key === part)) return { data: all, lanes: allLanes }
    const data = statsOf(all.whole, part)
    return { data, lanes: leadersByLane(data, playerLines(data.feed), true) }
  }, [all, allLanes, stages, part])
  const order = scored ? text("theo điểm", "by score") : text("theo số ván MVP", "by MVP games")
  return (
    <Section
      title={text("Nổi bật từng vị trí", "Best by lane")}
      // On a phone the menu takes its room; every score is named as one below.
      note={compact && stages.length > 0 ? undefined : order}
      help={scored ? scoreRule(text) : undefined}
      control={stages.length > 0 && <PartMenu periods={stages} value={data.period?.key ?? null} choose={setPart} />}
      rank="part"
    >
      <div className="tn-lanes">
        {lanes.map((leaders) => (
          <LaneColumn key={leaders.lane} data={data} leaders={leaders} />
        ))}
      </div>
    </Section>
  )
}
