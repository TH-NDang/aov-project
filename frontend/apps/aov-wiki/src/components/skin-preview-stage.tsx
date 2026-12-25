import { resizedImageUrl } from "@aov/ui/lib/sized-image"
import { useRef } from "react"
import { useWikiText } from "../context/wiki-context"
import type { HeroMedia } from "../lib/hero-api"
import type { SkinEntry } from "../lib/skin-api"
import { previewSource, SkinArtwork } from "./skin-artwork"
import { SkinIcon } from "./skin-icon"
import { SkinVideoCard } from "./skin-video-card"
import { ArtVideoPlayer } from "./videos/art-video-player"
import type { useSkinVideos } from "./videos/subject-videos"
import { WikiTip } from "./wiki-tip"
import "./skin-preview-stage.css"

/**
 * The viewer's large picture, with the way to the skins beside it. A skin with a video carries a card for it in the
 * lower right corner; the video then plays here, and the way back to the picture stands in the same corner.
 */
export function SkinPreviewStage({
  skin,
  videos,
  onStep,
  onShown,
}: {
  skin: SkinEntry
  videos: ReturnType<typeof useSkinVideos>
  /** Moves to a skin beside this one; left out when there is none. */
  onStep?: (delta: number) => void
  /** Reports which picture is on screen (see `SkinArtwork`). */
  onShown: (media: HeroMedia | undefined) => void
}) {
  const text = useWikiText()
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const source = previewSource(skin)

  return (
    <div
      className="wiki-skin-stage"
      onPointerDown={(event) => {
        swipe.current = event.pointerType === "mouse" ? null : { x: event.clientX, y: event.clientY }
      }}
      onPointerCancel={() => {
        swipe.current = null
      }}
      onPointerUp={(event) => {
        const start = swipe.current
        swipe.current = null
        if (!start) return
        const dx = event.clientX - start.x
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(event.clientY - start.y) * 1.5) onStep?.(dx < 0 ? 1 : -1)
      }}
    >
      {videos.playing ? (
        <ArtVideoPlayer
          video={videos.playing}
          picture={source && resizedImageUrl(source, 128)}
          onBack={videos.stop}
          onEnded={videos.onEnded}
        />
      ) : (
        <>
          {/* A skin with only a tall portrait leaves the stage's sides empty; a blurred copy fills them. */}
          {!skin.art?.currentVersion?.url && source && (
            <span
              className="wiki-skin-preview-backdrop"
              style={{ backgroundImage: `url("${resizedImageUrl(source, 384)}")` }}
              aria-hidden="true"
            />
          )}
          <div className="wiki-skin-stage-art">
            <SkinArtwork key={`${skin.heroId}:${skin.skinKey}`} skin={skin} preview credit={false} onShown={onShown} />
          </div>
          {onStep && (
            <>
              <WikiTip title={text("Trang phục trước", "Previous skin")} line={text("Phím ←", "Key ←")}>
                <button
                  type="button"
                  className="wiki-skin-stage-step"
                  data-side="previous"
                  aria-label={text("Trang phục trước", "Previous skin")}
                  onClick={() => onStep(-1)}
                >
                  <span className="wiki-frame-socket wiki-skin-stage-step-socket">
                    <SkinIcon name="chevronLeft" size={22} />
                  </span>
                </button>
              </WikiTip>
              <WikiTip title={text("Trang phục sau", "Next skin")} line={text("Phím →", "Key →")}>
                <button
                  type="button"
                  className="wiki-skin-stage-step"
                  data-side="next"
                  aria-label={text("Trang phục sau", "Next skin")}
                  onClick={() => onStep(1)}
                >
                  <span className="wiki-frame-socket wiki-skin-stage-step-socket">
                    <SkinIcon name="chevronRight" size={22} />
                  </span>
                </button>
              </WikiTip>
            </>
          )}
          <SkinVideoCard videos={videos} className="wiki-skin-stage-video" />
        </>
      )}
    </div>
  )
}
