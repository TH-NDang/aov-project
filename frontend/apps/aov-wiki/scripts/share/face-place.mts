/** Where the hero's face is on a wide artwork, read from the artwork itself. */
import { createCanvas, type Image } from "@napi-rs/canvas"

/** The whole artwork is searched at a small size, which takes a moment, then the place found is looked at closer. */
const [SEARCHED, CLOSER] = [72, 216]
/** How wide the part a portrait shows is on the artwork, from the largest figures to the smallest. */
const [NARROWEST, WIDEST, STEP] = [0.13, 0.6, 1.07]
/** How far around the place found the closer look goes, as a share of the artwork. */
const AROUND = 1.5 / SEARCHED
/** A portrait goes into a color of its own at its foot, which the artwork has not. */
const CLEAR = 0.72
/** Where the face is on a portrait, which always frames it. */
const FACE = { x: 0.5, y: 0.3 }
/** How alike the two must be up close: small enough, any two pictures look alike somewhere. */
const ALIKE = 0.84

interface Place {
  alike: number
  /** The left and top edge of the part of the artwork the portrait shows, and its width, as shares of the artwork's. */
  left: number
  top: number
  share: number
}

/** How light each point of a picture is at a size, for the part of its height from the top. */
function lightness(image: Image, width: number, part = 1) {
  const height = Math.max(1, Math.round((width * image.height * part) / image.width))
  const context = createCanvas(width, height).getContext("2d")
  context.imageSmoothingQuality = "high"
  context.drawImage(image, 0, 0, image.width, image.height * part, 0, 0, width, height)
  const { data } = context.getImageData(0, 0, width, height)
  const light = Float32Array.from({ length: width * height }, (_, at) => {
    const from = at * 4
    return data[from]! * 0.3 + data[from + 1]! * 0.59 + data[from + 2]! * 0.11
  })
  return { light, width, height }
}

/** The place where the portrait and the artwork at a width are most alike (their correlation), near another place or anywhere. */
function search(art: Image, portrait: Image, width: number, shares: readonly number[], near?: Place): Place | null {
  const field = lightness(art, width)
  let best: Place | null = null
  for (const share of shares) {
    const part = lightness(portrait, Math.round(width * share), CLEAR)
    const points = part.light.length
    const mean = part.light.reduce((sum, value) => sum + value, 0) / points
    const own = part.light.map((value) => value - mean)
    const spread = Math.sqrt(own.reduce((sum, value) => sum + value * value, 0))
    // A portrait of a single shade looks like nothing.
    if (spread < 1) return null
    const range = (from: number | undefined, size: number, most: number) =>
      from === undefined
        ? [0, most]
        : [Math.max(0, Math.round((from - AROUND) * size)), Math.min(most, Math.round((from + AROUND) * size))]
    const [firstTop, lastTop] = range(near?.top, field.height, field.height - part.height)
    const [firstLeft, lastLeft] = range(near?.left, field.width, field.width - part.width)
    for (let top = firstTop!; top <= lastTop!; top++)
      for (let left = firstLeft!; left <= lastLeft!; left++) {
        let [both, sum, squares] = [0, 0, 0]
        for (let y = 0, at = 0; y < part.height; y++)
          for (let x = 0, on = (top + y) * field.width + left; x < part.width; x++, at++, on++) {
            const value = field.light[on]!
            both += value * own[at]!
            sum += value
            squares += value * value
          }
        const alike = both / (spread * Math.sqrt(Math.max(1, squares - (sum * sum) / points)))
        if (!best || alike > best.alike) best = { alike, left: left / field.width, top: top / field.height, share }
      }
  }
  return best
}

/**
 * Where the hero's face is on a wide artwork, as shares of its width and height; null when the portrait is not a part
 * of it. The game cuts a hero's upright portrait, and a skin's, out of the wide artwork around the face, so the place
 * the portrait was cut from is where the face is.
 */
export function facePlace(art: Image, portrait: Image): { x: number; y: number } | null {
  const shares = Array.from(
    { length: Math.ceil(Math.log(WIDEST / NARROWEST) / Math.log(STEP)) },
    (_, step) => NARROWEST * STEP ** step,
  )
  const found = search(art, portrait, SEARCHED, shares)
  const place =
    found &&
    search(
      art,
      portrait,
      CLOSER,
      [-2, -1, 0, 1, 2].map((step) => found.share * STEP ** (step / 2)),
      found,
    )
  if (!place || place.alike < ALIKE) return null
  // The height of the part shown, as a share of the artwork's.
  const height = (place.share * art.width * portrait.height) / (portrait.width * art.height)
  return { x: place.left + place.share * FACE.x, y: place.top + height * FACE.y }
}
