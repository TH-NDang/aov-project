import { useState } from "react"
import { ExternalLink, Play } from "lucide-react"
import {
  videoPlayback,
  videoProviderName,
  videoThumbnail,
  videoWatchUrl,
  type VideoSource,
} from "@aov/ui/lib/video-playback"
import { VideoFrame } from "@/features/videos/video-frame"
import "./video-still.css"

/** A video in the open entry: its picture until it is pressed, then the player in the same place. */
export function VideoStill({ video, title }: { video: VideoSource; title: string }) {
  const [watching, setWatching] = useState(false)
  const playback = videoPlayback(video, window.location.hostname)
  const picture = videoThumbnail(video, "hq")
  if (watching && playback) return <VideoFrame playback={playback} title={title} />

  const still = (
    <>
      {picture ? (
        <img src={picture} alt="" referrerPolicy="no-referrer" />
      ) : (
        <span className="type-body">{videoProviderName(video) || "Video"}</span>
      )}
      <span className="tdy-still-mark">
        {playback ? <Play aria-hidden className="fill-current" /> : <ExternalLink aria-hidden />}
      </span>
    </>
  )
  return playback ? (
    <button type="button" className="tdy-still" aria-label={`Xem ${title}`} onClick={() => setWatching(true)}>
      {still}
    </button>
  ) : (
    <a
      href={videoWatchUrl(video)}
      target="_blank"
      rel="noreferrer"
      className="tdy-still"
      aria-label={`Mở ${title} ở trang gốc`}
    >
      {still}
    </a>
  )
}
