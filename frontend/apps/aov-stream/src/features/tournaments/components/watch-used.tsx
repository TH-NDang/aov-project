import { useId, useMemo } from "react"
import { useStreamLocale } from "../../../components/stream-locale"
import { picksAgain, usedBefore } from "../../../lib/watch-place"
import type { Chapter, WatchMatch, WatchTeam } from "../../../lib/watch-types"
import { shortName } from "../../../lib/watch-words"
import { ReferenceArt } from "./reference-art"
import "./watch-used.css"

const TEAMS: WatchTeam[] = ["A", "B"]

/**
 * The heroes each team played in the games before, while it may not pick them again: a row for each game, a column for
 * each team, the five heroes of a team in lane order as its line-up stands above. In the last possible game, where each
 * team may pick them again, one line says so.
 */
export function WatchUsed({ match, chapter }: { match: WatchMatch; chapter: Chapter }) {
  const { text } = useStreamLocale()
  const id = useId()
  const games = useMemo(() => usedBefore(match.story, chapter), [match.story, chapter])
  if (picksAgain(match.story, chapter))
    return (
      <p className="tn-room-used" data-again="">
        {text(
          "Ván cuối: mỗi đội được chọn lại các tướng đã dùng.",
          "Last game: each team may pick again the heroes it played.",
        )}
      </p>
    )
  if (!games.length) return null
  return (
    <section className="tn-room-used">
      <h3 id={id}>
        {text("Tướng mỗi đội đã dùng", "Heroes each team played")}{" "}
        <span>{text("không được chọn lại", "cannot be picked again")}</span>
      </h3>
      <table aria-labelledby={id}>
        <thead>
          <tr>
            <td />
            {TEAMS.map((team) => (
              <th key={team} scope="col" title={match.teams[team].name}>
                {shortName(match, team)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {games.map((used) => (
            <tr key={used.game.id}>
              <th scope="row">{text(`Ván ${used.game.content.number}`, `Game ${used.game.content.number}`)}</th>
              {TEAMS.map((team) => (
                <td key={team}>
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
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
