import { useEffect, useMemo, useState } from "react"
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query"
import { Eye, EyeOff, FileText, Newspaper, Video } from "lucide-react"
import type { FeedPost } from "@aov/community-contracts"
import type { PostCounts, PostShelf } from "@aov/community-contracts/post-subjects"
import { Button } from "@aov/ui/components/button"
import { FilterTab, FilterTabs } from "@aov/ui/components/filter-tabs"
import { LocalTime } from "@aov/ui/components/local-time"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { readVideoLink, videoThumbnail } from "@aov/ui/lib/video-playback"
import { ErrorState } from "@/components/query-state"
import { SearchField } from "@/components/search-field"
import { QueuePanes } from "@/components/work-queue/queue-panes"
import { TickedBar } from "@/components/work-queue/ticked-bar"
import { useWorkQueue } from "@/components/work-queue/use-work-queue"
import type { Access } from "@/features/esports/pages/esports-shell"
import { useDetailOpen } from "@/hooks/use-detail-open"
import { useSearchParam } from "@/hooks/use-search-param"
import { formatNumber } from "@/lib/text"
import { postDeskApi, postDeskError, postDeskKeys } from "../api/post-desk-api"
import { subjectName, usePostNames } from "../components/use-post-names"
import { postName, suggestedSubjects } from "../model/post-desk-model"
import { PostDetail } from "./post-detail"
import { postSteps } from "./post-steps"
import "./posts-part.css"

const SHELVES: { shelf: PostShelf; label: string; count: keyof PostCounts; empty: string }[] = [
  { shelf: "UNTAGGED", label: "Chưa gắn", count: "untagged", empty: "Bài nào cũng đã gắn" },
  { shelf: "ALL", label: "Tất cả", count: "all", empty: "Chưa có bài nào" },
  { shelf: "HIDDEN", label: "Đã ẩn", count: "hidden", empty: "Không có bài nào bị ẩn" },
]
const KIND_ICONS = { TEXT: FileText, NEWS: Newspaper, VIDEO: Video }
const SHORT_DAY: Intl.DateTimeFormatOptions = { day: "numeric", month: "numeric" }
const keyOf = (item: FeedPost) => item.post.id
const counted = (done: string, count: number) => (count > 1 ? `${done} ${formatNumber(count)} bài` : `${done} bài`)

/**
 * The posts of Stream (ADR-058). The list starts with those about nothing yet: each gets the heroes, teams, players and
 * tournaments it is about, or is said to need none, and leaves the list.
 */
