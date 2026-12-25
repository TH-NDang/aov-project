import { useMemo, type ReactNode } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { Eye, EyeOff, UserRound } from "lucide-react"
import { useSearchParams } from "react-router"
import { Button } from "@aov/ui/components/button"
import {
  isLibraryCategory,
  LIBRARY_CATEGORIES,
  libraryCategoryName,
  libraryThumbnail,
  type LibraryCategory,
  type LibraryStatus,
} from "@aov/ui/lib/video-library"
import { NativeSelect } from "@/components/native-select"
import { QueuePanes } from "@/components/work-queue/queue-panes"
import { TickedBar } from "@/components/work-queue/ticked-bar"
import { useWorkQueue } from "@/components/work-queue/use-work-queue"
import { VideoTile } from "@/features/videos/video-tile"
import { useDetailOpen } from "@/hooks/use-detail-open"
import { formatNumber } from "@/lib/text"
import { ChannelVideoDetail } from "./channel-video-detail"
import { ChannelVideoFilters, readChannelVideoFilter } from "./channel-video-filters"
import { channelVideoSteps, type TagEach } from "./channel-video-steps"
import { channelVideoKeys, type ChannelVideo } from "./channel-videos-api"
import { HeroPicker } from "./hero-picker"
import { MAX_HEROES } from "./skin-heroes"
import { useChannelVideoAccess, useChannelVideos } from "./use-channel-videos"
import { useLibraryHeroes } from "./use-library-heroes"

const keyOf = (video: ChannelVideo) => video.id
/** Adds a hero to those a video has; it keeps the first ones when it is full. */
const withHero = (heroIds: readonly string[], id: string) => [...new Set([...heroIds, id])].slice(0, MAX_HEROES)
const counted = (done: string, count: number) => (count > 1 ? `${done} ${formatNumber(count)} video` : `${done} video`)
const tagged = (count: number, none = false) =>
  `${none ? "Đã đánh dấu không có tướng" : "Đã gắn tướng"}${count > 1 ? ` cho ${formatNumber(count)} video` : ""}`

/**
 * The videos the official channels bring to the Wiki by themselves (ADR-047): an editor fixes what their titles were
 * read as and hides what does not belong. With `untagged` in the address the list holds those that still need a hero,
 * and each leaves it once it has one or is said to have none.
 */
