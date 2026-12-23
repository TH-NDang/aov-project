import { useMemo } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { LocalTime } from "@aov/ui/components/local-time"
import { formatCalendarDate } from "@aov/ui/lib/time-zone"
import { patchWatchKeys } from "@/features/patch-watch/patch-watch-api"
import { postTitle, REGION_CODES } from "@/features/patch-watch/patch-watch-model"
import { usePatchNotePosts } from "@/features/patch-watch/use-patch-watch"
import { publishingKeys } from "@/lib/api/publishing-api"
import { PostDetail } from "./post-detail"
import { groupPosts, groupPostedAt, groupRegions, type PostGroup } from "./post-groups"
import { QueuePanes } from "@/components/work-queue/queue-panes"
import { useDetailOpen } from "@/hooks/use-detail-open"
import { useWorkQueue } from "@/components/work-queue/use-work-queue"

const SHORT_DAY: Intl.DateTimeFormatOptions = { day: "numeric", month: "numeric" }
const keyOf = (group: PostGroup) => group.key

/** What a group is called: the patch or the build by its day, a notice by its own title. */
export function groupName(group: PostGroup) {
  if (group.kind === "NOTICE") return postTitle(group.posts[0]!)
  const name = group.kind === "TEST" ? "Máy chủ thử nghiệm" : "Bản cập nhật"
  return group.day ? `${name} ${formatCalendarDate(group.day, SHORT_DAY)}` : postTitle(group.posts[0]!)
}

/** New posts of the publishers' sites: those about one patch come as one entry and are recorded in one step. */
export function PostsQueue() {
  const client = useQueryClient()
  const posts = usePatchNotePosts("NEW")
  const groups = useMemo(() => groupPosts(posts.data?.pages.flatMap((page) => page.items) ?? []), [posts.data])
  const view = useDetailOpen()
  const queue = useWorkQueue({
    rows: groups,
    keyOf,
    refresh: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: patchWatchKeys.all }),
        client.invalidateQueries({ queryKey: publishingKeys.allPatchSources }),
      ]),
  })

  return (
    <QueuePanes
      queue={queue}
      view={view}
      read={posts}
      label="Bài cập nhật"
      empty="Hết bài mới"
      row={(group) => (
        <>
          <span className="min-w-0 flex-1">
            <span className="type-body que-name">{groupName(group)}</span>
            <span className="type-meta que-line">
              {groupRegions(group).map((region) => (
                <b key={region}>{REGION_CODES[region]}</b>
              ))}
              {group.posts.length > 1 && `${group.posts.length} bài`}
            </span>
          </span>
          <span className="type-meta tabular-nums">
            <LocalTime value={groupPostedAt(group)} format={SHORT_DAY} />
          </span>
        </>
      )}
      detail={(group) => <PostDetail group={group} name={groupName(group)} onStep={queue.run} />}
      loader={posts}
    />
  )
}
