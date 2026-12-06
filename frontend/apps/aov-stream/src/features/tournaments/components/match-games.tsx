import { useMemo } from "react"
import type { VideoLink } from "@aov/community-contracts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { readVideoLink } from "@aov/ui/lib/video-playback"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { useWatch } from "../../../components/use-watch"
import { otherMatchVideos } from "../../../lib/match-model"
import { plainNote } from "../../../lib/tournament-model"
import type { WatchView } from "../../../lib/watch-store"
import { gameWatch } from "../../../lib/watch-story"
import type { WatchMatch } from "../../../lib/watch-types"
import { GameRow } from "./game-card"
import { matchStatus } from "./match-row"
import { PairGamesLink } from "./pair-games-link"
import type { Match } from "./use-match"
import "./match-games.css"

/** What the list of games says while it has none, by where the match stands. */
const NO_GAMES: Record<string, readonly [string, string]> = {
  LIVE: [
    "Trận đang diễn ra. Các ván đấu sẽ có ở đây sau khi được ghi nhận.",
    "The match is live. Its games appear here once recorded.",
  ],
  UPCOMING: [
    "Trận chưa diễn ra. Các ván đấu sẽ có ở đây sau khi trận kết thúc.",
    "The match has not been played. Its games appear here once it ends.",
  ],
  UNSCHEDULED: [
    "Trận chưa diễn ra. Các ván đấu sẽ có ở đây sau khi trận kết thúc.",
    "The match has not been played. Its games appear here once it ends.",
  ],
  PENDING: ["Chưa có ván nào của trận này được ghi nhận.", "No game of this match is recorded yet."],
  SCORED: ["Chưa có ván nào của trận này được ghi nhận.", "No game of this match is recorded yet."],
  FINISHED: ["Chưa có ván nào của trận này được ghi nhận.", "No game of this match is recorded yet."],
}

const hostName = (url: string) => {
  try {
    return new URL(url).host.replace(/^www\./, "")
  } catch {
    return url
  }
}

/** Re-streams of the match to watch elsewhere, such as one with commentators of another language. */
function OtherVideos({ links }: { links: VideoLink[] }) {
  const { text } = useStreamLocale()
  return (
    <nav className="tn-other-videos" aria-label={text("Video khác của trận", "Other videos of this match")}>
      <span>{text("Video khác", "Other videos")}</span>
      {links.map((link) => (
        <a key={link.url} href={link.url} target="_blank" rel="noreferrer noopener">
          {link.label || (readVideoLink(link.url) ? "YouTube" : hostName(link.url))}{" "}
          <StreamIcon name="external" size={13} />
        </a>
      ))}
    </nav>
  )
}

/** The number of the game of a match that its video shows now, or null where that video is not open. */
function gameOnScreen({ match, place, player, chosen }: WatchView, seriesId: string | undefined) {
  if (!seriesId || match?.seriesId !== seriesId || player === "CLOSED") return null
  return (place?.chapter ?? match.story.chapters[chosen])?.number ?? null
}

/** The games of a match, or what to expect of them while none is recorded. */
export function MatchGames({ match, film }: { match: Match; film: WatchMatch | null }) {
  const { text } = useStreamLocale()
  const { entry, games, list, linkedSeriesId, series } = match
  // A game whose place in the video is known plays from its line, on this page.
  const playable = useMemo(
    () => (film ? new Set(list.filter((game) => gameWatch(game, list) === "GAME").map(({ id }) => id)) : null),
    [film, list],
  )
  const onScreen = useWatch((view) => gameOnScreen(view, film?.seriesId))
  const note = plainNote(series?.note || "")
  const link = series?.sourceUrl || entry?.competition.content.plan.sourceUrl
  // A video that can be watched here is what the head leads to.
  const video = link && readVideoLink(link)?.providerVideoId
  const source = video && film?.story.videos.includes(video) ? null : link
  const others = otherMatchVideos(series, list)
  // On a phone the board of the series under the games shows every pick, each under its player, so the games say only
  // who won them.
  const bare = usePageLayout() === "compact" && list.length > 1
  return (
    <section className="tn-match-games" aria-labelledby="match-games">
      <div className="tn-heading" data-flush="">
        <h2 id="match-games">{text("Các ván đấu", "Games")}</h2>
        {entry && <PairGamesLink entry={entry} shown={list.length} />}
      </div>
      {linkedSeriesId && games.isPending ? (
        <div
          className="tn-game-list"
          role="status"
          aria-label={text("Đang tải các ván của trận", "Loading the games of this match")}
        >
          {Array.from({ length: 3 }, (_, index) => (
            <span key={index} className="hub-skeleton tn-game-skeleton" />
          ))}
        </div>
      ) : games.isError && !games.data ? (
        <p className="tn-quiet" role="alert">
          {text("Chưa tải được các ván của trận.", "The games of this match could not be loaded.")}{" "}
          <button type="button" onClick={() => void games.refetch()}>
            {text("Thử lại", "Retry")}
          </button>
        </p>
      ) : list.length ? (
        <div className="tn-game-list">
          {list.map((game) => (
            <GameRow
              key={game.id}
              game={game}
              bare={bare}
              play={playable?.size ? playable.has(game.id) : null}
              on={onScreen === game.content.number}
            />
          ))}
        </div>
      ) : (
        <p className="tn-quiet">{text(...NO_GAMES[entry ? matchStatus(entry) : "FINISHED"]!)}</p>
      )}
      {(note || source || others.length > 0) && (
        <footer className="tn-footnote">
          {note && <p>{note}</p>}
          {source && (
            <a href={source} target="_blank" rel="noreferrer noopener">
              {text("Nguồn trận đấu", "Match source")} <StreamIcon name="external" size={13} />
            </a>
          )}
          {others.length > 0 && <OtherVideos links={others} />}
        </footer>
      )}
    </section>
  )
}
