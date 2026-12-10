import type { ReactNode } from "react"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { videosByYear, type LibraryVideo } from "@aov/ui/lib/video-library"
import { OfficialShortCard, OfficialVideoCard } from "../../components/official-videos/official-video-card"
import { facesOf, type HeroFace } from "../../components/official-videos/use-hero-faces"
import { useWikiText } from "../../context/wiki-context"
import { WikiIcon } from "../../components/wiki-icon"
import { useDragScroll } from "../../lib/use-drag-scroll"
import { SideSteps } from "./side-steps"
import { useSideScroll, type SideScroll } from "./use-side-scroll"

/** A shelf's heading: its name, how many it holds, the buttons of its row and the way to all of them. */
function ShelfHead({
  title,
  total,
  scroll,
  onAll,
}: {
  title: string
  total?: number
  scroll?: SideScroll
  onAll?: () => void
}) {
  const text = useWikiText()
  return (
    <header className="wiki-vids-shelf-head">
      <h2>
        {title}
        {total !== undefined && <small>{total}</small>}
      </h2>
      <span className="wiki-vids-shelf-actions">
        {onAll && (
          <button type="button" className="wiki-vids-shelf-all" onClick={onAll}>
            {text("Xem tất cả", "See all")}
            <WikiIcon name="chevronRight" size={14} />
          </button>
        )}
        {scroll && <SideSteps scroll={scroll} className="wiki-vids-steps" />}
      </span>
    </header>
  )
}

/** A row of cards that scrolls sideways: swiped on a phone, dragged or stepped with its buttons on a wide screen. */
function Rail({
  title,
  total,
  shape,
  onAll,
  children,
}: {
  title: string
  total?: number
  shape: "tall" | "wide"
  onAll?: () => void
  children: ReactNode
}) {
  const wide = usePageLayout() === "wide"
  const drag = useDragScroll<HTMLUListElement>("horizontal")
  const scroll = useSideScroll(drag.ref)
  return (
    <section className="wiki-vids-shelf" data-kind={shape === "tall" ? "shorts" : "row"}>
      <ShelfHead title={title} total={total} scroll={wide ? scroll : undefined} onAll={onAll} />
      <ul ref={drag.ref} className="wiki-vids-rail" data-shape={shape} {...drag.handlers}>
        {children}
      </ul>
    </section>
  )
}

/** Shorts side by side in one row that scrolls sideways, as tall cards. */
export function ShortsShelf({
  title,
  total,
  shorts,
  faces,
  onAll,
  onOpen,
}: {
  title: string
  total?: number
  shorts: readonly LibraryVideo[]
  faces: Map<string, HeroFace>
  onAll?: () => void
  onOpen: (video: LibraryVideo) => void
}) {
  if (!shorts.length) return null
  return (
    <Rail title={title} total={total} shape="tall" onAll={onAll}>
      {shorts.map((video) => (
        <li key={video.id}>
          <OfficialShortCard video={video} faces={facesOf(faces, video.heroIds)} onOpen={onOpen} />
        </li>
      ))}
    </Rail>
  )
}

/**
 * The newest long videos of one category. The first shelf of the page leads with one large card beside the next ones,
 * over them as a list on a phone; the others are a row that scrolls sideways.
 */
export function VideoShelf({
  title,
  total,
  videos,
  faces,
  lead,
  onAll,
  onOpen,
}: {
  title: string
  total?: number
  videos: readonly LibraryVideo[]
  faces: Map<string, HeroFace>
  lead?: boolean
  onAll?: () => void
  onOpen: (video: LibraryVideo) => void
}) {
  const wide = usePageLayout() === "wide"
  if (!videos.length) return null
  if (!lead)
    return (
      <Rail title={title} total={total} shape="wide" onAll={onAll}>
        {videos.map((video) => (
          <li key={video.id}>
            <OfficialVideoCard video={video} faces={facesOf(faces, video.heroIds)} onOpen={onOpen} />
          </li>
        ))}
      </Rail>
    )
  return (
    <section className="wiki-vids-shelf" data-kind="lead">
      <ShelfHead title={title} total={total} onAll={onAll} />
      <ul className="wiki-vids-spotlight" data-count={Math.min(videos.length, 5)}>
        {videos.slice(0, 5).map((video, index) => (
          <li key={video.id}>
            <OfficialVideoCard
              video={video}
              faces={facesOf(faces, video.heroIds)}
              large={index === 0}
              layout={!wide && index > 0 ? "row" : "card"}
              onOpen={onOpen}
            />
          </li>
        ))}
      </ul>
    </section>
  )
}

interface PagedList {
  hasNextPage: boolean
  isFetching: boolean
  isError: boolean
  fetchNextPage: () => Promise<unknown>
}

/**
 * Every video of a list, newest first, loading more as the reader scrolls: tall cards for Shorts, cards for videos on
 * a wide screen and a list on a phone. Where the year changes a line names it, so an old video reads as old.
 */
export function VideoGrid({
  videos,
  shape,
  faces,
  query,
  showCategory,
  empty,
  onOpen,
}: {
  videos: readonly LibraryVideo[]
  shape: "tall" | "wide"
  faces: Map<string, HeroFace>
  query: PagedList
  showCategory?: boolean
  empty: ReactNode
  onOpen: (video: LibraryVideo) => void
}) {
  const text = useWikiText()
  const wide = usePageLayout() === "wide"
  if (!videos.length && !query.isFetching) return <p className="wiki-vids-empty">{empty}</p>
  const thisYear = new Date().getFullYear()
  return (
    <>
      {videosByYear(videos).map((part, index) => (
        <div key={`${part.year}-${index}`} className="wiki-vids-year">
          {(index > 0 || part.year !== thisYear) && (
            <h3 className="wiki-vids-year-mark">
              <span>{part.year}</span>
            </h3>
          )}
          <ul className="wiki-vids-grid" data-shape={shape} data-list={!wide && shape === "wide" ? "rows" : undefined}>
            {part.videos.map((video) => (
              <li key={video.id}>
                {shape === "tall" ? (
                  <OfficialShortCard video={video} faces={facesOf(faces, video.heroIds)} onOpen={onOpen} />
                ) : (
                  <OfficialVideoCard
                    video={video}
                    faces={facesOf(faces, video.heroIds)}
                    showCategory={showCategory}
                    layout={wide ? "card" : "row"}
                    onOpen={onOpen}
                  />
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
      <InfiniteScroll
        query={query}
        label={text("Đang tải thêm video", "Loading more videos")}
        placeholder={<VideoGridPlaceholder shape={shape} rows={!wide && shape === "wide"} />}
      />
    </>
  )
}

/** Cards in the shape of the grid's that hold the place of the videos on their way. */
function VideoGridPlaceholder({ shape, rows }: { shape: "tall" | "wide"; rows: boolean }) {
  return (
    <ul className="wiki-vids-grid wiki-vids-more" data-shape={shape} data-list={rows ? "rows" : undefined}>
      {Array.from({ length: shape === "tall" ? 6 : 4 }, (_, index) => (
        <li key={index} className="wiki-vids-ghost">
          <span className="wiki-vids-ghost-still wiki-skeleton" />
          {shape === "wide" && <span className="wiki-vids-ghost-line wiki-skeleton" />}
          {rows && <span className="wiki-vids-ghost-line wiki-skeleton" />}
        </li>
      ))}
    </ul>
  )
}
