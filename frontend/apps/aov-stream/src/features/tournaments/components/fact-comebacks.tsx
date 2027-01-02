import { FoldButton } from "../../../components/fold-button"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { WatchLink } from "../../../components/watch-link"
import type { CloseSeries } from "../../../lib/facts-model"
import { score } from "../../../lib/feed-words"
import { tally } from "../../../lib/hero-model"
import { competitionMatchHref } from "../../../lib/match-model"
import { matchRound } from "../../../lib/match-schedule"
import { dayMonth } from "../../../lib/match-time"
import { namesOf } from "../../../lib/question-words"
import { useFold } from "../../../lib/use-fold"
import { FactRow } from "./fact-row"
import { FactTeams } from "./fact-teams"
import { Section } from "./section"
import type { StatsData } from "./stats-data"
import "./fact-comebacks.css"

/** Matches the list opens with; the rest unfold in place. */
export const COMEBACKS = 4

/**
 * The matches that kept the reader waiting: those that went to their last game and those won from two games behind,
 * which come first and say so. Each line names the two teams, each leading to its page, and the score, and shows who
 * won each game as that team's logo, in the order played, so a comeback reads at a glance; each logo plays its game.
 * The rest of the line opens the match, which it shows at a glance first.
 */
export function FactComebacks({ data, comebacks }: { data: StatsData; comebacks: CloseSeries[] }) {
  const { text, languageTag } = useStreamLocale()
  const names = namesOf(data.view, text)
  const { teams } = data.view.content
  const fold = useFold(comebacks, COMEBACKS, "comebacks")
  const { rest } = fold
  return (
    <Section
      title={text("Trận kịch tính", "Close matches")}
      help={text(
        "Các trận đấu tới ván cuối cùng, hoặc thắng sau khi bị dẫn hai ván. Mỗi ô là đội thắng ván đó, theo thứ tự.",
        "Matches that went to their last game, or were won from two games behind. Each square is the team that won that game, in order.",
      )}
      rank="part"
    >
      <ol className="tn-fact-list tn-fact-comebacks">
        {fold.rows.map(({ seriesId, game: { entry, day }, winnerId, loserId, marks, behind, low }) => {
          const result = score(tally(marks))
          const [winner, loser] = [names.team(winnerId), names.team(loserId)]
          const place = [entry && matchRound(entry, languageTag), day && dayMonth(day, languageTag)]
            .filter(Boolean)
            .join(", ")
          const from =
            behind >= 2 ? text(`ngược dòng từ ${low[0]}–${low[1]}`, `came back from ${low[0]}–${low[1]}`) : null
          return (
            <FactRow
              key={seriesId}
              to={entry ? competitionMatchHref(data.view.id, entry.match.key) : `/matches/${seriesId}`}
              entry={entry}
              wide
              nested
              figure={
                <span className="tn-fact-close-games">
                  {marks.map((won, index) => {
                    const teamId = won ? winnerId : loserId
                    const team = teams[teamId]
                    const name = won ? winner : loser
                    return (
                      <WatchLink
                        key={index}
                        seriesId={seriesId}
                        game={index + 1}
                        label={text(`Xem ván ${index + 1}: ${name} thắng`, `Watch game ${index + 1}: ${name} won`)}
                        className={won ? "tn-fact-close-game tn-fact-close-won" : "tn-fact-close-game"}
                      >
                        <StreamImage src={team?.logoUrl} darkSrc={team?.logoDarkUrl} logo name={name} />
                      </WatchLink>
                    )
                  })}
                </span>
              }
              said={[text(`${winner} thắng ${loser} ${result}`, `${winner} beat ${loser} ${result}`), from, place]
                .filter(Boolean)
                .join(", ")}
            >
              <FactTeams view={data.view} teams={{ first: winnerId, second: loserId, won: true }}>
                <span className="tn-fact-comeback-score">{result}</span>
                {from && <span className="tn-fact-comeback-from">{text("ngược dòng", "comeback")}</span>}
              </FactTeams>
            </FactRow>
          )
        })}
      </ol>
      <FoldButton fold={fold} more={text(`Xem thêm ${rest} trận`, `Show ${rest} more matches`)} />
    </Section>
  )
}
