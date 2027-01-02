import type { ReactNode } from "react"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { videosByYear, type LibraryVideo } from "@aov/ui/lib/video-library"
import { OfficialShortCard, OfficialVideoCard } from "../../components/official-videos/official-video-card"
import { facesOf, type HeroFace } from "../../components/official-videos/use-hero-faces"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { WikiIcon } from "../../components/wiki-icon"
import { useDragScroll } from "@aov/ui/hooks/use-drag-scroll"
import { shelfState, type FirstLoad } from "./shelf-state"
import { SideSteps } from "./side-steps"
import { useSideScroll, type SideScroll } from "./use-side-scroll"

/** Why a video shows the chosen hero as it no longer is; null for one that still holds. */
type Outdated = (video: LibraryVideo) => string | null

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
  const { locale } = useWikiContext()
  return (
    <header className="wiki-vids-shelf-head">
      <h2>
        {title}
        {total !== undefined && <small>{total.toLocaleString(locale)}</small>}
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

/** A grey card where a video will be: its still and, for a long video, a line of its title, two beside a still in a list. */
function Ghost({ shape, row }: { shape: "tall" | "wide"; row?: boolean }) {
  return (
    <li className="wiki-vids-ghost" data-shape={shape} data-row={row || undefined}>
      <span className="wiki-vids-ghost-still wiki-skeleton" />
      {shape === "wide" && <span className="wiki-vids-ghost-line wiki-skeleton" />}
      {row && <span className="wiki-vids-ghost-line wiki-skeleton" />}
    </li>
  )
}

/**
 * A shelf in the shape of the one on its way, so the page keeps its layout while the first answer comes: the lead
 * shelf's large card and the ones beside it, or a row of cards. A shelf whose name is not known yet has a grey line.
 */
function ShelfPlaceholder({
  kind,
  label,
  title,
  total,
}: {
  kind: "shorts" | "row" | "lead"
  label?: string
  title?: string
  total?: number
}) {
  const wide = usePageLayout() === "wide"
  const shape = kind === "shorts" ? "tall" : "wide"
  return (
    <section className="wiki-vids-shelf" data-kind={kind} aria-busy="true">
      {title ? (
        <ShelfHead title={title} total={total} />
      ) : (
        <header className="wiki-vids-shelf-head" aria-hidden="true">
          <span className="wiki-vids-ghost-title wiki-skeleton" />
        </header>
      )}
      {label && (
        <span role="status" className="sr-only">
          {label}
        </span>
      )}
      {kind === "lead" ? (
        <ul className="wiki-vids-spotlight" aria-hidden="true">
          {Array.from({ length: 5 }, (_, index) => (
            <Ghost key={index} shape="wide" row={!wide && index > 0} />
          ))}
        </ul>
      ) : (
        <ul className="wiki-vids-rail" data-shape={shape} aria-hidden="true">
          {Array.from({ length: shape === "tall" ? 8 : 5 }, (_, index) => (
            <Ghost key={index} shape={shape} />
          ))}
        </ul>
      )}
    </section>
  )
}

/** A list whose first answer failed: a short line and a button that asks again, where its videos would be. */
function ShelfFailed({ message, load }: { message: string; load: FirstLoad }) {
  const text = useWikiText()
  return (
    <div className="wiki-vids-failed" role="status">
      <p>{message}</p>
      <button type="button" onClick={() => void load.refetch()} disabled={load.isFetching}>
        <WikiIcon name="reset" size={16} />
        {text("Thử lại", "Retry")}
      </button>
    </div>
  )
}

/**
 * Shorts side by side in one row that scrolls sideways, as tall cards. Grey cards hold the row while the first answer
 * comes and a failed one offers to ask again; a shelf with no Shorts leaves the page.
 */
export function ShortsShelf({
  title,
  total,
  shorts,
  load,
  faces,
  outdated,
  onAll,
  onOpen,
}: {
  title: string
  total?: number
  shorts: readonly LibraryVideo[]
  load: FirstLoad
  faces: Map<string, HeroFace>
  outdated: Outdated
  onAll?: () => void
  onOpen: (video: LibraryVideo) => void
}) {
  const text = useWikiText()
  const state = shelfState(load, shorts.length)
  if (state === "empty") return null
  if (state === "loading")
    return (
      <ShelfPlaceholder kind="shorts" title={title} total={total} label={text("Đang tải Shorts", "Loading Shorts")} />
    )
  if (state === "failed")
    return (
      <section className="wiki-vids-shelf" data-kind="shorts">
        <ShelfHead title={title} total={total} />
        <ShelfFailed message={text("Không tải được Shorts.", "Shorts did not load.")} load={load} />
      </section>
    )
  return (
    <Rail title={title} total={total} shape="tall" onAll={onAll}>
      {shorts.map((video) => (
        <li key={video.id}>
          <OfficialShortCard
            video={video}
            faces={facesOf(faces, video.heroIds)}
            outdated={!!outdated(video)}
            onOpen={onOpen}
          />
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
          <li key={video.id} className="wiki-ov-cell">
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

/**
 * The category shelves while the overview that holds them is not in: the lead shelf and a row in grey, or a failure
 * with a way to ask again.
 */
export function CategoryShelvesWaiting({ load }: { load: FirstLoad }) {
  const text = useWikiText()
  const state = shelfState(load, 0)
  if (state === "loading")
    return (
      <>
        <ShelfPlaceholder kind="lead" label={text("Đang tải video", "Loading videos")} />
        <ShelfPlaceholder kind="row" />
      </>
    )
  if (state === "failed")
    return (
      <section className="wiki-vids-shelf" data-kind="row">
        <ShelfFailed message={text("Không tải được video.", "Videos did not load.")} load={load} />
      </section>
    )
  return null
}

interface PagedList extends FirstLoad {
  hasNextPage: boolean
  isError: boolean
  fetchNextPage: () => Promise<unknown>
}

/**
 * Every video of a list, newest first, loading more as the reader scrolls: tall cards for Shorts, cards for videos on
 * a wide screen and a list on a phone. Where the year changes a line names it, so an old video reads as old. Grey
 * cards hold the list while the first answer comes; a failed first answer offers to ask again, while a later page that
 * fails keeps the videos already in and offers to load the next part again at the end.
 */
export function VideoGrid({
  videos,
  shape,
  faces,
  query,
  about,
  outdated,
  showCategory,
  empty,
  onOpen,
}: {
  videos: readonly LibraryVideo[]
  shape: "tall" | "wide"
  faces: Map<string, HeroFace>
  query: PagedList
  /** The heroes the list is narrowed to. */
  about?: readonly string[]
  outdated: Outdated
  showCategory?: boolean
  empty: ReactNode
  onOpen: (video: LibraryVideo) => void
}) {
  const text = useWikiText()
  const wide = usePageLayout() === "wide"
  const state = shelfState(query, videos.length)
  const rows = !wide && shape === "wide"
  if (state === "loading")
    return (
      <div aria-busy="true">
        <span role="status" className="sr-only">
          {shape === "tall" ? text("Đang tải Shorts", "Loading Shorts") : text("Đang tải video", "Loading videos")}
        </span>
        <div aria-hidden="true">
          <VideoGridPlaceholder shape={shape} rows={rows} first />
        </div>
      </div>
    )
  if (state === "failed")
    return (
      <ShelfFailed
        message={
          shape === "tall"
            ? text("Không tải được Shorts.", "Shorts did not load.")
            : text("Không tải được video.", "Videos did not load.")
        }
        load={query}
      />
    )
  if (state === "empty") return <p className="wiki-vids-empty">{empty}</p>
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
          <ul className="wiki-vids-grid" data-shape={shape} data-list={rows ? "rows" : undefined}>
            {part.videos.map((video) => (
              <li key={video.id} className={shape === "wide" && wide ? "wiki-ov-cell" : undefined}>
                {shape === "tall" ? (
                  <OfficialShortCard
                    video={video}
                    faces={facesOf(faces, video.heroIds)}
                    outdated={!!outdated(video)}
                    onOpen={onOpen}
                  />
                ) : (
                  <OfficialVideoCard
                    video={video}
                    faces={facesOf(faces, video.heroIds)}
                    about={about}
                    showCategory={showCategory}
                    outdated={!!outdated(video)}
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
        placeholder={<VideoGridPlaceholder shape={shape} rows={rows} />}
      />
    </>
  )
}

/**
 * Cards in the shape of the grid's that hold the place of the videos on their way: a few under the last row, or two
 * rows of them where the list has none yet.
 */
function VideoGridPlaceholder({ shape, rows, first }: { shape: "tall" | "wide"; rows: boolean; first?: boolean }) {
  const count = (shape === "tall" ? 6 : 4) * (first ? 2 : 1)
  return (
    <ul
      className={first ? "wiki-vids-grid" : "wiki-vids-grid wiki-vids-more"}
      data-shape={shape}
      data-list={rows ? "rows" : undefined}
    >
      {Array.from({ length: count }, (_, index) => (
        <Ghost key={index} shape={shape} row={rows} />
      ))}
    </ul>
  )
}
