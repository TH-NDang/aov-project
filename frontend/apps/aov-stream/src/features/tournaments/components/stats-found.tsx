import { useMemo } from "react"
import { Link } from "react-router"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { asksSides, sortFound, writeQuestion } from "../../../lib/finder-model"
import { inMatchOrder } from "../../../lib/found-model"
import { foundTitle, questionWords } from "../../../lib/question-words"
import { statsHref } from "../../../lib/statistics-routes"
import { FindTally } from "./find-answer"
import { useFinder } from "./find-question"
import { GameList } from "./game-list"
import type { StatsData } from "./stats-data"
import { STREAM_SITE_NAME } from "../../../lib/stream-head"
import "./stats-found.css"

/**
 * The games a link of the statistics names, only to be read: what they are is the title of the panel, under it stand
 * the score of the side asked about and the games, the newest first. Nothing here changes which games they are; one
 * link takes the question to the search, where it can be changed.
 */
export function StatsFound({ data }: { data: StatsData }) {
  const { text, languageTag } = useStreamLocale()
  const { finder } = useFinder(data, "found")
  const { question, found, names } = finder
  // A list about neither side shows the teams as their match does, not the blue side first.
  const listed = useMemo(
    () => sortFound(asksSides(question) ? found : found.map(inMatchOrder), "new"),
    [question, found],
  )
  const title = foundTitle(question, found.length, names, text, languageTag)
  return (
    <div className="tn-found">
      <title>{`${title}, ${data.view.content.tournament.name} — ${STREAM_SITE_NAME}`}</title>
      <div className="tn-found-head">
        <div className="tn-found-tally">
          {!found.length && <p className="tn-find-asked">{questionWords(question, names, text, languageTag)}</p>}
          <FindTally finder={finder} />
        </div>
        <Link
          className="tn-found-search"
          to={statsHref(data.view.id, { part: "games", question, scope: data.period?.key })}
        >
          <StreamIcon name="search" size={16} />
          <span>{text("Lọc thêm trong Tìm ván", "Narrow in Find games")}</span>
        </Link>
      </div>
      {found.length > 0 && (
        <GameList
          view={data.view}
          found={listed}
          asked={question}
          name={["found", data.period?.key, ...writeQuestion(question).flat()].join("|")}
        />
      )}
    </div>
  )
}
