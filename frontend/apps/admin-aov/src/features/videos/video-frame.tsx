import type { VideoPlayback } from "@aov/ui/lib/video-playback"
import { cn } from "@aov/ui/lib/utils"

/** The player of a video, which starts by itself: draw it only once somebody asked to watch. */
export function VideoFrame({ playback, title }: { playback: VideoPlayback; title: string }) {
  if (playback.kind === "file")
    return (
      <video src={playback.src} controls autoPlay playsInline className="aspect-video w-full rounded-lg bg-black" />
    )
  return (
    <iframe
      src={playback.src}
      title={title}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
      className={cn(
        "rounded-lg border-0 bg-black",
        playback.portrait ? "mx-auto aspect-[9/16] h-[70dvh] max-w-full" : "aspect-video w-full",
      )}
    />
  )
}
