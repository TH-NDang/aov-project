import { useMemo } from "react"
import { keepPreviousData, useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query"
import { ChartColumn } from "lucide-react"
import type { FeedPost } from "@aov/community-contracts"
import type { ViewedPost } from "@aov/community-contracts/post-views"
import { Button } from "@aov/ui/components/button"
import { FilterTab, FilterTabs } from "@aov/ui/components/filter-tabs"
import { InfoPip } from "@aov/ui/components/info-pip"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/popover"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { QueuePanes } from "@/components/work-queue/queue-panes"
import { useWorkQueue } from "@/components/work-queue/use-work-queue"
import type { Access } from "@/features/esports/pages/esports-shell"
import { useDetailOpen } from "@/hooks/use-detail-open"
import { useSearchParam } from "@/hooks/use-search-param"
import { formatNumber } from "@/lib/text"
import { postDeskApi, postDeskError, postDeskKeys } from "../api/post-desk-api"
import { usePostNames } from "../components/use-post-names"
import { postName } from "../model/post-desk-model"
import { VIEW_PERIODS } from "../model/post-views-model"
import { PostDetail } from "../posts/post-detail"
import { PostPicture } from "../posts/post-picture"
import { postSteps } from "../posts/post-steps"
import { ViewFigures } from "./view-figures"
import { ViewedWriters } from "./viewed-writers"
import "./views-part.css"

/** A line of the list: a post by its place, or all of them together. */
interface Line {
  key: string
  ranked?: { item: ViewedPost; place: number }
}

const ALL: Line = { key: "all" }
const keyOf = ({ key }: Line) => key

/**
 * How much the posts of Stream are read (ADR-093): the posts by their views within a period beside the one that is open,
 * where it can be hidden or given subjects at once. The first line opens the views of all; on a phone they stand over
 * the list instead.
 */
export function ViewsPart({ access: { actorKey, canWrite, canPublish } }: { access: Access }) {
  const client = useQueryClient()
  const [asked, setAsked] = useSearchParam("days", String(VIEW_PERIODS[0]))
  const days = VIEW_PERIODS.find((period) => String(period) === asked) ?? VIEW_PERIODS[0]
  const names = usePostNames()
  const view = useDetailOpen()
  const list = useInfiniteQuery({
    queryKey: postDeskKeys.viewed(actorKey, days),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => postDeskApi.viewed(days, pageParam),
    getNextPageParam: nextPageOf,
    placeholderData: keepPreviousData,
  })
  const all = useQuery({
    queryKey: postDeskKeys.views(actorKey, days),
    queryFn: () => postDeskApi.views(days),
    placeholderData: keepPreviousData,
  })
  const rows = useMemo(() => {
    // A post read between two pages can be in both.
    const posts = new Map(list.data?.pages.flatMap(({ items }) => items).map((item) => [item.post.id, item]))
    const ranked = [...posts].map(([key, item], index): Line => ({ key, ranked: { item, place: index + 1 } }))
    return view.compact ? ranked : [ALL, ...ranked]
  }, [list.data, view.compact])
  const queue = useWorkQueue({
    rows,
    keyOf,
    refresh: () => client.invalidateQueries({ queryKey: postDeskKeys.all }),
    errorText: postDeskError,
  })

  const steps = useMemo(() => postSteps(client), [client])
  const setSubjects = (line: Line, item: FeedPost, subjects: string[]) => {
    steps.showSubjects([item], () => subjects)
    queue.run({ items: [line], keep: true, done: "Đã lưu", write: () => steps.setSubjects([item], () => subjects) })
  }
  const setHidden = (line: Line, item: FeedPost, hidden: boolean) =>
    queue.run({
      items: [line],
      keep: true,
      done: hidden ? "Đã ẩn bài" : "Đã hiện lại bài",
      write: () => steps.setHidden([item], hidden),
    })
  const overview = (
    <>
      <ViewFigures report={all} aside={<CountingRule />} />
      <Writers actorKey={actorKey} days={days} />
    </>
  )

  return (
    <QueuePanes
      queue={queue}
      view={view}
      read={list}
      label="Lượt xem"
      empty={`Chưa có bài nào được xem trong ${days} ngày`}
      lead={
        <FilterTabs label="Khoảng thời gian" className="cmp-strip">
          {VIEW_PERIODS.map((period) => (
            <FilterTab key={period} active={period === days} onClick={() => setAsked(String(period))}>
              {period} ngày
            </FilterTab>
          ))}
        </FilterTabs>
      }
      front={
        view.compact && (
          <div className="vws-front">
            {overview}
            <h2 className="type-section-title">Bài được xem nhiều</h2>
          </div>
        )
      }
      row={({ ranked }) =>
        ranked ? (
          <>
            <span className="vws-place">{ranked.place}</span>
            <PostPicture post={ranked.item.post} />
            <span className="min-w-0 flex-1">
              <span className="type-body line-clamp-2">{postName(ranked.item.post)}</span>
              <span className="type-meta line-clamp-1">
                {ranked.item.post.status === "HIDDEN" ? "Đã ẩn" : ranked.item.post.authorName}
              </span>
            </span>
            <span className="vws-views">{formatNumber(ranked.item.views)}</span>
          </>
        ) : (
          <>
            <ChartColumn aria-hidden className="vws-all" />
            <span className="type-label flex-1">Tất cả bài</span>
            <span className="vws-views">{all.data && formatNumber(all.data.views)}</span>
          </>
        )
      }
      detail={(line) =>
        line.ranked ? (
          <PostDetail
            item={line.ranked.item}
            names={names}
            tagging={false}
            canWrite={canWrite}
            canPublish={canPublish}
            figures={<PostFigures actorKey={actorKey} days={days} item={line.ranked.item} />}
            onSubjects={(subjects) => setSubjects(line, line.ranked!.item, subjects)}
            onHidden={(hidden) => setHidden(line, line.ranked!.item, hidden)}
          />
        ) : (
          <div className="que-detail-body">
            <h2 className="type-page-title">Tất cả bài</h2>
            {overview}
          </div>
        )
      }
      loader={list}
      total={list.data?.pages[0]?.totalElements}
    />
  )
}

function PostFigures({ actorKey, days, item: { post } }: { actorKey: string; days: number; item: ViewedPost }) {
  const report = useQuery({
    queryKey: postDeskKeys.views(actorKey, days, post.id),
    queryFn: () => postDeskApi.views(days, post.id),
    placeholderData: keepPreviousData,
  })
  return <ViewFigures report={report} total={post.views} />
}

function Writers({ actorKey, days }: { actorKey: string; days: number }) {
  const { data } = useQuery({
    queryKey: postDeskKeys.writers(actorKey, days),
    queryFn: () => postDeskApi.writers(days),
    placeholderData: keepPreviousData,
  })
  if (!data?.length) return null
  return (
    <section className="grid gap-3">
      <h2 className="type-section-title">Người đăng được xem nhiều</h2>
      <ViewedWriters writers={data} />
    </section>
  )
}

/** What makes one view, for whoever asks where a number comes from. */
function CountingRule() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="sm" className="vws-rule">
          <InfoPip size={14} /> Cách tính
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="vws-rules type-body">
        <p>Một lượt: mở bài, hoặc để bài trên màn hình 5 giây.</p>
        <p>Mỗi người một lượt cho mỗi bài trong 24 giờ.</p>
        <p>Người đăng tự xem thì không tính.</p>
      </PopoverContent>
    </Popover>
  )
}
