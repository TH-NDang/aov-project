import { useWikiText } from "../../context/wiki-context"
import type { PublicVideo } from "./video-model"
import { VideoPlayer } from "./video-player"
import "./art-video-player.css"

/**
 * A video playing in the place of a picture. It fills the box the picture stood in, so nothing around it moves. The bar
 * under it names the video and leads back to the picture, from the corner where the video's card stood; it is kept off
 * the player, whose own buttons are in that corner too.
 */
export function ArtVideoPlayer({
  video,
  picture,
  onBack,
  onEnded,
}: {
  video: PublicVideo
  /** The address of a small copy of the picture, shown on the button that returns to it. */
  picture?: string
  onBack: () => void
  onEnded: () => void
}) {
  const text = useWikiText()
  return (
    <div className="wiki-art-player">
      <div className="wiki-art-player-screen">
        <VideoPlayer key={video.id} video={video} onEnded={onEnded} fill />
      </div>
      <div className="wiki-art-player-bar">
        <span className="wiki-art-player-title">{video.title}</span>
        <button type="button" className="wiki-art-player-back" onClick={onBack}>
          {picture && <img src={picture} alt="" width={48} height={27} decoding="async" />}
          {text("Về ảnh", "Back to art")}
        </button>
      </div>
    </div>
  )
}
