import { useEffect, useLayoutEffect, useRef } from "react"
import { useWikiText } from "../../context/wiki-context"
import { WikiIcon } from "../wiki-icon"
import type { PublicVideo } from "./video-model"
import { VideoPlayer } from "./video-player"
import "./art-video-player.css"

/**
 * A video playing in the place of a picture. It fills the box the picture stood in, so nothing around it moves. The bar
 * over it starts with the way back to the picture, where a reader looks for one, and names the video; it is kept off
 * the player, whose own buttons a layer over it would cover. Escape goes back as well.
 */
export function ArtVideoPlayer({
  video,
  onBack,
  onEnded,
}: {
  video: PublicVideo
  onBack: () => void
  onEnded: () => void
}) {
  const text = useWikiText()
  const back = useRef(onBack)
  useLayoutEffect(() => {
    back.current = onBack
  })
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      // An overlay that closes on Escape has taken the key already, and a field keeps it for itself.
      if (event.key !== "Escape" || event.defaultPrevented) return
      if ((event.target as HTMLElement).closest?.("input, textarea, select, [contenteditable='true']")) return
      back.current()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])
  return (
    <div className="wiki-art-player">
      <div className="wiki-art-player-bar">
        <button type="button" className="wiki-art-player-back" onClick={onBack}>
          <WikiIcon name="chevronLeft" size={18} />
          {text("Về ảnh", "Back to art")}
        </button>
        <span className="wiki-art-player-title">{video.title}</span>
      </div>
      <div className="wiki-art-player-screen">
        <VideoPlayer key={video.id} video={video} onEnded={onEnded} fill />
      </div>
    </div>
  )
}
