import { useMemo } from "react"
import { asksAnything, asksSides, sortFound, writeQuestion } from "../../../lib/finder-model"
import { inMatchOrder } from "../../../lib/found-model"
import { FindAnswer } from "./find-answer"
import { useStreamLocale } from "../../../components/stream-locale"
import { FindExamples } from "./find-examples"
import { FindActs, FindAsked } from "./find-asked"
import { FindFilter } from "./find-filters"
import { FindNothing } from "./find-nothing"
import { useFinder } from "./find-question"
import { FindSearch } from "./find-search"
import { FindSuggestions } from "./find-suggestions"
import { GameList } from "./game-list"
import type { StatsData } from "./stats-data"
import "./stats-games.css"

/**
 * Games found by the heroes, teams and players a reader looks up, and what they read in the filters. The question stands
 * in the address, so it can be shared and taken back; its answer is a sentence, the score of the side asked about, what
 * would narrow it, and the games.
 */
export function StatsGames({ data }: { data: StatsData }) {
  const { text } = useStreamLocale()
  const { finder, root } = useFinder(data)
  const { question, found, order } = finder
  // A list about neither side shows the teams as their match does, not the blue side first.
  const listed = useMemo(
    () => sortFound(asksSides(question) ? found : found.map(inMatchOrder), order),
    [question, found, order],
  )
  const asked = asksAnything(question)
  return (
    <div ref={root} className="tn-find">
      <div className="tn-find-bar" role="search" aria-label={text("Tìm ván", "Find games")}>
        <FindSearch finder={finder} />
        <FindFilter finder={finder} />
      </div>
      <FindAnswer finder={finder} asked={<FindAsked finder={finder} />} acts={<FindActs finder={finder} />} />
      {!found.length ? (
        <FindNothing finder={finder} />
      ) : (
        <>
          {asked ? <FindSuggestions finder={finder} /> : <FindExamples finder={finder} />}
          <GameList
            view={data.view}
            found={listed}
            asked={question}
            name={[data.period?.key, order, ...writeQuestion(question).flat()].join("|")}
          />
        </>
      )}
    </div>
  )
}
