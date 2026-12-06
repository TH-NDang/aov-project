import type { PublishedGame } from "@aov/community-contracts"
import { fightStory } from "../../../lib/fight-story"
import { GameFights } from "./game-fights"
import { GameMoments } from "./game-moments"

/** How a game went: told by its teamfights where they were recorded, else moment by moment as games once were. */
export function GameTimeline({ game }: { game: PublishedGame }) {
  const story = fightStory(game.content)
  return story.fights > 0 ? <GameFights game={game} story={story} /> : <GameMoments game={game} />
}
