import type { YouTubeVideo } from "@aov/community-contracts"
import type { YouTubePlayer } from "@aov/ui/lib/youtube-player"
import { floatUrl } from "../model/channel-model"

/** The browser's windows that float over every other app (Chrome and Edge on a computer). */
type FloatingWindows = { requestWindow(options: { width: number; height: number }): Promise<Window> }
const floatingWindows = () =>
  (window as unknown as { documentPictureInPicture?: FloatingWindows }).documentPictureInPicture

/**
 * Whether the video can leave the page: into a window that floats over other apps, or a window of its own that the
 * reader can drag onto another screen. A phone has neither; its player goes full screen and YouTube's app casts.
 */
export const canFloat = () => !!floatingWindows() || !window.matchMedia("(pointer: coarse)").matches

/**
 * Plays the video on in a window of its own, from the second it was at, and pauses it in the page. The floating window
 * stays over other apps and can be moved to any screen; without one the browser opens a small window instead.
 */
export async function floatVideo(video: YouTubeVideo, player: YouTubePlayer | null) {
  const url = floatUrl(video.id, player?.time() ?? 0)
  const [width, height] = video.shortForm ? [315, 560] : [640, 360]
  player?.pause()
  const windows = floatingWindows()
  if (windows) {
    try {
      const floating = await windows.requestWindow({ width, height })
      const page = floating.document
      page.title = video.title
      page.body.style.cssText = "margin:0;background:#000"
      const frame = page.createElement("iframe")
      frame.src = url
      frame.title = video.title
      frame.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture"
      frame.allowFullscreen = true
      frame.referrerPolicy = "strict-origin-when-cross-origin"
      frame.style.cssText = "position:fixed;inset:0;width:100%;height:100%;border:0"
      page.body.append(frame)
      return
    } catch {
      // A floating window the browser refused falls back to a window of its own.
    }
  }
  window.open(url, "aov-stream-video", `popup,width=${width},height=${height}`)
}
