import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import type { LibraryVideo } from "@aov/ui/lib/video-library"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { libraryHeroQuery } from "../../lib/library-api"
import { WikiIcon } from "../wiki-icon"
import { OfficialShortCard, OfficialVideoCard } from "./official-video-card"
import { OfficialVideoTheater } from "./official-theater"
import { ShortsPlayer } from "./shorts-player"
import { facesOf, useHeroFaces } from "./use-hero-faces"
import { useOpenedVideo } from "./use-opened-video"
import "./hero-official-videos.css"

const NO_VIDEOS: LibraryVideo[] = []

/**
 * Shorts and videos of the official channels that name a hero, on the hero's page: one row of each that scrolls
 * sideways, and the way to all of them in the video library. Nothing shows while the channels have none.
 */
export function HeroOfficialVideos({ heroId, heroName }: { heroId: string; heroName: string }) {
  const { href } = useWikiContext()
  const text = useWikiText()
  const faces = useHeroFaces()
  const query = useQuery(libraryHeroQuery(heroId))
  const short = useOpenedVideo("short")
  const watch = useOpenedVideo("watch")
  const shorts = query.data?.shorts.items ?? NO_VIDEOS
  const videos = query.data?.videos.items ?? NO_VIDEOS
  if (!shorts.length && !videos.length) return null
  const total = (query.data?.shorts.totalElements ?? 0) + (query.data?.videos.totalElements ?? 0)

  return (
    <section id="hero-channel-videos" className="wiki-hero-ov" aria-labelledby="hero-channel-videos-title">
      <header className="wiki-hero-ov-head">
        <h2 id="hero-channel-videos-title">
          {text("Kênh chính thức", "Official channels")}
          <small>{total}</small>
        </h2>
        <Link to={href(`/videos?hero=${encodeURIComponent(heroId)}`)}>
          {text("Xem tất cả", "See all")}
          <WikiIcon name="chevronRight" size={14} />
        </Link>
      </header>
      {shorts.length > 0 && (
        <ul className="wiki-hero-ov-rail" data-shape="tall" aria-label={`Shorts · ${heroName}`}>
          {shorts.map((video) => (
            <li key={video.id}>
              <OfficialShortCard
                video={video}
                faces={facesOf(faces, video.heroIds)}
                onOpen={(row) => short.open(row.id)}
              />
            </li>
          ))}
        </ul>
      )}
      {videos.length > 0 && (
        <ul className="wiki-hero-ov-rail" data-shape="wide" aria-label={`${text("Video", "Videos")} · ${heroName}`}>
          {videos.map((video) => (
            <li key={video.id}>
              <OfficialVideoCard
                video={video}
                faces={facesOf(faces, video.heroIds)}
                showCategory
                onOpen={(row) => watch.open(row.id)}
              />
            </li>
          ))}
        </ul>
      )}
      <ShortsPlayer
        shorts={shorts}
        openId={short.id}
        faces={faces}
        hasMore={false}
        onMore={() => undefined}
        onSelect={short.select}
        onClose={short.close}
      />
      <OfficialVideoTheater
        videos={videos}
        openId={watch.id}
        heading={heroName}
        onSelect={watch.select}
        onClose={watch.close}
      />
    </section>
  )
}
