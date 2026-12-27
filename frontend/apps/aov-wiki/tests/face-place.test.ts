import assert from "node:assert/strict"
import test from "node:test"
import { createCanvas, loadImage, type Canvas } from "@napi-rs/canvas"
import { facePlace } from "../scripts/share/face-place.mts"

const imageOf = async (canvas: Canvas) => loadImage(await canvas.encode("png"))

/** A picture of patches of every shade, no two parts of it alike; `seed` gives another one. */
function artwork(width: number, height: number, seed: number) {
  const canvas = createCanvas(width, height)
  const context = canvas.getContext("2d")
  let state = seed
  const next = (most: number) => (state = (state * 48271) % 2147483647) % most
  for (let patch = 0; patch < 260; patch++) {
    const shade = next(256)
    context.fillStyle = `rgb(${shade} ${shade} ${shade})`
    context.fillRect(next(width) - 60, next(height) - 60, 40 + next(120), 40 + next(120))
  }
  return canvas
}

/** An upright portrait cut out of an artwork, with the color the game lays over its foot. */
function portraitOf(art: Canvas, x: number, y: number, width: number) {
  const canvas = createCanvas(278, 436)
  const context = canvas.getContext("2d")
  context.drawImage(art, x, y, width, (width * 436) / 278, 0, 0, 278, 436)
  context.fillStyle = "rgb(40 44 90)"
  context.fillRect(0, 330, 278, 106)
  return canvas
}

test("the face is where the portrait was cut out of the wide artwork", async () => {
  const art = artwork(1280, 786, 7)
  for (const [x, y, width] of [
    [230, 40, 290],
    [820, 90, 400],
  ] as const) {
    const place = facePlace(await imageOf(art), await imageOf(portraitOf(art, x, y, width)))
    assert.ok(place)
    assert.ok(Math.abs(place.x - (x + width / 2) / 1280) < 0.03, `${place.x}`)
    assert.ok(Math.abs(place.y - (y + ((width * 436) / 278) * 0.3) / 786) < 0.04, `${place.y}`)
  }
})

test("a portrait of another picture, and one of a single shade, tell no place", async () => {
  const art = await imageOf(artwork(1280, 786, 7))
  assert.equal(facePlace(art, await imageOf(portraitOf(artwork(1280, 786, 99), 230, 40, 290))), null)
  assert.equal(facePlace(art, await imageOf(createCanvas(278, 436))), null)
})
