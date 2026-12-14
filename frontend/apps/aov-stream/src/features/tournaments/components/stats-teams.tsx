import { useMemo } from "react"
import { useStreamLocale } from "../../../components/stream-locale"
import { clubOrder } from "../../../lib/club-model"
import { finishPlaces } from "../../../lib/podium"
import { teamRecords } from "../../../lib/team-draft-model"
import { ClubMvps } from "./club-mvps"
import { ClubRow, ClubRowHead, placeRoom } from "./club-row"
import { GameTallyLegend } from "./game-marks"
import { Section } from "./section"
import type { StatsData } from "./stats-data"
import "./stats-teams.css"

/**
 * Every team of the games counted, in the order the competition left them, with the place each finished in where the
 * competition tells it and its games won and lost stage by stage, one bar each. Below it those named the best of a
 * game most often.
 */
export function StatsTeams({ data }: { data: StatsData }) {
  const { text } = useStreamLocale()
  const { view, feed, period } = data
  const records = useMemo(() => clubOrder(view, teamRecords(feed), period), [view, feed, period])
  // A part of the competition did not finish anyone in a place.
  const places = useMemo(() => (period ? new Map<string, string>() : finishPlaces(view)), [view, period])
  const room = placeRoom(records.flatMap(({ teamId }) => places.get(teamId) ?? []))
  const most = Math.max(1, ...records.map(({ games }) => games.length))
  const heroes = feed.games.some(({ sides }) => sides.some(({ picks }) => picks.length > 0))
  if (!records.length)
    return (
      <div className="hub-state">
        <h2>{text("Chưa có ván nào ghi tên hai đội", "No game names its teams yet")}</h2>
      </div>
    )
  return (
    <div className="tn-clubs-part">
      <Section title={text("Từng đội qua các vòng", "Every team, stage by stage")} note={<GameTallyLegend />}>
        {!heroes && (
          <p className="tn-quiet">
            {text("Giải này chưa ghi tướng của các ván.", "The heroes of these games are not recorded yet.")}
          </p>
        )}
        <div>
          <ClubRowHead heroes={heroes} room={room} />
          <ol className="tn-clubs">
            {records.map((record) => (
              <li key={record.teamId}>
                <ClubRow
                  data={data}
                  record={record}
                  most={most}
                  heroes={heroes}
                  place={places.get(record.teamId)}
                  room={room}
                />
              </li>
            ))}
          </ol>
        </div>
      </Section>
      <ClubMvps data={data} />
    </div>
  )
}
