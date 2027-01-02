import { useId } from "react"
import { useInfiniteQuery, useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { LocalTime } from "@aov/ui/components/local-time"
import { referenceTranslation } from "@aov/ui/lib/entity-rich-text"
import { playerName } from "@aov/ui/lib/player-name"
import { inReadersLanguage, playedTeams, playerViewTitle, titledAbroad } from "@aov/ui/lib/player-view"
import { clockLength, libraryTitle, type LibraryVideo } from "@aov/ui/lib/video-library"
import { videoThumbnail } from "@aov/ui/lib/video-playback"
import { playerViewsQuery } from "../lib/feed-queries"
import { wikiCatalogQuery } from "../lib/reference-api"
import { useFold } from "../lib/use-fold"
import { videoPath } from "../lib/video-paths"
import { FoldButton } from "./fold-button"
import { StreamImage } from "./stream-image"
import { useStreamLocale } from "./stream-locale"
import { Tip } from "./stream-tip"
import "./player-views.css"

/** Cards shown before the rest unfold: a row on a computer, two of two on a phone. */
const SHOWN = 4
/** Heroes a card shows; a match has at most seven games. */
const HEROES = 7

/**
 * The official channels' videos that follow a player through a match (ADR-111). On a player's page each card is named by
 * the teams and the tournament, on a match's page by the player. Nothing stands while there are none.
 */
export function PlayerViews(whose: { playerId: string } | { seriesId: string }) {
  const { text, languageTag } = useStreamLocale()
  const id = useId()
  const query = useInfiniteQuery(playerViewsQuery(whose, languageTag))
  const videos = query.data?.pages.flatMap((page) => page.items) ?? []
  const total = query.data?.pages[0]?.totalElements ?? 0
  const ofMatch = "seriesId" in whose
  const fold = useFold(videos, SHOWN, `player-views:${Object.values(whose)[0]}`)
  if (!videos.length) return null
  return (
    <section className="pov" aria-labelledby={id}>
      <div className="tn-heading" data-flush="">
        <h2 id={id}>
          {text("Góc nhìn tuyển thủ", "Player POV")}&nbsp;<small>{total.toLocaleString(languageTag)}</small>
        </h2>
      </div>
      <ul className="pov-cards">
        {fold.rows.map((video) => (
          <li key={video.id}>
            <ViewCard video={inReadersLanguage(video, languageTag)} ofMatch={ofMatch} />
          </li>
        ))}
      </ul>
      <FoldButton fold={fold} more={text(`Xem thêm ${total - SHOWN} video`, `${total - SHOWN} more videos`)} />
      {fold.whole && (
        <InfiniteScroll
          query={query}
          label={text("Đang tải thêm video", "Loading more videos")}
          retryLabel={text("Tải lại phần tiếp theo", "Load the next part again")}
        />
      )}
    </section>
  )
}

/** One video: its picture, whom or what it shows, when that was, and the heroes played. */
function ViewCard({ video, ofMatch }: { video: LibraryVideo; ofMatch: boolean }) {
  const { text, languageTag, eventName } = useStreamLocale()
  const followed = video.playerMatch
  const match = followed?.match ?? null
  const length = clockLength(video.durationSeconds)
  const named = ofMatch ? followed && playerName(followed.playerName) : match && playedTeams(match, languageTag)
  const title = libraryTitle(video)
  // A title the reader may not be able to read stays in the tip: what the site knows of the video stands for it.
  const abroad = titledAbroad(video, languageTag)
  const called = (abroad && playerViewTitle(video, languageTag)) || title
  const games = match?.games.join(", ")
  const shown = games && text(`Ván ${games}`, `${match!.games.length > 1 ? "Games" : "Game"} ${games}`)
  return (
    <article className="pov-card">
      <span className="pov-picture">
        <img src={videoThumbnail({ providerVideoId: video.id }, "hq") ?? ""} alt="" loading="lazy" decoding="async" />
        {length && <span className="pov-length">{length}</span>}
      </span>
      <h3 className="pov-name">
        {(ofMatch ? match?.teams.slice(0, 1) : match?.teams)?.map((team) => (
          <StreamImage
            key={team.id}
            className="pov-logo"
            src={team.logoUrl}
            darkSrc={team.logoDarkUrl}
            logo
            name={team.shortName || team.name}
          />
        ))}
        <Tip label={title} cut>
          <Link to={videoPath(video)}>{named || called}</Link>
        </Tip>
      </h3>
      <p className="pov-facts" data-own={ofMatch && !shown ? "" : undefined}>
        {ofMatch ? (
          // Without the games the channel's own words tell what part of the match it is.
          shown || (abroad ? video.channel.title : title)
        ) : (
          <>
            {match ? `${eventName(match.competitionName)}, ` : abroad && `${video.channel.title}, `}
            <LocalTime value={match?.playedAt ?? video.publishedAt} format={DAY} locale={languageTag} />
          </>
        )}
      </p>
      <Heroes ids={video.heroIds} />
      {video.versions.length > 0 && (
        <p className="pov-facts">
          {text("Cũng có trên", "Also on")}{" "}
          {video.versions.map((version, at) => (
            <span key={version.id}>
              {at > 0 && ", "}
              <Link className="pov-other" to={videoPath(version)}>
                {version.channel.title}
              </Link>
            </span>
          ))}
        </p>
      )}
    </article>
  )
}

const DAY: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric" }

/** The heroes played, each by its picture; nothing until the Wiki has answered with them. */
function Heroes({ ids }: { ids: readonly string[] }) {
  const { text, languageTag } = useStreamLocale()
  const catalog = useQuery({ ...wikiCatalogQuery(languageTag), enabled: ids.length > 0 }).data
  const heroes = ids.flatMap((id) => catalog?.find((entity) => entity.kind === "hero" && entity.id === id) ?? [])
  if (!heroes.length) return null
  return (
    <ul className="pov-heroes" aria-label={text("Tướng", "Heroes")}>
      {heroes.slice(0, HEROES).map((hero) => {
        const name = referenceTranslation(hero, languageTag)?.name ?? ""
        return (
          <li key={hero.id}>
            {hero.icon ? (
              <Tip label={name}>
                <img src={hero.icon} alt={name} loading="lazy" decoding="async" />
              </Tip>
            ) : (
              name
            )}
          </li>
        )
      })}
    </ul>
  )
}
