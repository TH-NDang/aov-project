import type { MediaSourceInput } from "@aov/ui/lib/media-credit"

/** The size of the game's own skin portraits; a cut portrait sits among them. */
export const PORTRAIT_SIZE = { width: 278, height: 436 } as const

/**
 * The portrait fade the server lays over a cut (PictureCut.FADE_STOPS): fraction of the height, then how much of the
 * fade colour covers the picture there. Kept equal so the preview shows what will be saved.
 */
export const PORTRAIT_FADE_STOPS: readonly (readonly [number, number])[] = [
  [0.569, 0],
  [0.606, 0.06],
  [0.642, 0.144],
  [0.679, 0.247],
  [0.716, 0.356],
  [0.752, 0.468],
  [0.789, 0.579],
  [0.826, 0.686],
  [0.862, 0.786],
  [0.899, 0.869],
  [0.936, 0.937],
  [0.972, 0.97],
  [1, 0.97],
]
const FADE_COLOUR = "44 45 89"

/** The fade as a CSS background, to lay over the preview. */
export const portraitFadeGradient = () =>
  `linear-gradient(to bottom, ${PORTRAIT_FADE_STOPS.map(
    ([at, share]) => `rgb(${FADE_COLOUR} / ${Math.round(share * 1000) / 10}%) ${Math.round(at * 1000) / 10}%`,
  ).join(", ")})`

export interface PictureSize {
  width: number
  height: number
}
/** A frame in pixels of the picture it is cut from, from the top left. */
export interface CutFrame {
  left: number
  top: number
  width: number
  height: number
}

/** Below this many source pixels per result pixel, the cut is enlarged so much that it looks soft. */
export const SOFT_SCALE = 0.6

const widthFor = (height: number, size: PictureSize) => Math.round((height * size.width) / size.height)

/** The tallest frame of the result's shape that fits in the picture. */
export function largestHeight(source: PictureSize, size: PictureSize = PORTRAIT_SIZE) {
  return Math.max(1, Math.min(source.height, Math.floor((source.width * size.height) / size.width)))
}

/** The smallest frame offered: enlarging more than twice only shows blur. */
export function smallestHeight(source: PictureSize, size: PictureSize = PORTRAIT_SIZE) {
  return Math.min(largestHeight(source, size), Math.max(16, Math.round(size.height / 2)))
}

/** A frame of the result's shape around a centre point, kept inside the picture. */
export function frameAround(
  centre: { x: number; y: number },
  height: number,
  source: PictureSize,
  size: PictureSize = PORTRAIT_SIZE,
): CutFrame {
  const clamped = Math.round(Math.min(largestHeight(source, size), Math.max(smallestHeight(source, size), height)))
  const width = Math.min(source.width, widthFor(clamped, size))
  const left = Math.round(Math.min(source.width - width, Math.max(0, centre.x - width / 2)))
  const top = Math.round(Math.min(source.height - clamped, Math.max(0, centre.y - clamped / 2)))
  return { left, top, width, height: clamped }
}

export const frameCentre = (frame: CutFrame) => ({ x: frame.left + frame.width / 2, y: frame.top + frame.height / 2 })

/**
 * Where to start: a face marked on the cover sits a quarter down the frame, as in the game's portraits; without one,
 * the frame starts at the top middle. The frame covers 42% of the cover's height, about the scale of those portraits.
 */
export function initialFrame(
  source: PictureSize,
  focalPoint?: { x: number; y: number } | null,
  size: PictureSize = PORTRAIT_SIZE,
): CutFrame {
  const height = Math.round(source.height * 0.42)
  const x = (focalPoint?.x ?? 0.5) * source.width
  const y = focalPoint ? focalPoint.y * source.height + height * 0.25 : height / 2
  return frameAround({ x, y }, height, source, size)
}

/** True when the result would be enlarged so much that it looks soft. */
export const looksSoft = (frame: CutFrame, size: PictureSize = PORTRAIT_SIZE) => frame.height / size.height < SOFT_SCALE

/** The source recorded on a cut: the cover's own credit, labelled as a processed picture. */
export function cutSource(
  coverSource: Pick<MediaSourceInput, "url" | "ownerName" | "contactUrl"> | undefined,
  cover: { assetId: string; versionNo: number },
  frame: CutFrame,
): MediaSourceInput {
  return {
    type: "OTHER",
    label: "Ảnh đã xử lý / tái tạo theo mẫu Garena",
    url: coverSource?.url || null,
    ownerName: coverSource?.ownerName || null,
    contactUrl: coverSource?.contactUrl || null,
    note: `Cắt từ ảnh bìa ${cover.assetId} (phiên bản ${cover.versionNo}), khung ${frame.left},${frame.top} ${frame.width}×${frame.height}, thu về ${PORTRAIT_SIZE.width}×${PORTRAIT_SIZE.height}, lớp mờ đáy.`,
  }
}
