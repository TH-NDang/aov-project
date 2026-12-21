import { useId, useMemo } from "react"
import { useStreamLocale } from "../../../components/stream-locale"
import { OPEN_LAST_GAME_FROM, picksAgain, teamsDown, usedBefore, type UsedGame } from "../../../lib/watch-place"
import type { Chapter, WatchMatch, WatchTeam } from "../../../lib/watch-types"
import { shortName } from "../../../lib/watch-words"
import { ReferenceArt } from "./reference-art"
import { Tip } from "../../../components/stream-tip"
import "./watch-used.css"

/** The five heroes a team played in a game, in lane order; a lane nobody recorded keeps its place. */
function Heroes({ used, team }: { used: UsedGame; team: WatchTeam }) {
  return (
    <td>
      <span>
        {used[team].map((hero, index) =>
          hero ? (
            <ReferenceArt key={index} catalog={used.game.catalog} kind="heroes" selection={hero} />
          ) : (
            <i key={index} aria-hidden="true" />
          ),
        )}
      </span>
    </td>
  )
}

/**
 * The heroes each team played in the games before, which it may not pick again in this match, or in a best-of-seven
 * until its game seven: a row for each game, its number between the two teams, each team on the side of the board it
 * stands on in this game, under the side the board's head names. In that game seven, where each team may pick them all again, one line says so.
 */
export function WatchUsed({ match, chapter }: { match: WatchMatch; chapter: Chapter }) {
  const { text } = useStreamLocale()
  const id = useId()
  const games = useMemo(() => usedBefore(match.story, chapter), [match.story, chapter])
  if (picksAgain(match.story, chapter))
    return (
      <p className="tn-room-used" data-again="">
        {text(
          `Ván ${chapter.number}: mỗi đội được chọn lại các tướng đã dùng.`,
          `Game ${chapter.number}: each team may pick again the heroes it played.`,
        )}
      </p>
    )
  if (!games.length) return null
  const [left, right] = teamsDown(chapter)
  return (
    <section className="tn-room-used">
      <h3 id={id}>
        {text("Tướng đã dùng", "Heroes played")}{" "}
        <span>
          {match.story.bestOf >= OPEN_LAST_GAME_FROM
            ? text(`khóa tới ván ${match.story.bestOf}`, `locked until game ${match.story.bestOf}`)
            : text("khóa cả trận", "locked for the whole match")}
        </span>
      </h3>
      <table aria-labelledby={id}>
        {/* The board's head names both sides just above, in the same places, so these names are for screen readers. */}
        <thead className="sr-only">
          <tr>
            <Tip label={match.teams[left].name} cut>
              <th scope="col">{shortName(match, left)}</th>
            </Tip>
            <td />
            <Tip label={match.teams[right].name} cut>
              <th scope="col">{shortName(match, right)}</th>
            </Tip>
          </tr>
        </thead>
        <tbody>
          {games.map((used) => (
            <tr key={used.game.id}>
              <Heroes used={used} team={left} />
              <th scope="row">{text(`Ván ${used.game.content.number}`, `Game ${used.game.content.number}`)}</th>
              <Heroes used={used} team={right} />
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
