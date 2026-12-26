import { useStreamLocale } from "../../../components/stream-locale"
import { gamesText } from "../../../lib/feed-words"
import type { StatsPart } from "../../../lib/statistics-routes"
import type { StatsData } from "./stats-data"
import "./stats-parts.css"

/** The places of the statistics, each named in Vietnamese and in English. */
export const PART_NAMES: Record<StatsPart, readonly [string, string]> = {
  overview: ["Thống kê", "Statistics"],
  heroes: ["Tướng", "Heroes"],
  tiers: ["Bảng tier", "Tier list"],
  players: ["Tuyển thủ", "Players"],
  teams: ["Đội", "Teams"],
  clubs: ["Số liệu các đội", "Teams in numbers"],
  games: ["Tìm ván", "Find games"],
  found: ["Các ván", "Games"],
  mvps: ["MVP", "MVPs"],
}

/** Says so where some of the games counted do not show their bans; nothing while all of them do. */
export function BansUnknown({ data: { counted } }: { data: StatsData }) {
  const { text, languageTag } = useStreamLocale()
  const unknown = counted.games - counted.shown
  if (!unknown) return null
  const games = gamesText(unknown, text, languageTag)
  return (
    <p className="tn-stats-unknown">
      {unknown === counted.games
        ? text("Các ván này chưa ghi lượt cấm.", "The bans of these games are not recorded.")
        : text(
            `${games} chưa ghi lượt cấm, nên số lần bị cấm và có mặt chỉ tính phần đã ghi.`,
            `The bans of ${games} are not recorded: bans and presence count only what is.`,
          )}
    </p>
  )
}
