import { useCallback, useMemo, useState } from "react"
import { useInfiniteQuery, useQuery } from "@tanstack/react-query"
import { useSearchParams } from "react-router"
import { useContentTop } from "@aov/ui/hooks/use-content-top"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import {
  isLibraryCategory,
  LIBRARY_CATEGORIES,
  libraryCategoryName,
  type LibraryCategory,
  type LibraryCategoryRow,
  type LibraryVideo,
} from "@aov/ui/lib/video-library"
import { holdsVideo, inReadersLanguage } from "@aov/ui/lib/player-view"
import { OfficialVideoTheater } from "../../components/official-videos/official-theater"
import { ShortsPlayer } from "../../components/official-videos/shorts-player"
import { useHeroFaces } from "../../components/official-videos/use-hero-faces"
import { useOpenedVideo } from "../../components/official-videos/use-opened-video"
import { useOutdatedVideos } from "../../components/videos/use-outdated-videos"
import {
  usePinnedFilterBar,
  WikiFilterBar,
  WikiFilterChoices,
  WikiFilterClear,
  WikiFilterField,
  WikiFilterSheet,
} from "../../components/wiki-filter-bar"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { libraryListQuery, libraryOverviewQuery, libraryVideoQuery } from "../../lib/library-api"
import { freshShelves, freshShorts } from "./fresh-shelves"
import { HeroFilter } from "./hero-filter"
import { KindChips } from "./kind-chips"
import { VideosLead } from "./videos-lead"
import { CategoryShelvesWaiting, ShortsShelf, VideoGrid, VideoShelf } from "./video-shelves"
import "./videos-page.css"

/** What the page lists: everything by shelves, the Shorts, or one category. */
type Show = "all" | "shorts" | LibraryCategory

const NO_VIDEOS: LibraryVideo[] = []
const NO_ROWS: LibraryCategoryRow[] = []
const NO_HEROES: readonly string[] = []

function readShow(value: string | null): Show {
  if (value === "shorts") return "shorts"
  const category = value?.toUpperCase()
  return isLibraryCategory(category) ? category : "all"
}

/**
 * Videos and Shorts of the official channels (ADR-047). It opens on shelves: the Shorts of the last month, then the
 * videos of each category that are still news for it (`LIBRARY_FRESH_DAYS`). A chip lists the Shorts or one category in
 * full, and a hero narrows everything to the videos that name the hero, the outdated ones marked. Shorts play one screen each; long videos play
 * in the Wiki's theater.
 */
