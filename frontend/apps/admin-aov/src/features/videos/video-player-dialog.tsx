import { ExternalLink } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@aov/ui/components/dialog"
import { videoPlayback, videoProviderName, videoWatchUrl, type VideoSource } from "@aov/ui/lib/video-playback"
import { VideoFrame } from "./video-frame"

/** Watches a video without leaving the admin; the player is only created while the dialog is open. */
export function VideoPlayerDialog({
  video,
  title,
  onClose,
}: {
  video: VideoSource | null
  title: string
  onClose: () => void
}) {
  const playback = video ? videoPlayback(video, window.location.hostname) : null
  const provider = video ? videoProviderName(video) : ""

  return (
    <Dialog open={!!playback} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="line-clamp-2 pr-6">{title || "Xem thử video"}</DialogTitle>
          <DialogDescription className="sr-only">Trình phát video</DialogDescription>
        </DialogHeader>
        {playback && <VideoFrame playback={playback} title={title} />}
        {video && (
          <a
            href={videoWatchUrl(video)}
            target="_blank"
            rel="noreferrer"
            className="type-meta inline-flex w-fit items-center gap-1 hover:text-foreground"
          >
            <ExternalLink className="size-3.5" />
            {provider ? `Mở trên ${provider}` : "Mở liên kết gốc"}
          </a>
        )}
      </DialogContent>
    </Dialog>
  )
}
