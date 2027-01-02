import { useId } from "react"
import { useInfiniteQuery, useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { LocalTime } from "@aov/ui/components/local-time"
import { referenceTranslation } from "@aov/ui/lib/entity-rich-text"
import { playerName } from "@aov/ui/lib/player-name"
import {
  inReadersLanguage,
  playedTeams,
  playedTeamsLine,
  playedTeamTag,
  playerViewTitle,
  titledAbroad,
} from "@aov/ui/lib/player-view"
import { clockLength, libraryTitle, type LibraryPlayedTeam, type LibraryVideo } from "@aov/ui/lib/video-library"
import { videoThumbnail } from "@aov/ui/lib/video-playback"
import { playerViewsQuery } from "../lib/feed-queries"
import { wikiCatalogQuery } from "../lib/reference-api"
import { useFold } from "../lib/use-fold"
import { videoPath } from "../lib/video-paths"
import { roughAgo } from "./community-ui"
import { FoldButton } from "./fold-button"
import { StreamImage } from "./stream-image"
import { useStreamLocale } from "./stream-locale"
import { Tip } from "./stream-tip"
import "./player-views.css"

/** Cards shown before the rest unfold: a row on a computer, two of two on a phone. */
const SHOWN = 4
/** Places for heroes on a picture, beside the length of the video; with more heroes the last one counts the rest. */
const HEROES = 4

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

/** The region a channel speaks to, as players write it: "TH" of "th-TH". */
const regionOf = (locale: string) => locale.split("-").at(-1)!.toUpperCase()

/**
 * One video: its picture with the heroes played in one corner and the length in the other, then always three lines: whom
 * or what it shows, which part of what, and when. Each is cut to its line, so the cards of a row stand alike.
 */
function ViewCard({ video, ofMatch }: { video: LibraryVideo; ofMatch: boolean }) {
  const { text, languageTag, eventName } = useStreamLocale()
  const followed = video.playerMatch
  const match = followed?.match ?? null
  const length = clockLength(video.durationSeconds)
  const title = libraryTitle(video)
  // A title the reader may not be able to read stays in the tip: what the site knows of the video stands for it.
  const abroad = titledAbroad(video, languageTag)
  const known = ofMatch ? followed && playerName(followed.playerName) : match && playedTeams(match, languageTag)
  const name = known || (abroad && playerViewTitle(video, languageTag)) || title
  const teams = !ofMatch && match ? playedTeamsLine(match, languageTag) : null
  const when = match?.playedAt ?? video.publishedAt
  const games = match?.games.join(", ")
  const shown = games && text(`Ván ${games}`, `${match!.games.length > 1 ? "Games" : "Game"} ${games}`)
  // Without the games the channel's own words tell what part of the match it is.
  const part = ofMatch ? shown || (abroad ? video.channel.title : title) : match && eventName(match.competitionName)
  const about = part || video.channel.title
  return (
    <article className="pov-card">
      <div className="pov-picture">
        <img src={videoThumbnail({ providerVideoId: video.id }, "hq") ?? ""} alt="" loading="lazy" decoding="async" />
        <div className="pov-corners">
          <Heroes ids={video.heroIds} />
          {length && <span className="pov-length">{length}</span>}
        </div>
      </div>
      <h3 className="pov-name">
        {ofMatch && match?.teams[0] && <TeamLogo team={match.teams[0]} />}
        <Tip label={name} line={name === title ? undefined : title} cut={name === title} align="start">
          <Link to={videoPath(video)}>
            {teams?.map((piece) =>
              typeof piece === "string" ? (
                piece
              ) : (
                <span key={piece.id} className="pov-team">
                  <TeamLogo team={piece} />
                  {playedTeamTag(piece)}
                </span>
              ),
            ) ?? name}
          </Link>
        </Tip>
      </h3>
      <p className="pov-facts">
        <Tip label={about} cut>
          <span className="pov-about">{about}</span>
        </Tip>
      </p>
      <p className="pov-facts">
        <LocalTime value={when} label={() => roughAgo(when, Date.now(), languageTag)} locale={languageTag} />
        {video.versions.length > 0 && (
          <span className="pov-others">
            {text("Bản", "Also")}{" "}
            {video.versions.map((version, at) => (
              <span key={version.id}>
                {at > 0 && ", "}
                <Tip label={version.channel.title}>
                  <Link className="pov-other" to={videoPath(version)} aria-label={version.channel.title}>
                    {regionOf(version.channel.locale)}
                  </Link>
                </Tip>
              </span>
            ))}
          </span>
        )}
      </p>
    </article>
  )
}

/** The logo of a team beside words that name it or its player, which is why it is not read out. */
const TeamLogo = ({ team }: { team: LibraryPlayedTeam }) => (
  <StreamImage
    aria-hidden
    className="pov-logo"
    src={team.logoUrl}
    darkSrc={team.logoDarkUrl}
    logo
    name={team.shortName || team.name}
  />
)

/** The heroes played, each by its picture; nothing until the Wiki has answered with them. */
function Heroes({ ids }: { ids: readonly string[] }) {
  const { text, languageTag } = useStreamLocale()
  const catalog = useQuery({ ...wikiCatalogQuery(languageTag), enabled: ids.length > 0 }).data
  const heroes = ids.flatMap((id) => {
    const hero = catalog?.find((entity) => entity.kind === "hero" && entity.id === id)
    return hero?.icon ? { id, icon: hero.icon, name: referenceTranslation(hero, languageTag)?.name ?? "" } : []
  })
  if (!heroes.length) return null
  const shown = heroes.length > HEROES ? HEROES - 1 : HEROES
  const rest = heroes.slice(shown)
  return (
    <ul className="pov-heroes" aria-label={text("Tướng", "Heroes")}>
      {heroes.slice(0, shown).map((hero) => (
        <li key={hero.id}>
          <Tip label={hero.name}>
            <img src={hero.icon} alt={hero.name} loading="lazy" decoding="async" />
          </Tip>
        </li>
      ))}
      {rest.length > 0 && (
        <li>
          <Tip label={rest.map((hero) => hero.name).join(", ")}>
            <span>+{rest.length}</span>
          </Tip>
        </li>
      )}
    </ul>
  )
}
