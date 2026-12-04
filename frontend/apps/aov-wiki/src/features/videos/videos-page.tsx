import { useCallback, useMemo } from "react"
import { useInfiniteQuery, useQuery } from "@tanstack/react-query"
import { useSearchParams } from "react-router"
import {
  isLibraryCategory,
  LIBRARY_CATEGORIES,
  libraryCategoryName,
  type LibraryCategory,
  type LibraryCategoryRow,
  type LibraryVideo,
} from "@aov/ui/lib/video-library"
import { OfficialVideoTheater } from "../../components/official-videos/official-theater"
import { ShortsPlayer } from "../../components/official-videos/shorts-player"
import { useHeroFaces } from "../../components/official-videos/use-hero-faces"
import { useOpenedVideo } from "../../components/official-videos/use-opened-video"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { libraryListQuery, libraryOverviewQuery, libraryVideoQuery } from "../../lib/library-api"
import { HeroFilter } from "./hero-filter"
import { VideosLead } from "./videos-lead"
import { ShortsShelf, VideoGrid, VideoShelf } from "./video-shelves"
import "./videos-page.css"

/** What the page lists: everything by shelves, the Shorts, or one category. */
type Show = "all" | "shorts" | LibraryCategory

const NO_VIDEOS: LibraryVideo[] = []
const NO_ROWS: LibraryCategoryRow[] = []

function readShow(value: string | null): Show {
  if (value === "shorts") return "shorts"
  const category = value?.toUpperCase()
  return isLibraryCategory(category) ? category : "all"
}

/**
 * Videos and Shorts of the official channels (ADR-046). It opens on shelves: the newest Shorts, then the newest videos
 * of each category. A chip lists the Shorts or one category in full, and a hero narrows everything to the videos that
 * name the hero. Shorts play one screen each; long videos play in the Wiki's theater.
 */
