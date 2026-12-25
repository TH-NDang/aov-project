import { useMemo, type ReactNode } from "react"
import { keepPreviousData, useInfiniteQuery, useQueryClient } from "@tanstack/react-query"
import { Button } from "@aov/ui/components/button"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { videoProviderName, videoThumbnail } from "@aov/ui/lib/video-playback"
import { useSession } from "@/app/auth/auth-gate"
import { confirmAction } from "@/components/confirm-dialog"
import { NativeSelect } from "@/components/native-select"
import { QueuePanes } from "@/components/work-queue/queue-panes"
import { TickedBar } from "@/components/work-queue/ticked-bar"
import { useWorkQueue } from "@/components/work-queue/use-work-queue"
import { useDetailOpen } from "@/hooks/use-detail-open"
import { useSearchParam } from "@/hooks/use-search-param"
import { formatNumber } from "@/lib/text"
import { useVideoSubjects } from "./use-video-actions"
import { videoApi, videoKeys, type VideoFilter } from "./video-api"
import { VideoDetail } from "./video-detail"
import {
  capabilityFor,
  KIND_LABELS,
  PURPOSE_LABELS,
  purposesFor,
  subjectLabel,
  type AdminVideo,
  type VideoPurpose,
  type VideoStatus,
  type VideoSubjectKind,
} from "./video-model"
import { videoSteps } from "./video-steps"
import { VideoTile } from "./video-tile"
import { WikiVideoFilters } from "./wiki-video-filters"

const PAGE_SIZE = 30
const keyOf = (video: AdminVideo) => video.id

interface StatusStep {
  to: VideoStatus
  label: string
  done: string
}

/** Where a video can go from each status: `main` is Enter, `skip` is X. */
const STEPS: Record<VideoStatus, { main?: StatusStep; skip?: StatusStep }> = {
  DRAFT: {
    main: { to: "PUBLISHED", label: "Đăng", done: "Đã đăng" },
    skip: { to: "HIDDEN", label: "Bỏ", done: "Đã bỏ" },
  },
  PUBLISHED: { skip: { to: "HIDDEN", label: "Ẩn", done: "Đã ẩn" } },
  HIDDEN: { main: { to: "PUBLISHED", label: "Hiện lại", done: "Đã hiện lại" } },
}

const counted = (done: string, count: number) => (count > 1 ? `${done} ${formatNumber(count)} video` : `${done} video`)

/**
 * The Wiki's own videos: a wall of pictures with one open to watch beside it. The ones `waiting` go up or aside; the
 * others are what readers see, or what was put aside, narrowed by the filters in the address.
 */
