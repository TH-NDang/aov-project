import { useMemo, useState } from "react"
import type { VideoLink } from "@aov/community-contracts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { readVideoLink } from "@aov/ui/lib/video-playback"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { useWatch } from "../../../components/use-watch"
import { otherMatchVideos } from "../../../lib/match-model"
import { plainNote } from "../../../lib/tournament-model"
import { told } from "../../../lib/watch-place"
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

const NONE: ReadonlySet<string> = new Set()

/**
 * The games whose end a viewer in the room has yet to come to, as the bar of the room keeps who won them: none out of
 * the room, once the match is watched, or once the viewer asks to see them all.
 */
export function useUntold(film: WatchMatch | null, watching: boolean) {
  const [shown, setShown] = useState(false)
  const ids = useWatch((view) =>
    film && watching && !shown
      ? film.story.chapters
          .filter((chapter) => !told(film.story, chapter, view.reached, view.done))
          .map((chapter) => chapter.game.id)
          .join(" ")
      : "",
  )
  const untold = useMemo(() => (ids ? new Set(ids.split(" ")) : NONE), [ids])
  return { untold, reveal: () => setShown(true) }
}

/**
 * The games of a match, or what to expect of them while none is recorded. Those in `untold` tell neither who won nor
 * who was picked, and one line says so, with a button that shows them.
 */
export function MatchGames({
  match,
  film,
  untold = NONE,
  onReveal,
}: {
  match: Match
  film: WatchMatch | null
  untold?: ReadonlySet<string>
  onReveal?: () => void
}) {
  const { text } = useStreamLocale()
  const { entry, games, list, linkedSeriesId, series } = match
  const note = plainNote(series?.note || "")
  const link = series?.sourceUrl || entry?.competition.content.plan.sourceUrl
  // A video that can be watched here is what the head leads to.
  const video = link && readVideoLink(link)?.providerVideoId
  const source = video && film?.story.videos.includes(video) ? null : link
  const others = otherMatchVideos(series, list)
  // On a phone the board of the series under the games shows every pick, each under its player, so the games say only
  // who won them.
  const bare = usePageLayout() === "compact" && list.length > 1
  const hiding = list.some((game) => untold.has(game.id))
  return (
    <section className="tn-match-games" aria-labelledby="match-games">
      <div className="tn-heading" data-flush="">
        <h2 id="match-games">{text("Các ván đấu", "Games")}</h2>
        {entry && <PairGamesLink entry={entry} shown={list.length} />}
      </div>
      {hiding && (
        <p className="tn-match-untold">
          <StreamIcon name="eyeOff" size={16} />
          <span>
            {text("Ván bạn chưa xem tới đang ẩn kết quả.", "Games you have yet to watch hide their results.")}
          </span>
          {onReveal && (
            <button type="button" onClick={onReveal}>
              {text("Hiện kết quả", "Show results")}
            </button>
          )}
        </p>
      )}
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
            <GameRow key={game.id} game={game} bare={bare} hidden={untold.has(game.id)} />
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
