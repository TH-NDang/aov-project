import { useStreamLocale } from "../../../components/stream-locale"
import { enoughGames } from "../../../lib/end-stats"
import { gamesText } from "../../../lib/feed-words"
import type { StatsData } from "./stats-data"

/** What the averages of a table count: the games read when they ended, and how many of them place a line first. */
export function useReadNote({ feed: { games } }: StatsData) {
  const { text, languageTag } = useStreamLocale()
  const read = games.filter((game) =>
    game.sides.some((side) => side.stats || side.picks.some((pick) => pick.stats)),
  ).length
  const least = enoughGames(games.length)
  const all = gamesText(games.length, text, languageTag)
  const counted =
    read === games.length
      ? text(`Cả ${all} có số cuối ván.`, `All ${all} have end of game numbers.`)
      : text(
          `${read.toLocaleString(languageTag)} trong ${all} có số cuối ván, trung bình chỉ tính những ván đó.`,
          `${read.toLocaleString(languageTag)} of ${all} have end of game numbers; averages count those alone.`,
        )
  if (least < 2) return counted
  return `${counted} ${text(`Ai có dưới ${least} ván như vậy thì đứng sau.`, `Those with fewer than ${least} of them come last.`)}`
}
