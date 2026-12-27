import { useEffect, useMemo, useState } from "react"
import { hashKey, useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowDownWideNarrow, ChartColumn, Eye, EyeOff, ThumbsUp } from "lucide-react"
import type { FeedPost } from "@aov/community-contracts"
import type { DeskPost, PostMeasure } from "@aov/community-contracts/post-figures"
import type { PostCounts, PostShelf } from "@aov/community-contracts/post-subjects"
import { Button } from "@aov/ui/components/button"
import { FilterTab, FilterTabs } from "@aov/ui/components/filter-tabs"
import { LocalTime } from "@aov/ui/components/local-time"
import { nextPageOf } from "@aov/ui/lib/page-slice"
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
import { AllFigures } from "../figures/all-figures"
import { OneFigures } from "../figures/one-figures"
import type { FigureChoice } from "../figures/post-figures"
import { postName, suggestedSubjects } from "../model/post-desk-model"
import { MEASURES, measureNames, PERIODS } from "../model/post-figures-model"
import { PostDetail } from "./post-detail"
import { PostPicture } from "./post-picture"
import { postSteps } from "./post-steps"
import "./posts-part.css"

const SHELVES: { shelf: PostShelf; label: string; count: keyof PostCounts; empty: string }[] = [
  { shelf: "UNTAGGED", label: "Chưa gắn", count: "untagged", empty: "Bài nào cũng đã gắn" },
  { shelf: "ALL", label: "Tất cả", count: "all", empty: "Chưa có bài nào" },
  { shelf: "HIDDEN", label: "Đã ẩn", count: "hidden", empty: "Không có bài nào bị ẩn" },
]
const SHORT_DAY: Intl.DateTimeFormatOptions = { day: "numeric", month: "numeric" }
const MEASURE_ICONS = { VIEWS: Eye, LIKES: ThumbsUp }

/** The first line among all posts: the figures of every post together. */
const OVERVIEW = "overview"
type Line = DeskPost | typeof OVERVIEW
const isPost = (line: Line): line is DeskPost => line !== OVERVIEW
const keyOf = (line: Line) => (isPost(line) ? line.post.id : line)
const counted = (done: string, count: number) => (count > 1 ? `${done} ${formatNumber(count)} bài` : `${done} bài`)

/**
 * The posts of Stream (ADR-058). Those about nothing yet come first while there are any: each gets the heroes, teams,
 * players and tournaments it is about, or is said to need none, and leaves the list. Among all posts stand their views
 * and likes (ADR-093): of every post together on the first line, or over the list on a phone, and of the one that is
 * open; the list can be ranked by them.
 */
