import { useWatch } from "../../../components/use-watch"
import type { WatchMatch } from "../../../lib/watch-types"
import { GameNumbers } from "./game-numbers"

/**
 * Under the video of a match, the numbers of the game it is in, or of the one that comes; the game chosen last while
 * the video does not tell where it is.
 */
export function FilmNumbers({ match }: { match: WatchMatch }) {
  const index = useWatch((view) => (view.place?.chapter ?? view.place?.next)?.index ?? view.chosen)
  const chapter = match.story.chapters[index] ?? null
  if (!chapter || chapter.game.drafting) return null
  return <GameNumbers game={chapter.game} numbered />
}
