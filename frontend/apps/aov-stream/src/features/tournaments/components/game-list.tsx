import type { CompetitionView } from "@aov/community-contracts"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { useStreamLocale } from "../../../components/stream-locale"
import type { FoundGame, Question } from "../../../lib/finder-model"
import { useKeptRows } from "../../../lib/use-kept-rows"
import { GameLine } from "./game-line"

/** Games listed before the reader scrolls for more. */
const GAMES = 20

/**
 * Games of a competition, one a line, more of them as the reader scrolls. `asked` are the heroes that stand out of their
 * lines; a list that speaks for side A (`sided`) says on each line how the game went for it; `name` tells one list of a
 * page from another, so that a new list starts from its top. The games of one match stand together.
 */
export function GameList({
  view,
  found,
  asked,
  sided = false,
  name,
}: {
  view: CompetitionView
  found: FoundGame[]
  asked?: Partial<Question>
  sided?: boolean
  name: string
}) {
  const { text } = useStreamLocale()
  const { rows, loader } = useKeptRows(found, name, GAMES)
  return (
    <>
      <ul className="tn-lines">
        {rows.map((item, index) => {
          const follows = rows[index - 1]?.game.seriesId === item.game.seriesId
          return (
            <li key={item.game.id} data-follows={follows || undefined}>
              <GameLine view={view} found={item} asked={asked} sided={sided} follows={follows} />
            </li>
          )
        })}
      </ul>
      <InfiniteScroll
        query={loader}
        label={text("Đang tải thêm ván", "Loading more games")}
        retryLabel={text("Tải lại phần tiếp theo", "Load the next part again")}
      />
    </>
  )
}
