import { useMemo } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { FoldButton } from "../../../components/fold-button"
import { useStreamLocale } from "../../../components/stream-locale"
import { clubOrder, seasonStages } from "../../../lib/club-model"
import { finishPlaces } from "../../../lib/podium"
import { teamRecords } from "../../../lib/team-draft-model"
import { useFold } from "../../../lib/use-fold"
import { ClubMvps } from "./club-mvps"
import { ClubRow, ClubRowHead, placeRoom } from "./club-row"
import { GameTallyLegend } from "./game-marks"
import { Section } from "./section"
import { StatsGroup } from "./stats-group"
import { PlayerLeaders } from "./stats-players"
import type { StatsData } from "./stats-data"
import "./stats-teams.css"

/** Teams a phone shows before the button that brings the rest: each stands about as tall as a third of its screen. */
const PHONE_SHOWN = 5

/**
 * Every team of the games counted, in the order the competition left them, with the place each finished in where the
 * competition tells it and its games won and lost stage by stage, one bar a stage. Below it the players who lead in the
 * numbers of their games and those named the best of a game most often. On a phone, where each team takes several lines, the first ones show until the reader asks for all.
 */
export function StatsTeams({ data }: { data: StatsData }) {
  const { text } = useStreamLocale()
  const { view, feed, period } = data
  const records = useMemo(() => clubOrder(view, teamRecords(feed), period), [view, feed, period])
  // A part of the competition did not finish anyone in a place.
  const places = useMemo(() => (period ? new Map<string, string>() : finishPlaces(view)), [view, period])
  const room = placeRoom(records.flatMap(({ teamId }) => places.get(teamId) ?? []))
  // The bars of every line are measured against the most games one team played in one stage.
  const { most, named } = useMemo(() => {
    const stages = records.flatMap((record) => seasonStages(record))
    return {
      most: Math.max(1, ...stages.map(({ games }) => games)),
      named: new Set(stages.map(({ code }) => code)).size > 1,
    }
  }, [records])
  const heroes = feed.games.some(({ sides }) => sides.some(({ picks }) => picks.length > 0))
  const compact = usePageLayout() === "compact"
  const fold = useFold(records, compact ? PHONE_SHOWN : records.length, "clubs")
  if (!records.length)
    return (
      <div className="hub-state">
        <h2>{text("Chưa có ván nào ghi tên hai đội", "No game names its teams yet")}</h2>
      </div>
    )
  return (
    <StatsGroup title={text("Đội và tuyển thủ", "Teams and players")}>
      <Section
        title={text("Từng đội qua các vòng", "Every team, stage by stage")}
        note={<GameTallyLegend />}
        rank="part"
      >
        {!heroes && (
          <p className="tn-quiet">
            {text("Giải này chưa ghi tướng của các ván.", "The heroes of these games are not recorded yet.")}
          </p>
        )}
        <ClubRowHead heroes={heroes} room={room} />
        <ol className="tn-clubs">
          {fold.rows.map((record) => (
            <li key={record.teamId}>
              <ClubRow
                data={data}
                record={record}
                most={most}
                named={named}
                heroes={heroes}
                place={places.get(record.teamId)}
                room={room}
              />
            </li>
          ))}
        </ol>
        <FoldButton
          fold={fold}
          more={text(`Xem thêm ${fold.rest} đội`, `Show ${fold.rest} more ${fold.rest === 1 ? "team" : "teams"}`)}
        />
      </Section>
      <PlayerLeaders data={data} />
      <ClubMvps data={data} />
    </StatsGroup>
  )
}
