import { useQuery } from "@tanstack/react-query"
import { useSession } from "@/app/auth/auth-gate"
import type { Access } from "@/features/esports/pages/esports-shell"
import { useNewPatchNoteCount } from "@/features/patch-watch/use-patch-watch"
import { useMarketReleases } from "@/features/release-dates/release-dates-api"
import { tournamentApi, tournamentKeys } from "@/features/tournaments/api/tournament-api"
import { videoApi, videoKeys, type VideoFilter } from "@/features/videos/video-api"
import { useOtherWork } from "./use-other-work"

export type QueueKey = "posts" | "videos" | "dates" | "names" | "other"

const WAITING_VIDEOS: VideoFilter = { status: "DRAFT", size: 1 }

/** How much waits in each queue the account may open; a count stays undefined while it is on its way. */
export function useTodayCounts(access: Access) {
  const canRead = useSession().actor?.capabilities.includes("catalog:read") ?? false
  const posts = useNewPatchNoteCount()
  const videos = useQuery({
    queryKey: videoKeys.list(WAITING_VIDEOS),
    queryFn: ({ signal }) => videoApi.list(WAITING_VIDEOS, signal),
    enabled: canRead,
    staleTime: 60_000,
  })
  const dates = useMarketReleases(canRead)
  const names = useQuery({
    queryKey: tournamentKeys.linkReviewFacets(access.actorKey),
    queryFn: ({ signal }) => tournamentApi.linkReviewFacets(signal),
    enabled: access.canRead,
    staleTime: 60_000,
  })
  const other = useOtherWork(canRead)

  const queues: { key: QueueKey; title: string; count?: number }[] = [
    ...(canRead
      ? [
          { key: "posts" as const, title: "Bài cập nhật", count: posts },
          { key: "videos" as const, title: "Video", count: videos.data?.totalElements },
          {
            key: "dates" as const,
            title: "Ngày ra mắt",
            count: dates.data?.items.filter((release) => !release.reviewedAt).length,
          },
        ]
      : []),
    ...(access.canRead
      ? [{ key: "names" as const, title: "Nối tên", count: names.data?.reduce((sum, facet) => sum + facet.count, 0) }]
      : []),
    { key: "other", title: "Việc khác", count: other.pending ? undefined : other.rows.length },
  ]
  return { queues, other }
}