export function PostsPart({ access: { actorKey, canWrite, canPublish } }: { access: Access }) {
  const client = useQueryClient()
  const [shelfParam, setShelf] = useSearchParam("shelf", "UNTAGGED")
  const { shelf, empty } = SHELVES.find((entry) => entry.shelf === shelfParam) ?? SHELVES[0]!
  const [query] = useSearchParam("q")
  const tagging = shelf === "UNTAGGED"
  const names = usePostNames()
  const counts = useQuery({ queryKey: postDeskKeys.counts(actorKey, query), queryFn: () => postDeskApi.counts(query) })
  const list = useInfiniteQuery({
    queryKey: postDeskKeys.list(actorKey, shelf, query),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => postDeskApi.list(shelf, query, pageParam),
    getNextPageParam: nextPageOf,
  })
  const rows = useMemo(() => list.data?.pages.flatMap((slice) => slice.items) ?? [], [list.data])
  const suggested = useMemo(
    () =>
      new Map(tagging ? rows.map((item) => [keyOf(item), suggestedSubjects(item.post, names.references).taken]) : []),
    [tagging, rows, names.references],
  )
  const view = useDetailOpen()
  const steps = useMemo(() => postSteps(client), [client])
  const queue = useWorkQueue({
    rows,
    keyOf,
    refresh: () => client.invalidateQueries({ queryKey: postDeskKeys.all }),
    listKey: `${shelf} ${query}`,
    errorText: postDeskError,
  })

  const setSubjects = (items: FeedPost[], subjects: (item: FeedPost) => readonly string[], done: string) => {
    if (!tagging) steps.showSubjects(items, subjects)
    queue.run({ items, keep: !tagging, done, write: () => steps.setSubjects(items, subjects) })
  }
  const setHidden = (items: FeedPost[], hidden: boolean) =>
    queue.run({
      items,
      // Among all posts a hidden one keeps its place, marked as hidden.
      keep: shelf === "ALL",
      done: counted(hidden ? "Đã ẩn" : "Đã hiện lại", items.length),
      write: () => steps.setHidden(items, hidden),
    })
  const nameOf = (key: string) => {
    const entity = names.of(key)
    return entity ? subjectName(entity) : "…"
  }
  /** What a post is about, or seems to be about while it still needs a subject. */
  const noteOf = ({ post }: FeedPost) => {
    const taken = suggested.get(post.id)
    if (taken) return taken.length ? `Gợi ý: ${taken.map(nameOf).join(", ")}` : post.authorName
    if (post.status === "HIDDEN") return "Đã ẩn"
    return post.subjects?.length ? post.subjects.map(nameOf).join(", ") : "Chưa gắn"
  }
  const { ticked } = queue
  const ready = ticked.filter((item) => suggested.get(keyOf(item))?.length)

  return (
    <QueuePanes
      queue={queue}
      view={view}
      read={list}
      label="Bài viết"
      empty={query ? "Không có bài nào khớp" : empty}
      tickLabel={(item) => `Chọn ${postName(item.post)}`}
      lead={
        <>
          <TickedBar
            ticked={ticked.length}
            shown={queue.items.length}
            onAll={() => queue.tickAll(queue.items)}
            onNone={queue.untick}
          >
            {ready.length > 0 && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!canWrite}
                onClick={() =>
                  setSubjects(ready, (item) => suggested.get(keyOf(item)) ?? [], counted("Đã gắn", ready.length))
                }
              >
                Gắn theo gợi ý {formatNumber(ready.length)}
              </Button>
            )}
            {tagging && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={!canWrite}
                onClick={() => setSubjects(ticked, () => [], counted("Đã bỏ qua", ticked.length))}
              >
                Không gắn
              </Button>
            )}
            {shelf === "HIDDEN" ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!canPublish}
                onClick={() => setHidden(ticked, false)}
              >
                <Eye aria-hidden /> Hiện lại
              </Button>
            ) : (
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label="Ẩn các bài đã chọn"
                title="Ẩn các bài đã chọn"
                disabled={!canPublish}
                onClick={() => setHidden(ticked, true)}
              >
                <EyeOff aria-hidden />
              </Button>
            )}
          </TickedBar>
          {!ticked.length && (
            <FilterTabs label="Lọc bài" className="cmp-strip">
              {SHELVES.map((entry) => (
                <FilterTab
                  key={entry.shelf}
                  active={entry.shelf === shelf}
                  count={counts.data?.[entry.count]}
                  onClick={() => setShelf(entry.shelf)}
                >
                  {entry.label}
                </FilterTab>
              ))}
            </FilterTabs>
          )}
          {names.failed && <ErrorState message="Chưa tải được danh sách tên để gắn." onRetry={names.retry} />}
        </>
      }
      row={(item) => {
        const { post } = item
        return (
          <>
            <PostPicture post={post} />
            <span className="min-w-0 flex-1">
              <span className="type-body line-clamp-2">{postName(post)}</span>
              <span className="type-meta line-clamp-1">{noteOf(item)}</span>
            </span>
            <span className="type-meta tabular-nums">
              <LocalTime value={post.createdAt} format={SHORT_DAY} />
            </span>
          </>
        )
      }}
      detail={(item) => (
        <PostDetail
          item={item}
          names={names}
          tagging={tagging}
          canWrite={canWrite}
          canPublish={canPublish}
          onSubjects={(subjects) =>
            setSubjects(
              [item],
              () => subjects,
              !tagging ? "Đã lưu" : subjects.length ? `Đã gắn ${subjects.map(nameOf).join(", ")}` : "Đã bỏ qua bài",
            )
          }
          onHidden={(hidden) => setHidden([item], hidden)}
        />
      )}
      loader={list}
      total={list.data?.pages[0]?.totalElements}
    />
  )
}

/** The picture a post leads with: its first image, the still of its video, or the mark of its kind. */
function PostPicture({ post }: { post: FeedPost["post"] }) {
  const video = post.videoUrl ? readVideoLink(post.videoUrl) : null
  const src = post.imageUrls?.[0] ?? (video && videoThumbnail(video, "mq"))
  const Mark = KIND_ICONS[post.kind ?? "TEXT"]
  return (
    <span className="pst-picture" data-faded={post.status === "HIDDEN" || undefined}>
      {src ? <img src={src} alt="" loading="lazy" /> : <Mark aria-hidden className="size-5" />}
    </span>
  )
}

/** Looks for a post by its words or its writer; the address follows once the typing pauses. */
export function PostSearch() {
  const [query, setQuery] = useSearchParam("q")
  const [text, setText] = useState(query)
  useEffect(() => {
    if (text.trim() === query) return
    const timer = setTimeout(() => setQuery(text.trim()), 250)
    return () => clearTimeout(timer)
  }, [text, query, setQuery])
  return (
    <SearchField
      shortcut
      className="cmp-search"
      label="Tìm bài"
      placeholder="Tìm bài, người đăng…"
      value={text}
      onChange={setText}
    />
  )
}
