import { useId, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import { libraryThumbnail, type LibraryVideo } from "@aov/ui/lib/video-library"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { WikiIcon } from "../../../components/wiki-icon"
import { SlideRow } from "../../../components/slide-row"
import { libraryHeroQuery } from "../../../lib/library-api"
import { useHeroVideos, useVideoParam, VideoGallery } from "../../../components/videos/subject-videos"
import { canPlayHere } from "../../../components/videos/video-player"
import { VideoTheater } from "../../../components/videos/video-theater"
import type { PublicVideo } from "../../../components/videos/video-model"
import { SocialPlatformIcon } from "@aov/ui/components/social-platform-icon"
import { Faces, OfficialShortCard, OfficialVideoCard } from "../../../components/official-videos/official-video-card"
import { OfficialVideoTheater } from "../../../components/official-videos/official-theater"
import { ShortsPlayer } from "../../../components/official-videos/shorts-player"
import { facesOf, useHeroFaces, type HeroFace } from "../../../components/official-videos/use-hero-faces"
import { useOpenedVideo } from "../../../components/official-videos/use-opened-video"
import { ArtVideoCard } from "../../../components/videos/art-video-card"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { filledShelves, heroShelves, isTikTokTip, SHELF_NAMES, type VideoShelf } from "../model/hero-video-shelves"
import type { Handbook } from "./hero-handbook"
import "./hero-video-hub.css"

/** The hero's videos by shelf: the official channels' newest of each kind, and how many each shelf stands for. */
function useHeroLibrary(heroId: string, wikiCount: number, tikTokCount: number, holderId?: string) {
  const query = useQuery(libraryHeroQuery(heroId, holderId))
  return heroShelves(query.data, wikiCount, tikTokCount)
}

/**
 * A TikTok tip an editor pasted (ADR-057). TikTok gives no still to keep, so the card shows its mark, the title and the
 * channel; a link TikTok does not let the page play opens on TikTok.
 */
function TikTokTipCard({ video, faces, onOpen }: { video: PublicVideo; faces: HeroFace[]; onOpen: () => void }) {
  const playable = canPlayHere(video)
  const body = (
    <>
      <span className="wiki-hero-vh-tiktok-mark" aria-hidden="true">
        <SocialPlatformIcon url={video.url} size={40} />
      </span>
      <Faces faces={faces} />
      <span className="wiki-ov-short-text">
        <span className="wiki-ov-short-title">{video.title}</span>
        {video.channelName && <span className="wiki-ov-short-channel">{video.channelName}</span>}
        <span className="wiki-ov-short-views">TikTok</span>
      </span>
    </>
  )
  return playable ? (
    <button type="button" className="wiki-ov-short wiki-hero-vh-tiktok" data-video-card={video.id} onClick={onOpen}>
      {body}
    </button>
  ) : (
    <a className="wiki-ov-short wiki-hero-vh-tiktok" href={video.url} target="_blank" rel="noreferrer">
      {body}
    </a>
  )
}

/** A row of cards; when the channels hold more than it shows, its last tile leads to the rest in the video library. */
function Rail({
  videos,
  count,
  rest,
  shape,
  label,
  faces,
  showCategory = true,
  onOpen,
}: {
  videos: readonly LibraryVideo[]
  count: number
  rest: string
  shape: "wide" | "tall"
  label: string
  faces: Map<string, HeroFace>
  /** Off where every card is of one category, such as the creators' tips; their Shorts then name the channel. */
  showCategory?: boolean
  onOpen: (video: LibraryVideo) => void
}) {
  const text = useWikiText()
  const left = count - videos.length
  return (
    <SlideRow as="ul" row={{ className: "wiki-hero-vh-rail", "data-shape": shape, "aria-label": label }}>
      {videos.map((video) => (
        <li key={video.id}>
          {shape === "tall" ? (
            <OfficialShortCard
              video={video}
              faces={facesOf(faces, video.heroIds)}
              showChannel={!showCategory}
              onOpen={onOpen}
            />
          ) : (
            <OfficialVideoCard
              video={video}
              faces={facesOf(faces, video.heroIds)}
              showCategory={showCategory}
              onOpen={onOpen}
            />
          )}
        </li>
      ))}
      {left > 0 && (
        <li className="wiki-hero-vh-rest">
          <Link to={rest}>
            <strong>+{left}</strong>
            <span>
              {text("Xem trong thư viện", "See in the library")}
              <WikiIcon name="chevronRight" size={14} />
            </span>
          </Link>
        </li>
      )}
    </SlideRow>
  )
}

/**
 * Every video of the hero in one section: the official channels' spotlights and guides first, then the creators' tips
 * (ADR-057), then the official Shorts and other videos, then the videos the Wiki's editors picked, one tab each. Every
 * player stays mounted, so a shortcut elsewhere on the page or a shared link opens its video whichever tab is showing.
 */
export function HeroVideoHub({
  heroId,
  holderId,
  heroName,
  handbook,
}: {
  heroId: string
  /** On a form's page, the hero holding it: videos naming that hero without the form are about every form (ADR-024). */
  holderId?: string
  heroName: string
  handbook: Handbook
}) {
  const { href } = useWikiContext()
  const text = useWikiText()
  const ids = useId()
  const faces = useHeroFaces()
  const wiki = handbook.videos.general.filter((video) => !isTikTokTip(video))
  const tikToks = handbook.videos.general.filter(isTikTokTip)
  const library = useHeroLibrary(heroId, wiki.length, tikToks.length, holderId)
  const videoParam = useVideoParam()
  const tikTokPlaylist = tikToks.filter(canPlayHere)
  const tikTokPlaying = tikTokPlaylist.find((video) => video.id === videoParam.id) ?? null
  const short = useOpenedVideo("short")
  const watch = useOpenedVideo("watch")
  const { counts } = library
  const shelves = filledShelves(counts)
  const libraryPath = (show?: string) =>
    href(`/videos?${show ? `show=${show}&` : ""}hero=${encodeURIComponent(heroId)}`)
  const [chosen, setChosen] = useState<VideoShelf | null>(null)
  if (!shelves.length) return null
  const shown = chosen && shelves.includes(chosen) ? chosen : shelves[0]!
  const official = [...library.guides, ...library.more]
  const tabId = (shelf: VideoShelf) => `${ids}-tab-${shelf}`
  const panelId = (shelf: VideoShelf) => `${ids}-panel-${shelf}`
  const panel = (shelf: VideoShelf) => ({
    role: "tabpanel",
    id: panelId(shelf),
    "aria-labelledby": tabId(shelf),
    hidden: shown !== shelf,
    className: "wiki-hero-vh-panel",
  })

  return (
    <section id="hero-videos" className="wiki-hero-vh" aria-labelledby="hero-videos-title" tabIndex={-1}>
      <header className="wiki-hero-section-head">
        <h2 id="hero-videos-title">
          {text("Video", "Videos")} <small>{library.total}</small>
        </h2>
        {library.total - counts.TIPS > counts.WIKI && (
          <Link className="wiki-hero-vh-all" to={libraryPath()}>
            {text("Thư viện video", "Video library")}
            <WikiIcon name="chevronRight" size={14} />
          </Link>
        )}
      </header>
      {shelves.length > 1 && (
        <div className="wiki-hero-vh-tabs" role="tablist" aria-label={text("Loại video", "Kind of video")}>
          {shelves.map((shelf) => (
            <button
              key={shelf}
              type="button"
              role="tab"
              id={tabId(shelf)}
              aria-controls={panelId(shelf)}
              aria-selected={shown === shelf}
              tabIndex={shown === shelf ? 0 : -1}
              onClick={() => setChosen(shelf)}
              onKeyDown={(event) => {
                const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0
                if (!step) return
                const next = shelves[(shelves.indexOf(shelf) + step + shelves.length) % shelves.length]!
                setChosen(next)
                document.getElementById(tabId(next))?.focus()
              }}
            >
              {text(...SHELF_NAMES[shelf])}
              <span>{counts[shelf]}</span>
            </button>
          ))}
        </div>
      )}
      {counts.GUIDES > 0 && (
        <div {...panel("GUIDES")}>
          <Rail
            videos={library.guides}
            count={counts.GUIDES}
            rest={libraryPath()}
            shape="wide"
            label={`${text(...SHELF_NAMES.GUIDES)} · ${heroName}`}
            faces={faces}
            onOpen={(video) => watch.open(video.id)}
          />
        </div>
      )}
      {counts.TIPS > 0 && (
        <div {...panel("TIPS")}>
          {library.tips.length > 0 && (
            <Rail
              videos={library.tips}
              count={library.tips.length}
              rest={libraryPath()}
              shape="wide"
              label={`${text(...SHELF_NAMES.TIPS)}: ${heroName}`}
              faces={faces}
              showCategory={false}
              onOpen={(video) => watch.open(video.id)}
            />
          )}
          {/* Shorts and TikTok videos share one row of tall cards; each plays in its own player. */}
          {library.tipShorts.length + tikToks.length > 0 && (
            <SlideRow
              as="ul"
              row={{
                className: "wiki-hero-vh-rail",
                "data-shape": "tall",
                "aria-label": `${text("Shorts và TikTok mẹo", "Tip Shorts and TikToks")}: ${heroName}`,
              }}
            >
              {library.tipShorts.map((video) => (
                <li key={video.id}>
                  <OfficialShortCard
                    video={video}
                    faces={facesOf(faces, video.heroIds)}
                    showChannel
                    onOpen={() => short.open(video.id)}
                  />
                </li>
              ))}
              {tikToks.map((video) => (
                <li key={video.id}>
                  <TikTokTipCard video={video} faces={facesOf(faces, [heroId])} onOpen={() => videoParam.open(video)} />
                </li>
              ))}
            </SlideRow>
          )}
        </div>
      )}
      {counts.SHORTS > 0 && (
        <div {...panel("SHORTS")}>
          <Rail
            videos={library.shorts}
            count={counts.SHORTS}
            rest={libraryPath("shorts")}
            shape="tall"
            label={`Shorts · ${heroName}`}
            faces={faces}
            onOpen={(video) => short.open(video.id)}
          />
        </div>
      )}
      {counts.MORE > 0 && (
        <div {...panel("MORE")}>
          <Rail
            videos={library.more}
            count={counts.MORE}
            rest={libraryPath()}
            shape="wide"
            label={`${text(...SHELF_NAMES.MORE)} · ${heroName}`}
            faces={faces}
            onOpen={(video) => watch.open(video.id)}
          />
        </div>
      )}
      {/* Always drawn when the Wiki has videos: its player opens the lore videos the overview links to. */}
      {counts.WIKI > 0 && (
        <div {...panel("WIKI")}>
          <VideoGallery
            videos={wiki}
            heading={text(...SHELF_NAMES.WIKI)}
            headingLevel={3}
            headless
            patchName={handbook.videos.patchName}
          />
        </div>
      )}
      <ShortsPlayer
        shorts={library.shorts}
        openId={short.id}
        faces={faces}
        hasMore={false}
        onMore={() => undefined}
        onSelect={short.select}
        onClose={short.close}
      />
      <OfficialVideoTheater
        videos={official}
        openId={watch.id}
        heading={heroName}
        onSelect={watch.select}
        onClose={watch.close}
      />
      {/* The tips play apart from the official videos: each player opens only the videos of its own list. */}
      <ShortsPlayer
        shorts={library.tipShorts}
        openId={short.id}
        faces={faces}
        hasMore={false}
        onMore={() => undefined}
        onSelect={short.select}
        onClose={short.close}
      />
      <OfficialVideoTheater
        videos={library.tips}
        openId={watch.id}
        heading={heroName}
        byChannel
        onSelect={watch.select}
        onClose={watch.close}
      />
      <VideoTheater
        video={tikTokPlaying}
        playlist={tikTokPlaylist}
        heading={heroName}
        label={(video) => video.channelName ?? "TikTok"}
        onSelect={videoParam.select}
        onClose={videoParam.close}
      />
    </section>
  )
}

/** Brings the video section into view and gives it focus. */
function goToVideos() {
  const section = document.getElementById("hero-videos")
  section?.scrollIntoView({ block: "start" })
  section?.focus({ preventScroll: true })
}

/**
 * The channel's spotlight on the hero, on the hero's artwork (owner's choice, 06/12/2026): a framed still that plays it
 * where the reader is, under it its name and the count of every video, which leads to the video section.
 */
export function HeroSpotlight({ heroId, holderId }: { heroId: string; holderId?: string }) {
  const text = useWikiText()
  const compact = usePageLayout() === "compact"
  const { general } = useHeroVideos(heroId)
  const tikToks = general.filter(isTikTokTip).length
  const library = useHeroLibrary(heroId, general.length - tikToks, tikToks, holderId)
  const watch = useOpenedVideo("watch")
  const spotlight = library.spotlight
  if (!spotlight) return null
  return (
    <ArtVideoCard
      className="wiki-hero-spotlight"
      still={libraryThumbnail(spotlight.id, "mq")}
      label={text("Tâm điểm tướng", "Hero spotlight")}
      title={spotlight.title}
      onPlay={() => watch.open(spotlight.id)}
      // A phone shows the card small just above the name, with no room for the count.
      more={
        compact ? undefined : { label: text(`${library.total} video`, `${library.total} videos`), onClick: goToVideos }
      }
      small={compact}
    />
  )
}