export function VideosPage() {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const faces = useHeroFaces()
  const [params, setParams] = useSearchParams()
  const show = readShow(params.get("show"))
  const heroId = params.get("hero")
  const outdated = useOutdatedVideos(heroId)
  const short = useOpenedVideo("short")
  const watch = useOpenedVideo("watch")
  const compact = usePageLayout() === "compact"
  const [kinds, setKinds] = useState(false)
  // The filters stay pinned under the header, so another kind or hero opens its list at the top, just under them.
  const { bar } = usePinnedFilterBar(compact)
  useContentTop(bar, `${show}|${heroId ?? ""}`, "after")

  const overview = useQuery(libraryOverviewQuery())
  // A form of a hero with forms also lists the videos that name its hero without the form (ADR-024).
  const holderId = heroId ? faces.get(heroId)?.holderId : undefined
  const about = useMemo(() => (heroId ? [heroId, ...(holderId ? [holderId] : [])] : NO_HEROES), [heroId, holderId])
  const shorts = useInfiniteQuery(libraryListQuery({ form: "SHORT", heroId: heroId ?? undefined, holderId, locale }))
  const listed = show === "shorts" || show === "all" ? undefined : show
  const videos = useInfiniteQuery({
    ...libraryListQuery({ form: "VIDEO", category: listed, heroId: heroId ?? undefined, holderId, locale }),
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
  const shortMissing = !!short.id && shorts.isSuccess && !shortList.some((video) => holdsVideo(video, short.id))
  const lonelyShort = useQuery(libraryVideoQuery(shortMissing ? short.id : null))
  const playerShorts = useMemo(
    () => (shortMissing && lonelyShort.data ? [lonelyShort.data, ...shortList] : shortList),
    [shortMissing, lonelyShort.data, shortList],
  )
  // The start of the library is one answer for every reader, so the version in their language is put first here.
  const rows = useMemo(
    () =>
      overview.data?.categories.map((row) => ({
        ...row,
        videos: row.videos.map((video) => inReadersLanguage(video, locale)),
      })) ?? NO_ROWS,
    [overview.data, locale],
  )
  const shelves = useMemo(() => freshShelves(rows), [rows])
  const shelfShorts = useMemo(() => (heroId ? shortList : freshShorts(shortList)).slice(0, 16), [heroId, shortList])
  const theaterList = useMemo(() => {
    if (!watch.id) return NO_VIDEOS
    const holds = (videos: readonly LibraryVideo[]) => videos.some((video) => holdsVideo(video, watch.id))
    if (holds(videoList)) return videoList
    return (shelves.find((row) => holds(row.videos)) ?? rows.find((row) => holds(row.videos)))?.videos ?? NO_VIDEOS
  }, [watch.id, videoList, shelves, rows])
  const lonelyVideo = useQuery(
    libraryVideoQuery(watch.id && overview.isSuccess && !theaterList.length ? watch.id : null),
  )
  const playlist = theaterList.length ? theaterList : lonelyVideo.data ? [lonelyVideo.data] : NO_VIDEOS

  const moreShorts = useCallback(() => {
    if (shorts.hasNextPage && !shorts.isFetchingNextPage) void shorts.fetchNextPage()
  }, [shorts])
  const openShort = (video: LibraryVideo) => short.open(video.id)
  const openVideo = (video: LibraryVideo) => watch.open(video.id)
  const withVideos = new Set(rows.map((row) => row.category))
  const chips: { key: Show; label: string }[] = [
    { key: "all", label: text("Tất cả", "All") },
    { key: "shorts", label: "Shorts" },
    ...LIBRARY_CATEGORIES.filter((category) => withVideos.has(category)).map((category) => ({
      key: category,
      label: libraryCategoryName(category, locale),
    })),
  ]
  const heroName = heroId ? faces.get(heroId)?.name : undefined
  const kindLabel = text("Loại video", "Kind of video")
  const kindCount = (key: Show) => {
    const total = key === "shorts" ? overview.data?.shortCount : rows.find((row) => row.category === key)?.total
    if (total === undefined) return undefined
    const figure = total.toLocaleString(locale)
    return text(`${figure} video`, `${figure} ${total === 1 ? "video" : "videos"}`)
  }
  const listTotal = show === "shorts" ? overview.data?.shortCount : rows.find((row) => row.category === show)?.total

  return (
    <div className="wiki-vids">
      <VideosLead channels={overview.data?.channels ?? []} />
      {compact ? (
        <>
          <WikiFilterBar ref={bar} label={text("Lọc video", "Filter videos")}>
            <HeroFilter field faces={faces} chosen={heroId} onChoose={(id) => change("hero", id)} />
            <WikiFilterField
              mark={<WikiIcon name="video" size={16} />}
              name={show === "all" ? kindLabel : (chips.find((chip) => chip.key === show)?.label ?? kindLabel)}
              chosen={show !== "all"}
              aria-label={
                show === "all" ? undefined : `${kindLabel}: ${chips.find((chip) => chip.key === show)?.label}`
              }
              aria-expanded={kinds}
              onClick={() => setKinds(true)}
            />
            {(show !== "all" || heroId) && (
              <WikiFilterClear
                onClick={() =>
                  setParams(
                    (previous) => {
                      const next = new URLSearchParams(previous)
                      next.delete("show")
                      next.delete("hero")
                      return next
                    },
                    { preventScrollReset: true },
                  )
                }
              />
            )}
          </WikiFilterBar>
          <WikiFilterSheet open={kinds} onOpenChange={setKinds} title={kindLabel}>
            <WikiFilterChoices
              label={kindLabel}
              options={chips.map((chip) => ({ value: chip.key, label: chip.label, hint: kindCount(chip.key) }))}
              value={show}
              onChoose={(key) => {
                change("show", key === "all" ? null : key.toLowerCase())
                setKinds(false)
              }}
            />
          </WikiFilterSheet>
        </>
      ) : (
        <div ref={bar} className="wiki-vids-bar" data-under-header>
          <KindChips
            chips={chips}
            chosen={show}
            onChoose={(key) => change("show", key === "all" ? null : key.toLowerCase())}
          />
          <HeroFilter faces={faces} chosen={heroId} onChoose={(id) => change("hero", id)} />
        </div>
      )}

      {show === "all" && (
        <ShortsShelf
          title={heroName ? `Shorts · ${heroName}` : "Shorts"}
          total={heroId ? undefined : overview.data?.shortCount}
          shorts={shelfShorts}
          load={shorts}
          faces={faces}
          outdated={outdated.library}
          onAll={() => change("show", "shorts")}
          onOpen={openShort}
        />
      )}
      {show === "all" &&
        !heroId &&
        (overview.data ? (
          shelves.map((row, index) => (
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
          ))
        ) : (
          <CategoryShelvesWaiting load={overview} />
        ))}
      {show === "all" &&
        !heroId &&
        overview.isSuccess &&
        shorts.isSuccess &&
        !shelves.length &&
        !shelfShorts.length && <p className="wiki-vids-empty">{text("Chưa có video mới.", "No new videos.")}</p>}
      {show !== "all" && (
        <h2 className="wiki-vids-grid-title">
          {show === "shorts" ? "Shorts" : libraryCategoryName(show, locale)}
          {!heroId && listTotal !== undefined && <small>{listTotal}</small>}
        </h2>
      )}
      {show === "shorts" && (
        <VideoGrid
          videos={shortList}
          shape="tall"
          faces={faces}
          query={shorts}
          outdated={outdated.library}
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
            about={about}
            outdated={outdated.library}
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
        about={about}
        outdated={outdated.library}
        onSelect={watch.select}
        onClose={watch.close}
      />
    </div>
  )
}
