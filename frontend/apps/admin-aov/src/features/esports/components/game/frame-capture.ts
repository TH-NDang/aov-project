/**
 * Pictures of the video as the page shows it. A YouTube player lives in a frame of another site, so its picture cannot
 * be drawn from the page itself: Chrome on a computer shares this very tab once (screen capture), and the part of the
 * shared picture where the element of the video stands is cut out. The share is kept, so later pictures are taken
 * without asking, until the page leaves or the share is stopped.
 *
 * The cut is made here rather than by Region Capture, which only applies from the next frame the tab sends: a paused
 * video sends none, and the picture would still be the whole tab.
 */

/** Chrome's own options for a share of the tab the page is in; other browsers ignore them. */
type TabShareOptions = DisplayMediaStreamOptions & {
  preferCurrentTab?: boolean
  selfBrowserSurface?: "include" | "exclude"
  surfaceSwitching?: "include" | "exclude"
  monitorTypeSurfaces?: "include" | "exclude"
}

/** Why no picture was taken, in the words the screen shows. */
export class CaptureRefused extends Error {}

/** How far the shared picture may stray from the shape of this tab before it is taken for another surface. */
const SHAPE_TOLERANCE = 0.03

/** Whether this browser can take a picture of the video by itself; elsewhere a picture is pasted or chosen. */
export const canCaptureFrames = () => typeof navigator !== "undefined" && !!navigator.mediaDevices?.getDisplayMedia

/** The next frame the shared tab sends, or nothing more when the tab shows no change for a moment. */
function nextFrame(video: HTMLVideoElement) {
  return new Promise<void>((resolve) => {
    const late = setTimeout(resolve, 250)
    video.requestVideoFrameCallback?.(() => {
      clearTimeout(late)
      resolve()
    })
  })
}

export class FrameCapture {
  private stream: MediaStream | null = null
  private video: HTMLVideoElement | null = null

  /** Whether the share of the tab is still on. */
  get sharing() {
    return !!this.stream?.getVideoTracks().some((track) => track.readyState === "live")
  }

  /** Asks the browser to share the tab, unless it is shared already. */
  async prepare() {
    if (!this.sharing) await this.start()
  }

  /** What `element` shows now, as the tab is shared. The first picture asks the browser to share the tab. */
  async grab(element: Element): Promise<HTMLCanvasElement> {
    await this.prepare()
    const video = this.video!
    await nextFrame(video)
    const { videoWidth: width, videoHeight: height } = video
    if (!width || !height) throw new CaptureRefused("Chưa có hình của tab. Thử lại sau một giây.")
    const scaleX = width / window.innerWidth
    const scaleY = height / window.innerHeight
    if (Math.abs(scaleX - scaleY) / scaleX > SHAPE_TOLERANCE) {
      this.stop()
      throw new CaptureRefused("Hình chia sẻ không phải tab này. Bấm Chụp lại và chọn chính tab này.")
    }
    // Only what is inside the window was shared.
    const rect = element.getBoundingClientRect()
    const left = Math.max(0, rect.left)
    const top = Math.max(0, rect.top)
    const right = Math.min(window.innerWidth, rect.right)
    const bottom = Math.min(window.innerHeight, rect.bottom)
    if (right - left < 8 || bottom - top < 8) throw new CaptureRefused("Video đang ở ngoài màn hình.")
    const canvas = document.createElement("canvas")
    canvas.width = Math.round((right - left) * scaleX)
    canvas.height = Math.round((bottom - top) * scaleY)
    canvas
      .getContext("2d")!
      .drawImage(
        video,
        left * scaleX,
        top * scaleY,
        (right - left) * scaleX,
        (bottom - top) * scaleY,
        0,
        0,
        canvas.width,
        canvas.height,
      )
    return canvas
  }

  private async start() {
    this.stop()
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        // As sharp as the screen shows it; the reader shrinks what is larger than it needs.
        video: { displaySurface: "browser", frameRate: 5, width: { ideal: 3840 }, height: { ideal: 2160 } },
        audio: false,
        preferCurrentTab: true,
        selfBrowserSurface: "include",
        surfaceSwitching: "exclude",
        monitorTypeSurfaces: "exclude",
      } as TabShareOptions)
    } catch {
      throw new CaptureRefused("Chưa chia sẻ tab. Dán hoặc chọn ảnh, hay bấm Chụp lại để chia sẻ.")
    }
    const video = document.createElement("video")
    video.muted = true
    video.playsInline = true
    video.srcObject = stream
    this.stream = stream
    this.video = video
    stream.getVideoTracks()[0]?.addEventListener("ended", () => this.stop())
    await video.play()
  }

  /** Ends the share of the tab. */
  stop() {
    this.stream?.getTracks().forEach((track) => track.stop())
    if (this.video) this.video.srcObject = null
    this.stream = null
    this.video = null
  }
}