export function PostsPart({ access: { actorKey, canWrite, canPublish } }: { access: Access }) {
  const client = useQueryClient()
  const view = useDetailOpen()
  const names = usePostNames()
  const [query] = useSearchParam("q")
  const counts = useQuery({ queryKey: postDeskKeys.counts(actorKey, query), queryFn: () => postDeskApi.counts(query) })

  const [askedShelf, setShelf] = useSearchParam("shelf")
  // Settled once, so that the last post to get its subject does not take the reader to another shelf.
  const [landing, setLanding] = useState<PostShelf>()
  if (!landing && (counts.data || counts.isError)) setLanding(counts.data?.untagged ? "UNTAGGED" : "ALL")
  const opened = SHELVES.find((entry) => entry.shelf === (askedShelf || landing))
  const { shelf, empty } = opened ?? SHELVES[0]!
  const tagging = shelf === "UNTAGGED"
  const all = shelf === "ALL"

  const [askedDays, setDays] = useSearchParam("days", String(PERIODS[0]))
  const [askedSort, setSort] = useSearchParam("sort")
  const [measure, setMeasure] = useState<PostMeasure | null>(null)
  const by = all ? MEASURES.find((one) => one.toLowerCase() === askedSort) : undefined
  const days = PERIODS.find((period) => String(period) === askedDays) ?? PERIODS[0]
  const figures: FigureChoice = {
    days,
    onDays: (next) => setDays(String(next)),
    measure: measure ?? by ?? "VIEWS",
    onMeasure: setMeasure,
  }

  const wanted = { shelf, query, by, days: by && days }
  const list = useInfiniteQuery({
    queryKey: postDeskKeys.list(actorKey, wanted),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => postDeskApi.list(wanted, pageParam),
    getNextPageParam: nextPageOf,
    enabled: !!opened,
    // Another period moves the same posts, so they stay until it is read; any other list starts empty.
    placeholderData: (data, before) =>
      by && before && hashKey(before.queryKey.slice(0, -1)) === hashKey(postDeskKeys.ranking(actorKey, wanted))
        ? data
        : undefined,
  })
  const posts = useMemo(() => {
    // A post that moves in the ranking between two pages can be in both.
    const items = list.data?.pages.flatMap((slice) => slice.items) ?? []
    return [...new Map(items.map((item) => [item.post.id, item])).values()]
  }, [list.data])
  const overview = !!opened && all && !query
  const rows = useMemo<Line[]>(
    () => (overview && !view.compact ? [OVERVIEW, ...posts] : posts),
    [overview, view.compact, posts],
  )
  const suggested = useMemo(
    () => new Map(tagging ? posts.map(({ post }) => [post.id, suggestedSubjects(post, names.references).taken]) : []),
    [tagging, posts, names.references],
  )
  const steps = useMemo(() => postSteps(client), [client])
  const queue = useWorkQueue({
    rows,
    keyOf,
    refresh: () => client.invalidateQueries({ queryKey: postDeskKeys.all }),
    listKey: `${shelf} ${query}`,
    errorText: postDeskError,
  })

  const setSubjects = (items: DeskPost[], subjects: (item: FeedPost) => readonly string[], done: string) => {
    if (!tagging) steps.showSubjects(items, subjects)
    queue.run({ items, keep: !tagging, done, write: () => steps.setSubjects(items, subjects) })
  }
  const setHidden = (items: DeskPost[], hidden: boolean) =>
    queue.run({
      items,
      // Among all posts a hidden one keeps its place, marked as hidden.
      keep: all,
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
  const ticked = queue.ticked.filter(isPost)
  const shown = queue.items.filter(isPost)
  const ready = ticked.filter(({ post }) => suggested.get(post.id)?.length)
  const sorts = all && (
    <div className="psp-sorts">
      <ArrowDownWideNarrow aria-hidden className="psp-sorts-mark" />
      <FilterTabs label="Xếp theo" className="cmp-strip">
        {[undefined, ...MEASURES].map((one) => (
          <FilterTab
            key={one ?? "NEW"}
            active={one === by}
            onClick={() => {
              setSort(one?.toLowerCase() ?? null)
              setMeasure(null)
            }}
          >
            {one ? measureNames[one].ranking : "Mới nhất"}
          </FilterTab>
        ))}
      </FilterTabs>
    </div>
  )

  return (
    <QueuePanes
      queue={queue}
      view={view}
      read={list}
      label="Bài viết"
      empty={query ? "Không có bài nào khớp" : empty}
      tickLabel={(line) => (isPost(line) ? `Chọn ${postName(line.post)}` : undefined)}
      lead={
        <>
          <TickedBar
            ticked={ticked.length}
            shown={shown.length}
            onAll={() => queue.tickAll(shown)}
            onNone={queue.untick}
          >
            {ready.length > 0 && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!canWrite}
                onClick={() =>
                  setSubjects(ready, ({ post }) => suggested.get(post.id) ?? [], counted("Đã gắn", ready.length))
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
          {!view.compact && sorts}
          {names.failed && <ErrorState message="Chưa tải được danh sách tên để gắn." onRetry={names.retry} />}
        </>
      }
      front={
        view.compact &&
        all && (
          <div className="psp-front">
            {overview && <AllFigures actorKey={actorKey} choice={figures} />}
            {sorts}
          </div>
        )
      }
      row={(line) => {
        if (!isPost(line))
          return (
            <>
              <ChartColumn aria-hidden className="psp-overview" />
              <span className="type-label">Tổng quan</span>
            </>
          )
        const { post, amount } = line
        const Mark = by && MEASURE_ICONS[by]
        return (
          <>
            <PostPicture post={post} />
            <span className="min-w-0 flex-1">
              <span className="type-body line-clamp-2">{postName(post)}</span>
              <span className="type-meta line-clamp-1">{noteOf(line)}</span>
            </span>
            {Mark && amount !== null ? (
              <span className="psp-amount" title={measureNames[by].name}>
                <Mark aria-hidden /> {formatNumber(amount)}
              </span>
            ) : (
              <span className="type-meta tabular-nums">
                <LocalTime value={post.createdAt} format={SHORT_DAY} />
              </span>
            )}
          </>
        )
      }}
      detail={(line) =>
        isPost(line) ? (
          <PostDetail
            item={line}
            names={names}
            tagging={tagging}
            canWrite={canWrite}
            canPublish={canPublish}
            figures={!tagging && <OneFigures actorKey={actorKey} choice={figures} post={line.post} />}
            onSubjects={(subjects) =>
              setSubjects(
                [line],
                () => subjects,
                !tagging ? "Đã lưu" : subjects.length ? `Đã gắn ${subjects.map(nameOf).join(", ")}` : "Đã bỏ qua bài",
              )
            }
            onHidden={(hidden) => setHidden([line], hidden)}
          />
        ) : (
          <div className="que-detail-body">
            <h2 className="type-page-title">Tổng quan</h2>
            <AllFigures actorKey={actorKey} choice={figures} />
          </div>
        )
      }
      loader={list}
      total={list.data?.pages[0]?.totalElements}
    />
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
