import { FoldButton } from "../../../components/fold-button"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import type { Comeback } from "../../../lib/facts-model"
import { score } from "../../../lib/feed-words"
import { tally } from "../../../lib/hero-model"
import { competitionMatchHref } from "../../../lib/match-model"
import { matchRound } from "../../../lib/match-schedule"
import { dayMonth } from "../../../lib/match-time"
import { namesOf } from "../../../lib/question-words"
import { useFold } from "../../../lib/use-fold"
import { FactRow } from "./fact-row"
import { GameMarks } from "./game-marks"
import { Section } from "./section"
import type { StatsData } from "./stats-data"
import "./fact-comebacks.css"

/** Matches the list opens with; the rest unfold in place. */
export const COMEBACKS = 4

/**
 * Matches won after being two games behind, with their games in order; each shows its match at a glance. The winner
 * stands bold with a green score and the loser steps back, as a result does everywhere.
 */
export function FactComebacks({ data, comebacks }: { data: StatsData; comebacks: Comeback[] }) {
  const { text, languageTag } = useStreamLocale()
  const names = namesOf(data.view, text)
  const { teams } = data.view.content
  const fold = useFold(comebacks, COMEBACKS, "comebacks")
  const { rest } = fold
  return (
    <Section
      title={text("Lội ngược dòng", "Comebacks")}
      note={text("từ chỗ kém hai ván", "from two games down")}
      rank="part"
    >
      <ol className="tn-fact-comebacks">
        {fold.rows.map(({ seriesId, game: { entry, day }, winnerId, loserId, marks }) => {
          const team = teams[winnerId]
          const result = score(tally(marks))
          const [winner, loser] = [names.team(winnerId), names.team(loserId)]
          const beat = text("thắng ngược", "came back to beat")
          const place = [entry && matchRound(entry, languageTag), day && dayMonth(day, languageTag)]
            .filter(Boolean)
            .join(", ")
          return (
            <FactRow
              key={seriesId}
              to={entry ? competitionMatchHref(data.view.id, entry.match.key) : `/matches/${seriesId}`}
              entry={entry}
              art={<StreamImage src={team?.logoUrl} darkSrc={team?.logoDarkUrl} logo name={winner} />}
              figure={<GameMarks marks={marks} height={18} />}
              said={[`${winner} ${beat} ${loser} ${result}`, place].filter(Boolean).join(", ")}
            >
              <span>
                <b>{winner}</b> {beat} <span className="tn-fact-comeback-loser">{loser}</span>{" "}
                <span className="tn-fact-comeback-score">{result}</span>
              </span>
              {place && <small>{place}</small>}
            </FactRow>
          )
        })}
      </ol>
      <FoldButton fold={fold} more={text(`Xem thêm ${rest} trận`, `Show ${rest} more matches`)} />
    </Section>
  )
}
