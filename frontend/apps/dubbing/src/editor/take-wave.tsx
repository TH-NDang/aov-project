import { useEffect, useRef } from "react"
import { useIsDark } from "@/lib/theme"
import { loudest, PEAKS_PER_SECOND, readPeaks } from "@/model/peaks"

/** The outline of one take, as wide as it is long against the longest of its line. */
export function TakeWave({ peaks: text, share }: { peaks: string; share: number }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const dark = useIsDark()
  useEffect(() => {
    const element = canvas.current!
    const draw = () => {
      const { clientWidth: width, clientHeight: height } = element
      const ratio = devicePixelRatio
      element.width = width * ratio
      element.height = height * ratio
      const pen = element.getContext("2d")!
      pen.scale(ratio, ratio)
      pen.fillStyle = getComputedStyle(element).color
      const peaks = readPeaks(text)
      const seconds = peaks.length / PEAKS_PER_SECOND
      const end = width * share
      for (let x = 0; x < end; x += 3) {
        const tall = Math.max(2, loudest(peaks, (x / end) * seconds, ((x + 3) / end) * seconds) * height)
        pen.fillRect(x, (height - tall) / 2, 2, tall)
      }
    }
    const watch = new ResizeObserver(draw)
    watch.observe(element)
    // The chosen take is drawn in another colour, which the attribute of its row decides.
    const chosen = new MutationObserver(draw)
    chosen.observe(element.parentElement!, { attributeFilter: ["aria-checked"] })
    return () => {
      watch.disconnect()
      chosen.disconnect()
    }
  }, [text, share, dark])
  return <canvas ref={canvas} aria-hidden />
}
