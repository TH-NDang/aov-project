/**
 * A hero's artwork on a drawn picture: read with the place of the face in it, and laid beside or under what the picture
 * tells, so that it goes into the page's color and never under the words.
 */
import type { Image, SKRSContext2D } from "@napi-rs/canvas"
import type { SharedPicture } from "../../src/features/warehouse/build/shared-build.ts"
import { SHARE_CARD } from "../../src/lib/share-cards.ts"
import { NIGHT } from "./canvas.mts"
import { facePlace } from "./face-place.mts"
import type { PictureReader } from "./pictures.mts"

export interface Art {
  image: Image
  focal?: SharedPicture["focalPoint"]
}

/** Where the hero's face is in the wide picture, beside the rows, and how far right the artwork may begin for it. */
const WIDE_HERO = { x: 880, from: 440, latest: 600 }
/** Where the wide picture's artwork comes out of the page's color, and where it is clear. */
const WIDE_FADE = [520, 930] as const
/** How wide an upright portrait stands at its edge: it is a small picture, which the whole width would blur. */
const WIDE_PORTRAIT = 440
/** Artwork at least this much wider than high is laid out by where the hero stands in it. */
const LANDSCAPE = 1.2

export const isLandscape = (image: Image) => image.width / image.height >= LANDSCAPE

/** Artwork with the place of the face in it, which the upright portrait of the same look tells. */
export async function readArt(
  picture: PictureReader,
  art: SharedPicture | null | undefined,
  portrait: string | null | undefined,
): Promise<Art | null> {
  const image = art?.url ? await picture(art.url) : null
  if (!image) return null
  const upright = !art?.focalPoint && portrait && isLandscape(image) && (await picture(portrait))
  return { image, focal: art?.focalPoint ?? (upright ? facePlace(image, upright) : null) }
}

/** Lets what is under it go into the page's color along the line, evenly to the eye. `page` is that color, "#rrggbb". */
export function fade(
  context: SKRSContext2D,
  from: [number, number],
  to: [number, number],
  width: number,
  height: number,
  page = NIGHT,
) {
  const channels = [1, 3, 5].map((at) => parseInt(page.slice(at, at + 2), 16)).join(" ")
  const gradient = context.createLinearGradient(...from, ...to)
  for (let at = 0; at <= 8; at++) {
    const share = at / 8
    gradient.addColorStop(share, `rgb(${channels} / ${Math.round((1 - share * share * (3 - 2 * share)) * 100)}%)`)
  }
  context.fillStyle = gradient
  context.fillRect(0, 0, width, height)
}

const between = (least: number, value: number, most: number) => Math.min(most, Math.max(least, value))

/** Fills a frame with a picture, the hero in it as near to `heroX` as the picture reaches. */
export function fill(
  context: SKRSContext2D,
  { image, focal }: Art,
  frame: { x: number; width: number; height: number },
  heroX: number,
) {
  const scale = Math.max(frame.width / image.width, frame.height / image.height)
  const [width, height] = [image.width * scale, image.height * scale]
  const x = between(frame.x + frame.width - width, heroX - width * (focal?.x ?? 0.5), frame.x)
  const y = between(frame.height - height, frame.height / 2 - height * (focal?.y ?? 0), 0)
  context.save()
  context.beginPath()
  context.rect(frame.x, 0, frame.width, frame.height)
  context.clip()
  context.drawImage(image, x, y, width, height)
  context.restore()
}

/** An upright portrait at the right edge, which goes into the page's color on its left. */
export function drawPortrait(
  context: SKRSContext2D,
  art: Art,
  width: number,
  height: number,
  own: number,
  page?: string,
) {
  const x = width - own
  fill(context, art, { x, width: own, height }, x)
  fade(context, [x, 0], [x + own / 2, 0], width, height, page)
}

/** The artwork at the right of a wide picture, whose rows stand at the left. */
export function drawWideArt(context: SKRSContext2D, art: Art, page?: string) {
  const { width, height } = SHARE_CARD
  if (!isLandscape(art.image)) return drawPortrait(context, art, width, height, WIDE_PORTRAIT, page)
  const across = Math.max(width - WIDE_HERO.from, (art.image.width * height) / art.image.height)
  // Artwork with the hero at its left begins further right, or the rows would stand on the face.
  const x = between(WIDE_HERO.from, WIDE_HERO.x - across * (art.focal?.x ?? 0.5), WIDE_HERO.latest)
  fill(context, art, { x, width: width - x, height }, WIDE_HERO.x)
  fade(context, [Math.max(WIDE_FADE[0], x), 0], [WIDE_FADE[1], 0], width, height, page)
}
