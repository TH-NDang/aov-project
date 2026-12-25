import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useWikiText } from "../context/wiki-context"
import { ArtVideoCard } from "./videos/art-video-card"
import { OUTDATED_NAME } from "./videos/outdated-videos"
import type { useSkinVideos } from "./videos/subject-videos"
import { videoThumbnail } from "./videos/video-model"
import { canPlayHere } from "./videos/video-player"

/**
 * The skin's first video as a card on its picture, which plays it in the picture's place; nothing for a skin without
 * one. A phone's card is small, so its label says how many there are instead of what they show.
 */
export function SkinVideoCard({
  videos: { videos, outdated, play },
  className,
  onMore,
}: {
  videos: ReturnType<typeof useSkinVideos>
  /** Where the card stands on the picture. */
  className: string
  /** Opens the list of every video, where it is not in view beside the picture. */
  onMore?: () => void
}) {
  const text = useWikiText()
  const small = usePageLayout() === "compact"
  const video = videos.find(canPlayHere)
  if (!video) return null
  const many = videos.length > 1
  return (
    <ArtVideoCard
      className={className}
      still={videoThumbnail(video, "mq")}
      label={
        outdated(video)
          ? text(...OUTDATED_NAME)
          : small
            ? many
              ? text(`${videos.length} video`, `${videos.length} videos`)
              : "Video"
            : text("Video trang phục", "Skin video")
      }
      title={video.title}
      onPlay={() => play(video)}
      // Short, so the line under the still holds both.
      more={
        !small && many && onMore
          ? { label: text(`Cả ${videos.length}`, `All ${videos.length}`), onClick: onMore }
          : undefined
      }
      small={small}
    />
  )
}
