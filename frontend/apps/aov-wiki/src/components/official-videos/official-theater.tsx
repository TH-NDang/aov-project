import { useMemo } from "react"
import { libraryCategoryName, type LibraryVideo } from "@aov/ui/lib/video-library"
import { useWikiContext } from "../../context/wiki-context"
import type { PublicVideo } from "../videos/video-model"
import { VideoTheater } from "../videos/video-theater"

/** A video of an official channel in the shape the Wiki's theater plays. */
function asPublicVideo(video: LibraryVideo): PublicVideo {
  return {
    id: video.id,
    subjectKind: "HERO",
    subjectId: "",
    subjectKey: null,
    purpose: "OTHER",
    title: video.title,
    note: null,
    url: `https://www.youtube.com/watch?v=${video.id}`,
    provider: "YOUTUBE",
    providerVideoId: video.id,
    startSeconds: 0,
    durationSeconds: video.durationSeconds,
    channelName: video.channel.title,
    publishedOn: video.publishedAt.slice(0, 10),
    publishedAt: video.publishedAt,
    patchVariantId: null,
  }
}

/** Long videos of official channels in the Wiki's theater, the list they were opened from beside the player. */
export function OfficialVideoTheater({
  videos,
  openId,
  heading,
  outdated,
  onSelect,
  onClose,
}: {
  videos: readonly LibraryVideo[]
  openId: string | null
  heading: string
  /** Why a video shows its hero as it no longer is; null for one that still holds. */
  outdated?: (video: LibraryVideo) => string | null
  onSelect: (id: string) => void
  onClose: () => void
}) {
  const { locale } = useWikiContext()
  const { playlist, categories, reasons } = useMemo(
    () => ({
      playlist: videos.map(asPublicVideo),
      categories: new Map(videos.map((video) => [video.id, libraryCategoryName(video.category, locale)])),
      reasons: new Map(videos.map((video) => [video.id, outdated?.(video) ?? null])),
    }),
    [videos, locale, outdated],
  )
  const video = playlist.find((row) => row.id === openId) ?? null
  return (
    <VideoTheater
      video={video}
      playlist={playlist}
      heading={heading}
      label={(row) => categories.get(row.id) ?? ""}
      outdated={(row) => reasons.get(row.id) ?? null}
      onSelect={(row) => onSelect(row.id)}
      onClose={onClose}
    />
  )
}
