import { useMemo, type ReactNode } from "react"
import { Link } from "react-router"
import { DamagePerMinute, Kda } from "../../../components/score-per-game"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import {
  enoughGames,
  orderValue,
  playerLines,
  sortPlayers,
  type PlayerLine,
  type PlayerOrder,
} from "../../../lib/end-stats"
import { statsHref } from "../../../lib/statistics-routes"
import { LeaderCards } from "./leader-cards"
import { Section } from "./section"
import type { StatsData } from "./stats-data"
import { PlayerWho } from "./who"

type Leaders = { order: PlayerOrder; title: string; value: (line: PlayerLine) => ReactNode; top: PlayerLine[] }

/**
 * The cards of the players with the highest of a figure, each the leader and the two after; only players with enough
 * games for the figure count. None while no game was read when it ended.
 */
export function usePlayerLeaders(data: StatsData): { cards: Leaders[]; players: number } {
  const { text } = useStreamLocale()
  const lines = useMemo(() => playerLines(data.feed.games), [data.feed.games])
  const least = enoughGames(data.feed.games.length)
  const cards: Omit<Leaders, "top">[] = [
    { order: "kda", title: text("KDA cao nhất", "Best KDA"), value: (line) => <Kda numbers={line.tally} /> },
    {
      order: "dealt",
      title: text("Sát thương mỗi phút", "Damage per minute"),
      value: (line) => <DamagePerMinute numbers={line.tally} way="dealt" />,
    },
    {
      order: "taken",
      title: text("Chịu đòn mỗi phút", "Damage taken per minute"),
      value: (line) => <DamagePerMinute numbers={line.tally} way="taken" />,
    },
  ]
  const shown = cards
    .map((card) => ({ ...card, top: sortPlayers(lines, card.order, least).slice(0, 3) }))
    .filter(({ order, top }) => top[0] && orderValue(top[0], order) != null)
  return { cards: shown, players: lines.length }
}

/** The cards of `usePlayerLeaders`, with the way to every player in the panel over the statistics. */
export function PlayerLeaders({
  data,
  leaders: { cards, players },
}: {
  data: StatsData
  leaders: ReturnType<typeof usePlayerLeaders>
}) {
  const { text } = useStreamLocale()
  return (
    <Section
      title={text("Số liệu tuyển thủ", "Players in numbers")}
      rank="part"
      control={
        <Link to={statsHref(data.view.id, { part: "players", scope: data.period?.key })}>
          {text(`Cả ${players} tuyển thủ`, `All ${players} players`)}
          <StreamIcon name="chevronRight" size={15} />
        </Link>
      }
    >
      <LeaderCards
        cards={cards.map(({ order, title, value, top: [first, ...rest] }) => ({
          key: order,
          title,
          first: { who: <PlayerWho data={data} line={first!} />, value: value(first!) },
          rest: rest.map((line) => ({
            key: line.playerId,
            name: data.view.content.players[line.playerId]?.nickname ?? text("Chưa rõ tên", "Name not known"),
            value: value(line),
          })),
        }))}
      />
    </Section>
  )
}
