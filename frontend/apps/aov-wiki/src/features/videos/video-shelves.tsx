import type { ReactNode } from "react"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import type { LibraryVideo } from "@aov/ui/lib/video-library"
import { OfficialShortCard, OfficialVideoCard } from "../../components/official-videos/official-video-card"
import { facesOf, type HeroFace } from "../../components/official-videos/use-hero-faces"
import { useWikiText } from "../../context/wiki-context"
import { WikiIcon } from "../../components/wiki-icon"

/** A shelf's heading: its name, how many it holds, and the way to all of them. */
function ShelfHead({ title, total, onAll }: { title: string; total?: number; onAll?: () => void }) {
  const text = useWikiText()
  return (
    <header className="wiki-vids-shelf-head">
      <h2>
        {title}
        {total !== undefined && <small>{total}</small>}
      </h2>
      {onAll && (
        <button type="button" onClick={onAll}>
          {text("Xem tất cả", "See all")}
          <WikiIcon name="chevronRight" size={14} />
        </button>
      )}
    </header>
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
    <section className="wiki-vids-shelf" data-kind="shorts">
      <ShelfHead title={title} total={total} onAll={onAll} />
      <ul className="wiki-vids-rail" data-shape="tall">
        {shorts.map((video) => (
          <li key={video.id}>
            <OfficialShortCard video={video} faces={facesOf(faces, video.heroIds)} onOpen={onOpen} />
          </li>
        ))}
      </ul>
    </section>
  )
}

/**
 * The newest long videos of one category. The first shelf of the page leads with one large card beside a column of
 * the next ones; the others are a row that scrolls sideways on a phone and a row of cards on a wide screen.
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
  if (!videos.length) return null
  const shown = lead ? videos.slice(0, 5) : videos
  return (
    <section className="wiki-vids-shelf" data-kind={lead ? "lead" : "row"}>
      <ShelfHead title={title} total={total} onAll={onAll} />
      <ul className={lead ? "wiki-vids-spotlight" : "wiki-vids-rail"} data-shape="wide">
        {shown.map((video, index) => (
          <li key={video.id}>
            <OfficialVideoCard
              video={video}
              faces={facesOf(faces, video.heroIds)}
              large={lead && index === 0}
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

/** Every video of a list as a grid that loads more as the reader scrolls; tall cards for Shorts. */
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
  if (!videos.length && !query.isFetching) return <p className="wiki-vids-empty">{empty}</p>
  return (
    <>
      <ul className="wiki-vids-grid" data-shape={shape}>
        {videos.map((video) => (
          <li key={video.id}>
            {shape === "tall" ? (
              <OfficialShortCard video={video} faces={facesOf(faces, video.heroIds)} onOpen={onOpen} />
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
      </ul>
      <InfiniteScroll
        query={query}
        label={text("Đang tải thêm video", "Loading more videos")}
        placeholder={<VideoGridPlaceholder shape={shape} />}
      />
    </>
  )
}

/** Cards in the shape of the grid's that hold the place of the videos on their way. */
function VideoGridPlaceholder({ shape }: { shape: "tall" | "wide" }) {
  return (
    <ul className="wiki-vids-grid wiki-vids-more" data-shape={shape}>
      {Array.from({ length: shape === "tall" ? 6 : 4 }, (_, index) => (
        <li key={index} className="wiki-vids-ghost">
          <span className="wiki-vids-ghost-still wiki-skeleton" />
          {shape === "wide" && <span className="wiki-vids-ghost-line wiki-skeleton" />}
        </li>
      ))}
    </ul>
  )
}