export function ChannelVideos({ sources }: { sources: ReactNode }) {
  const client = useQueryClient()
  const [params] = useSearchParams()
  const filter = readChannelVideoFilter(params)
  const tagging = !!filter.untagged
  const { canEdit, canPublish } = useChannelVideoAccess()
  const list = useChannelVideos(filter)
  const videos = useMemo(() => list.data?.pages.flatMap((page) => page.items) ?? [], [list.data])
  const heroes = useLibraryHeroes()
  const view = useDetailOpen()
  const steps = useMemo(() => channelVideoSteps(client), [client])
  const queue = useWorkQueue({
    rows: videos,
    keyOf,
    refresh: () => client.invalidateQueries({ queryKey: channelVideoKeys.all }),
    listKey: JSON.stringify(filter),
  })

  const setStatus = (items: ChannelVideo[], status: LibraryStatus) =>
    queue.run({
      items,
      done: counted(status === "PUBLISHED" ? "Đã hiện" : "Đã ẩn", items.length),
      write: () => steps.setStatus(items, status),
    })
  const setTags = (items: ChannelVideo[], tags: TagEach, done: string) => {
    steps.showTags(items, tags)
    queue.run({ items, keep: true, done, write: () => steps.setTags(items, tags) })
  }
  /** Gives videos off this list their heroes, so they leave it. */
  const tag = (items: ChannelVideo[], heroIds: (video: ChannelVideo) => string[], none = false) =>
    queue.run({
      items,
      done: tagged(items.length, none),
      write: () => steps.setTags(items, (video) => ({ heroIds: heroIds(video) })),
    })
  const names = (ids: readonly string[]) => ids.map((id) => heroes.byId.get(id)?.name ?? "…").join(", ")
  const { ticked } = queue
  const suggested = tagging ? ticked.filter((video) => heroes.suggest(video.title).length) : []

  return (
    <QueuePanes
      queue={queue}
      view={view}
      read={list}
      look="grid"
      label="Video"
      empty={tagging ? "Mọi video ở đây đã gắn tướng" : "Không có video khớp bộ lọc"}
      tickLabel={(video) => `Chọn ${video.title}`}
      lead={
        <>
          <TickedBar
            ticked={ticked.length}
            shown={queue.items.length}
            onAll={() => queue.tickAll(queue.items)}
            onNone={queue.untick}
          >
            {suggested.length > 0 && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!canEdit}
                onClick={() => tag(suggested, (video) => heroes.suggest(video.title))}
              >
                Gắn theo gợi ý {formatNumber(suggested.length)}
              </Button>
            )}
            <HeroPicker
              heroes={heroes.pickable}
              selected={[]}
              single
              disabled={!canEdit}
              onToggle={({ id }) =>
                tagging
                  ? tag(ticked, () => [id])
                  : setTags(ticked, ({ heroIds }) => ({ heroIds: withHero(heroIds, id) }), tagged(ticked.length))
              }
            >
              <Button type="button" size="sm" variant="outline">
                <UserRound aria-hidden /> Gắn tướng
              </Button>
            </HeroPicker>
            {tagging ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={!canEdit}
                onClick={() => tag(ticked, () => [], true)}
              >
                Không có tướng
              </Button>
            ) : (
              <NativeSelect
                aria-label="Đổi loại các video đã chọn"
                className="h-8"
                value=""
                disabled={!canEdit}
                onChange={({ target }) =>
                  isLibraryCategory(target.value) &&
                  setTags(
                    ticked,
                    () => ({ category: target.value as LibraryCategory }),
                    counted("Đã đổi loại", ticked.length),
                  )
                }
              >
                <option value="" disabled>
                  Đổi loại…
                </option>
                {LIBRARY_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {libraryCategoryName(category, "vi-VN")}
                  </option>
                ))}
              </NativeSelect>
            )}
            {!tagging && filter.status !== "PUBLISHED" && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!canPublish}
                onClick={() => setStatus(ticked, "PUBLISHED")}
              >
                <Eye aria-hidden /> Hiện {formatNumber(ticked.length)}
              </Button>
            )}
            {!tagging && filter.status !== "HIDDEN" && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={!canPublish}
                onClick={() => setStatus(ticked, "HIDDEN")}
              >
                <EyeOff aria-hidden /> Ẩn {formatNumber(ticked.length)}
              </Button>
            )}
          </TickedBar>
          {!ticked.length && sources}
          <ChannelVideoFilters heroes={heroes} />
        </>
      }
      row={(video) => (
        <VideoTile
          picture={libraryThumbnail(video.youtubeId, "mq")}
          spare={libraryThumbnail(video.youtubeId, "hq")}
          seconds={video.durationSeconds}
          title={video.title}
          faded={video.status !== "PUBLISHED"}
        >
          {tagging && heroes.suggest(video.title).length
            ? `Gợi ý: ${names(heroes.suggest(video.title))}`
            : [libraryCategoryName(video.category, "vi-VN"), names(video.heroIds)].filter(Boolean).join(": ")}
        </VideoTile>
      )}
      detail={(video) => (
        <ChannelVideoDetail
          video={video}
          heroes={heroes}
          tagging={tagging}
          canEdit={canEdit}
          canPublish={canPublish}
          onTags={(tags) => setTags([video], () => tags, "Đã lưu")}
          onTagged={(heroIds) => tag([video], () => heroIds, !heroIds.length)}
          onStatus={(status) => setStatus([video], status)}
        />
      )}
      loader={list}
      total={list.data?.pages[0]?.totalElements}
    />
  )
}
