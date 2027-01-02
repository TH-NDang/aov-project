import { useId, useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router"
import { libraryThumbnail, type LibraryVideo } from "@aov/ui/lib/video-library"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { WikiIcon } from "../../../components/wiki-icon"
import { SlideRow } from "../../../components/slide-row"
import { libraryHeroQuery } from "../../../lib/library-api"
import { useHeroVideos, VideoGallery } from "../../../components/videos/subject-videos"
import { OfficialShortCard, OfficialVideoCard } from "../../../components/official-videos/official-video-card"
import { OfficialVideoTheater } from "../../../components/official-videos/official-theater"
import { ShortsPlayer } from "../../../components/official-videos/shorts-player"
import { facesOf, useHeroFaces, type HeroFace } from "../../../components/official-videos/use-hero-faces"
import { useOpenedVideo } from "../../../components/official-videos/use-opened-video"
import { ArtVideoCard } from "../../../components/videos/art-video-card"
import { useOutdatedVideos, type OutdatedVideos } from "../../../components/videos/use-outdated-videos"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { filledShelves, heroShelves, SHELF_NAMES, type VideoShelf } from "../model/hero-video-shelves"
import type { Handbook } from "./hero-handbook"
import "./hero-video-hub.css"

/**
 * The hero's videos by shelf: the official channels' newest of each kind, and how many each shelf stands for. They wait
 * for the hero's history, so an old spotlight never shows for a moment before it moves away.
 */
function useHeroLibrary(heroId: string, wikiCount: number, outdated: OutdatedVideos, holderId?: string) {
  const { locale } = useWikiContext()
  const query = useQuery(libraryHeroQuery(heroId, holderId, locale))
  return heroShelves(outdated.pending ? undefined : query.data, wikiCount, (video) => !!outdated.library(video))
}

/** A row of cards; when the channels hold more than it shows, its last tile leads to the rest in the video library. */
function Rail({
  videos,
  count,
  rest,
  shape,
  label,
  faces,
  about,
  showCategory = true,
  onOpen,
}: {
  videos: readonly LibraryVideo[]
  count: number
  rest: string
  shape: "wide" | "tall"
  label: string
  faces: Map<string, HeroFace>
  about: readonly string[]
  showCategory?: boolean
  onOpen: (video: LibraryVideo) => void
}) {
  const text = useWikiText()
  const left = count - videos.length
  return (
    <SlideRow as="ul" row={{ className: "wiki-hero-vh-rail", "data-shape": shape, "aria-label": label }}>
      {videos.map((video) => (
        <li key={video.id} className={shape === "wide" ? "wiki-ov-cell" : undefined}>
          {shape === "tall" ? (
            <OfficialShortCard video={video} faces={facesOf(faces, video.heroIds)} onOpen={onOpen} />
          ) : (
            <OfficialVideoCard
              video={video}
              faces={facesOf(faces, video.heroIds)}
              about={about}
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
 * Every video of the hero in one section: the official channels' spotlights and guides first, then what players did with
 * the hero through their own eyes, their Shorts and other videos, then the videos the Wiki's editors picked, one tab each, and last the spotlights and guides that show
 * the hero as it was before its abilities changed. Every player stays mounted, so a shortcut elsewhere on the page or a
 * shared link opens its video whichever tab is showing.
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
  const about = useMemo(() => (holderId ? [heroId, holderId] : [heroId]), [heroId, holderId])
  const wiki = handbook.videos.general
  const { outdated } = handbook
  const library = useHeroLibrary(heroId, wiki.length, outdated, holderId)
  const short = useOpenedVideo("short")
  const watch = useOpenedVideo("watch")
  const { counts } = library
  const shelves = filledShelves(counts)
  const libraryPath = (show?: string) =>
    href(`/videos?${show ? `show=${show}&` : ""}hero=${encodeURIComponent(heroId)}`)
  const [chosen, setChosen] = useState<VideoShelf | null>(null)
  if (!shelves.length) return null
  const shown = chosen && shelves.includes(chosen) ? chosen : shelves[0]!
  const official = [...library.guides, ...library.views, ...library.more, ...library.old]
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
        {library.total > counts.WIKI && (
          <Link className="wiki-hero-vh-all" to={libraryPath()}>
            {text("Thư viện video", "Video library")}
            <WikiIcon name="chevronRight" size={14} />
          </Link>
        )}
      </header>
      {shelves.length > 1 && (
        <div className="wiki-hero-vh-tabs plate-tabs" role="tablist" aria-label={text("Loại video", "Kind of video")}>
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
            about={about}
            onOpen={(video) => watch.open(video.id)}
          />
        </div>
      )}
      {counts.VIEWS > 0 && (
        <div {...panel("VIEWS")}>
          <Rail
            videos={library.views}
            count={counts.VIEWS}
            rest={libraryPath("player_view")}
            shape="wide"
            label={`${text(...SHELF_NAMES.VIEWS)} · ${heroName}`}
            faces={faces}
            about={about}
            showCategory={false}
            onOpen={(video) => watch.open(video.id)}
          />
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
            about={about}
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
            about={about}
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
            outdated={outdated.wiki}
          />
        </div>
      )}
      {counts.OLD > 0 && (
        <div {...panel("OLD")}>
          <p className="wiki-hero-vh-old">{outdated.reason}</p>
          <Rail
            videos={library.old}
            count={counts.OLD}
            rest={libraryPath()}
            shape="wide"
            label={`${text(...SHELF_NAMES.OLD)} · ${heroName}`}
            faces={faces}
            about={about}
            showCategory={false}
            onOpen={(video) => watch.open(video.id)}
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
        about={about}
        outdated={outdated.library}
        onSelect={watch.select}
        onClose={watch.close}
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
 * where the reader is, under it its name and the count of every video, which leads to the video section. A spotlight
 * from before the hero's abilities last changed is not offered here.
 */
export function HeroSpotlight({ heroId, holderId }: { heroId: string; holderId?: string }) {
  const text = useWikiText()
  const compact = usePageLayout() === "compact"
  const { general } = useHeroVideos(heroId)
  const library = useHeroLibrary(heroId, general.length, useOutdatedVideos(heroId), holderId)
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
