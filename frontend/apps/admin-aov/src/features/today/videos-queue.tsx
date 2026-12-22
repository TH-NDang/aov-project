import { useMemo } from "react"
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query"
import { Button } from "@aov/ui/components/button"
import { nextPageOf } from "@aov/ui/lib/page-slice"
import { videoProviderName, videoThumbnail } from "@aov/ui/lib/video-playback"
import { useSession } from "@/app/auth/auth-gate"
import { NativeSelect } from "@/components/native-select"
import { videoApi, videoKeys, type VideoFilter } from "@/features/videos/video-api"
import { useVideoSubjects } from "@/features/videos/use-video-actions"
import {
  capabilityFor,
  KIND_LABELS,
  subjectLabel,
  type AdminVideo,
  type VideoSubjectKind,
} from "@/features/videos/video-model"
import { useSearchParam } from "@/hooks/use-search-param"
import { formatClock } from "@/lib/clock"
import { formatNumber } from "@/lib/text"
import { QueuePanes } from "./queue-panes"
import { TickedBar } from "./ticked-bar"
import { useDetailOpen } from "@/hooks/use-detail-open"
import { useWorkQueue } from "./use-work-queue"
import { VideoDetail } from "./video-detail"
import { setVideos } from "./video-steps"
import "./videos-queue.css"

const PAGE_SIZE = 30
const keyOf = (video: AdminVideo) => video.id

/** Videos found for the Wiki that nobody has put up or put aside: a wall of pictures, one open to watch beside it. */
export function VideosQueue() {
  const client = useQueryClient()
  const capabilities = useSession().actor?.capabilities ?? []
  const [kind, setKind] = useSearchParam("kind")
  const filter: VideoFilter = {
    status: "DRAFT",
    subjectKind: (kind || undefined) as VideoSubjectKind | undefined,
    size: PAGE_SIZE,
  }
  const list = useInfiniteQuery({
    queryKey: videoKeys.list(filter),
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => videoApi.list({ ...filter, page: pageParam }, signal),
    getNextPageParam: nextPageOf,
  })
  const videos = useMemo(() => list.data?.pages.flatMap((page) => page.items) ?? [], [list.data])
  const subjects = useVideoSubjects().data
  const view = useDetailOpen()
  const queue = useWorkQueue({
    rows: videos,
    keyOf,
    refresh: () => client.invalidateQueries({ queryKey: videoKeys.lists }),
  })
  const can = (video: AdminVideo, action: "write" | "publish") =>
    capabilities.includes(capabilityFor(video.subjectKind, action))
  const ticked = queue.ticked.length
  const hide = (items: AdminVideo[]) => ({
    items,
    done: items.length > 1 ? `Đã bỏ ${formatNumber(items.length)} video` : "Đã bỏ video",
    write: () => setVideos(items, "HIDDEN"),
  })
  const publish = (items: AdminVideo[]) => ({
    items,
    done: items.length > 1 ? `Đã đăng ${formatNumber(items.length)} video` : "Đã đăng video",
    write: () => setVideos(items, "PUBLISHED"),
  })

  return (
    <QueuePanes
      queue={queue}
      view={view}
      read={list}
      look="grid"
      label="Video"
      empty={kind ? "Loại này hết video chờ" : "Hết video chờ"}
      tickLabel={(video) => `Chọn ${video.title}`}
      lead={
        <>
          <TickedBar
            ticked={ticked}
            shown={queue.items.length}
            onAll={() => queue.tickAll(queue.items)}
            onNone={queue.untick}
          >
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!queue.ticked.every((video) => can(video, "publish"))}
              onClick={() => queue.run(publish(queue.ticked))}
            >
              Đăng {formatNumber(ticked)}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={!queue.ticked.every((video) => can(video, "write"))}
              onClick={() => queue.run(hide(queue.ticked))}
            >
              Bỏ {formatNumber(ticked)}
            </Button>
          </TickedBar>
          <NativeSelect
            aria-label="Loại mục"
            className="ml-auto"
            value={kind}
            onChange={(event) => {
              setKind(event.target.value)
              queue.untick()
            }}
          >
            <option value="">Mọi loại</option>
            {Object.entries(KIND_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect>
        </>
      }
      row={(video) => <VideoTile video={video} subject={subjectLabel(subjects, video)} />}
      detail={(video) => (
        <VideoDetail
          video={video}
          canPublish={can(video, "publish")}
          canWrite={can(video, "write")}
          onPublish={() => queue.run(publish([video]))}
          onHide={() => queue.run(hide([video]))}
        />
      )}
      loader={list}
      total={list.data?.pages[0]?.totalElements}
    />
  )
}

function VideoTile({ video, subject }: { video: AdminVideo; subject: string }) {
  const picture = videoThumbnail(video, "mq")
  return (
    <>
      <span className="tdy-tile-picture">
        {picture ? (
          <img src={picture} alt="" loading="lazy" referrerPolicy="no-referrer" />
        ) : (
          <span className="type-meta">{videoProviderName(video) || "Video"}</span>
        )}
        {video.durationSeconds && <span className="tdy-tile-clock">{formatClock(video.durationSeconds)}</span>}
      </span>
      <span className="type-body tdy-tile-title">{video.title}</span>
      <span className="type-meta tdy-tile-subject">{subject}</span>
    </>
  )
}
