import type { CompetitionView } from "@aov/community-contracts"
import { Abbr } from "../../../components/abbr"
import { EntityPageLink } from "../../../components/go-link"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import type { RecordBoard as Board, RecordLane } from "../../../lib/record-board"
import { Tip } from "../../../components/stream-tip"
import "./record-board.css"

/** Which way a record leans: more wins than losses, more losses than wins, or even. */
const leaning = ({ won, lost }: RecordLane) => (won > lost ? "up" : won < lost ? "down" : "even")

/**
 * A stage played on records as lanes of the records its teams have now, the best first: what record takes a team on
 * and what puts it out, which team stands where and which of them is playing now.
 */
export function RecordBoard({ view, board }: { view: CompetitionView; board: Board }) {
  const { text } = useStreamLocale()
  const { teams } = view.content
  const { need } = board
  return (
    <div className="tn-records">
      <p className="tn-records-key">
        <span data-ends="ON">{text(`${need} thắng: đi tiếp`, `${need} wins: through`)}</span>
        <span data-ends="OUT">{text(`${need} thua: bị loại`, `${need} losses: out`)}</span>
      </p>
      <ol className="tn-records-lanes">
        {board.lanes.map((lane) => (
          <li key={`${lane.won}-${lane.lost}`} data-lean={leaning(lane)} data-ends={lane.ends ?? undefined}>
            <header>
              <strong>
                <Abbr
                  short={`${lane.won}–${lane.lost}`}
                  long={text(`${lane.won} thắng, ${lane.lost} thua`, `${lane.won} won, ${lane.lost} lost`)}
                  more={
                    lane.ends === "ON"
                      ? text("Đã đi tiếp.", "Through to the next stage.")
                      : lane.ends === "OUT"
                        ? text("Đã bị loại.", "Out of the tournament.")
                        : undefined
                  }
                />
              </strong>
              <small>
                {text(`${lane.teams.length} đội`, `${lane.teams.length} ${lane.teams.length === 1 ? "team" : "teams"}`)}
              </small>
            </header>
            <ul>
              {lane.teams.map(({ id, playing }) => {
                const team = teams[id]
                const name = team?.name ?? id
                return (
                  <li key={id} data-playing={playing || undefined}>
                    <EntityPageLink kind="TEAM" id={id} name={name} plain>
                      <StreamImage src={team?.logoUrl} darkSrc={team?.logoDarkUrl} logo name={name} />
                      <Tip label={name} cut>
                        <span>{team?.shortName || name}</span>
                      </Tip>
                    </EntityPageLink>
                    {playing && (
                      <span className="tn-records-live">
                        <span className="sr-only">{text("Đang đấu", "Playing now")}</span>
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  )
}
