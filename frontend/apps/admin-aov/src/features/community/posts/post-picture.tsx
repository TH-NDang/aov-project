import { FileText, Newspaper, Video } from "lucide-react"
import type { FeedPost } from "@aov/community-contracts"
import { readVideoLink, videoThumbnail } from "@aov/ui/lib/video-playback"
import "./post-picture.css"

const KIND_ICONS = { TEXT: FileText, NEWS: Newspaper, VIDEO: Video }

/** The picture a post leads with: its first image, the still of its video, or the mark of its kind. */
export function PostPicture({ post }: { post: FeedPost["post"] }) {
  const video = post.videoUrl ? readVideoLink(post.videoUrl) : null
  const src = post.imageUrls?.[0] ?? (video && videoThumbnail(video, "mq"))
  const Mark = KIND_ICONS[post.kind ?? "TEXT"]
  return (
    <span className="pst-picture" data-faded={post.status === "HIDDEN" || undefined}>
      {src ? <img src={src} alt="" loading="lazy" /> : <Mark aria-hidden className="size-5" />}
    </span>
  )
}