export function WikiVideos({ waiting = false, sources }: { waiting?: boolean; sources?: ReactNode }) {
  const client = useQueryClient()
  const capabilities = useSession().actor?.capabilities ?? []
  const [kind, setKind] = useSearchParam("kind")
  const [purpose] = useSearchParam("purpose")
  const [status] = useSearchParam("status")
  const [query] = useSearchParam("q")
  const filter: VideoFilter = {
    status: waiting ? "DRAFT" : status === "HIDDEN" ? "HIDDEN" : "PUBLISHED",
    subjectKind: (kind || undefined) as VideoSubjectKind | undefined,
    purpose: (purpose || undefined) as VideoPurpose | undefined,
    q: query || undefined,
    size: PAGE_SIZE,
  }
  const list = useInfiniteQuery({
    queryKey: videoKeys.list(filter),
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => videoApi.list({ ...filter, page: pageParam }, signal),
    getNextPageParam: nextPageOf,
    placeholderData: keepPreviousData,
  })
  const videos = useMemo(() => list.data?.pages.flatMap((page) => page.items) ?? [], [list.data])
  const subjects = useVideoSubjects().data
  const view = useDetailOpen()
  const steps = useMemo(() => videoSteps(client), [client])
  const queue = useWorkQueue({
    rows: videos,
    keyOf,
    refresh: () => client.invalidateQueries({ queryKey: videoKeys.lists }),
    listKey: JSON.stringify(filter),
  })
  const can = (video: AdminVideo, action: "write" | "publish") =>
    capabilities.includes(capabilityFor(video.subjectKind, action))
  // Taking a video off the Wiki is a publishing decision too, so it needs the same capability.
  const canChange = (video: AdminVideo) =>
    can(video, "write") && (video.status !== "PUBLISHED" || can(video, "publish"))
  const canMove = (video: AdminVideo, { to }: StatusStep) =>
    to === "PUBLISHED" ? can(video, "publish") : canChange(video)

  const move = (items: AdminVideo[], { to, done }: StatusStep) =>
    queue.run({ items, done: counted(done, items.length), write: () => steps.setStatus(items, to) })
  const setPurpose = (items: AdminVideo[], next: VideoPurpose) => {
    steps.showPurpose(items, next)
    queue.run({
      items,
      keep: true,
      done: counted("Đã đổi loại", items.length),
      write: () => steps.setPurpose(items, next),
    })
  }
  const remove = async (video: AdminVideo) => {
    const accepted = await confirmAction({
      title: "Xóa video này?",
      description:
        video.origin === "IMPORT"
          ? "Video từ dữ liệu thu thập sẽ quay lại ở lần nhập sau. Không muốn dùng nữa thì hãy ẩn."
          : "Video sẽ biến mất khỏi Wiki và không khôi phục được.",
      confirmLabel: "Xóa",
      cancelLabel: "Giữ lại",
    })
    if (accepted) queue.run({ items: [video], done: "Đã xóa video", write: () => steps.remove(video) })
  }

  const step = (video: AdminVideo, by: "main" | "skip") => {
    const next = STEPS[video.status][by]
    return next && { label: next.label, disabled: !canMove(video, next), onClick: () => move([video], next) }
  }
  const { ticked } = queue
  const bulk = STEPS[filter.status!]
  const purposes = ticked.length ? sharedPurposes(ticked) : []

  return (
    <QueuePanes
      queue={queue}
      view={view}
      read={list}
      look="grid"
      label="Video"
      empty={
        query || kind || purpose
          ? "Không có video khớp bộ lọc"
          : waiting
            ? "Hết video chờ"
            : filter.status === "HIDDEN"
              ? "Chưa ẩn video nào"
              : "Chưa có video nào"
      }
      tickLabel={(video) => `Chọn ${video.title}`}
      lead={
        <>
          <TickedBar
            ticked={ticked.length}
            shown={queue.items.length}
            onAll={() => queue.tickAll(queue.items)}
            onNone={queue.untick}
          >
            {[bulk.main, bulk.skip].map(
              (next) =>
                next && (
                  <Button
                    key={next.to}
                    type="button"
                    size="sm"
                    variant={next === bulk.main || !bulk.main ? "outline" : "ghost"}
                    disabled={!ticked.every((video) => canMove(video, next))}
                    onClick={() => move(ticked, next)}
                  >
                    {next.label} {formatNumber(ticked.length)}
                  </Button>
                ),
            )}
            {purposes.length > 1 && (
              <NativeSelect
                aria-label="Đổi loại các video đã chọn"
                className="h-8"
                value=""
                disabled={!ticked.every(canChange)}
                onChange={(event) => setPurpose(ticked, event.target.value as VideoPurpose)}
              >
                <option value="" disabled>
                  Đổi loại…
                </option>
                {purposes.map((option) => (
                  <option key={option} value={option}>
                    {PURPOSE_LABELS[option]}
                  </option>
                ))}
              </NativeSelect>
            )}
          </TickedBar>
          {!ticked.length && sources}
          {waiting ? (
            <NativeSelect
              aria-label="Loại mục"
              className="ml-auto"
              value={kind}
              onChange={(event) => setKind(event.target.value)}
            >
              <option value="">Mọi loại</option>
              {Object.entries(KIND_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </NativeSelect>
          ) : (
            <WikiVideoFilters />
          )}
        </>
      }
      row={(video) => (
        <VideoTile
          picture={videoThumbnail(video, "mq")}
          provider={videoProviderName(video)}
          seconds={video.durationSeconds}
          title={video.title}
          faded={video.status === "HIDDEN"}
        >
          {subjectLabel(subjects, video)}
        </VideoTile>
      )}
      detail={(video) => (
        <VideoDetail
          video={video}
          canChange={canChange(video)}
          main={step(video, "main")}
          skip={step(video, "skip")}
          onPurpose={(next) => setPurpose([video], next)}
          onRemove={() => void remove(video)}
        />
      )}
      loader={list}
      total={list.data?.pages[0]?.totalElements}
    />
  )
}

/** The purposes every one of these videos may take, for changing them together. */
function sharedPurposes(videos: readonly AdminVideo[]) {
  const [first, ...others] = [...new Set(videos.map((video) => video.subjectKind))]
  return purposesFor(first!).filter((purpose) => others.every((kind) => purposesFor(kind).includes(purpose)))
}