export function VideosPage() {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const faces = useHeroFaces()
  const [params, setParams] = useSearchParams()
  const show = readShow(params.get("show"))
  const heroId = params.get("hero")
  const short = useOpenedVideo("short")
  const watch = useOpenedVideo("watch")

  const overview = useQuery(libraryOverviewQuery())
  const shorts = useInfiniteQuery(libraryListQuery({ form: "SHORT", heroId: heroId ?? undefined }))
  const listed = show === "shorts" || show === "all" ? undefined : show
  const videos = useInfiniteQuery({
    ...libraryListQuery({ form: "VIDEO", category: listed, heroId: heroId ?? undefined }),
    enabled: show !== "shorts" && (show !== "all" || !!heroId),
  })
  const shortList = useMemo(() => shorts.data?.pages.flatMap((page) => page.items) ?? NO_VIDEOS, [shorts.data])
  const videoList = useMemo(() => videos.data?.pages.flatMap((page) => page.items) ?? NO_VIDEOS, [videos.data])

  const change = (key: "show" | "hero", value: string | null) =>
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        if (value) next.set(key, value)
        else next.delete(key)
        return next
      },
      { preventScrollReset: true },
    )

  // A link can name a Short or a video older than the part of the list loaded so far.
  const shortMissing = !!short.id && shorts.isSuccess && !shortList.some((video) => video.id === short.id)
  const lonelyShort = useQuery(libraryVideoQuery(shortMissing ? short.id : null))
  const playerShorts = useMemo(
    () => (shortMissing && lonelyShort.data ? [lonelyShort.data, ...shortList] : shortList),
    [shortMissing, lonelyShort.data, shortList],
  )
  const rows = overview.data?.categories ?? NO_ROWS
  const theaterList = useMemo(() => {
    if (!watch.id) return NO_VIDEOS
    if (videoList.some((video) => video.id === watch.id)) return videoList
    return rows.find((row) => row.videos.some((video) => video.id === watch.id))?.videos ?? NO_VIDEOS
  }, [watch.id, videoList, rows])
  const lonelyVideo = useQuery(
    libraryVideoQuery(watch.id && overview.isSuccess && !theaterList.length ? watch.id : null),
  )
  const playlist = theaterList.length ? theaterList : lonelyVideo.data ? [lonelyVideo.data] : NO_VIDEOS

  const moreShorts = useCallback(() => {
    if (shorts.hasNextPage && !shorts.isFetchingNextPage) void shorts.fetchNextPage()
  }, [shorts])
  const openShort = (video: LibraryVideo) => short.open(video.id)
  const openVideo = (video: LibraryVideo) => watch.open(video.id)
  const counts = new Map(rows.map((row) => [row.category, row.total]))
  const chips: { key: Show; label: string; total?: number }[] = [
    { key: "all", label: text("Tất cả", "All") },
    { key: "shorts", label: "Shorts", total: overview.data?.shortCount },
    ...LIBRARY_CATEGORIES.filter((category) => counts.has(category)).map((category) => ({
      key: category,
      label: libraryCategoryName(category, locale),
      total: counts.get(category),
    })),
  ]
  const heroName = heroId ? faces.get(heroId)?.name : undefined

  return (
    <div className="wiki-vids">
      <VideosLead channels={overview.data?.channels ?? []} />
      <div className="wiki-vids-bar">
        <div className="wiki-vids-chips" role="group" aria-label={text("Loại video", "Kind of video")}>
          {chips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              aria-pressed={show === chip.key}
              onClick={() => change("show", chip.key === "all" ? null : chip.key.toLowerCase())}
            >
              {chip.label}
              {chip.total !== undefined && !heroId && <small>{chip.total}</small>}
            </button>
          ))}
        </div>
        <HeroFilter faces={faces} chosen={heroId} onChoose={(id) => change("hero", id)} />
      </div>

      {show === "all" && (
        <ShortsShelf
          title={heroName ? `Shorts · ${heroName}` : "Shorts"}
          total={heroId ? undefined : overview.data?.shortCount}
          shorts={shortList.slice(0, 16)}
          faces={faces}
          onAll={() => change("show", "shorts")}
          onOpen={openShort}
        />
      )}
      {show === "all" &&
        !heroId &&
        rows.map((row, index) => (
          <VideoShelf
            key={row.category}
            title={libraryCategoryName(row.category, locale)}
            total={row.total}
            videos={row.videos}
            faces={faces}
            lead={index === 0}
            onAll={() => change("show", row.category.toLowerCase())}
            onOpen={openVideo}
          />
        ))}
      {show === "all" && !heroId && overview.isSuccess && !rows.length && !shortList.length && (
        <p className="wiki-vids-empty">{text("Chưa có video.", "No videos yet.")}</p>
      )}
      {show === "shorts" && (
        <VideoGrid
          videos={shortList}
          shape="tall"
          faces={faces}
          query={shorts}
          empty={text("Chưa có Shorts.", "No Shorts yet.")}
          onOpen={openShort}
        />
      )}
      {(show !== "all" || heroId) && show !== "shorts" && (
        <section className="wiki-vids-shelf" data-kind="grid">
          {heroId && show === "all" && <h2 className="wiki-vids-grid-title">{text("Video", "Videos")}</h2>}
          <VideoGrid
            videos={videoList}
            shape="wide"
            faces={faces}
            query={videos}
            showCategory={show === "all"}
            empty={text("Chưa có video.", "No videos yet.")}
            onOpen={openVideo}
          />
        </section>
      )}

      <ShortsPlayer
        shorts={playerShorts}
        openId={short.id}
        faces={faces}
        hasMore={!!shorts.hasNextPage}
        onMore={moreShorts}
        onSelect={short.select}
        onClose={short.close}
      />
      <OfficialVideoTheater
        videos={playlist}
        openId={watch.id}
        heading={text("Kênh chính thức", "Official channels")}
        onSelect={watch.select}
        onClose={watch.close}
      />
    </div>
  )
}
