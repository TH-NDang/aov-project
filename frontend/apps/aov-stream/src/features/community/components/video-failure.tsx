import type { YouTubeFailure } from "@aov/ui/lib/youtube-player"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { watchUrl } from "../model/channel-model"
import "./video-failure.css"

/** Why a video does not play here, over its frame, and the way to it on YouTube. */
export function VideoFailure({ videoId, failure }: { videoId: string; failure: YouTubeFailure }) {
  const { text } = useStreamLocale()
  return (
    <div className="vf" role="alert">
      <p>
        {failure === "FORBIDDEN"
          ? text("Kênh chỉ cho xem video này trên YouTube.", "The channel lets this video play only on YouTube.")
          : failure === "GONE"
            ? text("Video không còn trên YouTube.", "The video is no longer on YouTube.")
            : text("Chưa phát được video ở đây.", "The video could not play here.")}
      </p>
      <a className="cp-button" href={watchUrl(videoId)} target="_blank" rel="noreferrer">
        {text("Xem trên YouTube", "Watch on YouTube")}
        <StreamIcon name="external" size={14} />
      </a>
    </div>
  )
}
