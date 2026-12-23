import type { MapContent } from "@aov/ui/lib/battle-map"
import { WIKI_API_ROOT } from "../../../../lib/wiki-api"
import type { ReliefRenderer } from "./gl-kit"

/** How the board draws the map: the game's own pictures over the relief, a model of our own, or the flat drawing. */
export type MapLook = "photo" | "model" | "flat"

/** The looks a map can be drawn in, the best first. */
export function looksOf(content: MapContent): MapLook[] {
  const looks: MapLook[] = []
  if (content.terrain?.length) looks.push("model")
  if (content.relief?.pictures[0]?.assetId) looks.push("photo")
  return looks.length ? looks : ["flat"]
}

/** The widest a relief picture is kept: a phone's board is small and its memory short, and 4096 is the most every device takes. */
const widest = () => (window.matchMedia("(pointer: coarse)").matches ? 3072 : 4096)

/** The pictures of a relief come through the Wiki's own API: a canvas may not read them from the picture host. */
async function readPicture(code: string, assetId: string, signal: AbortSignal) {
  const response = await fetch(
    `${WIKI_API_ROOT}/game-modes/${encodeURIComponent(code)}/map/relief-pictures/${encodeURIComponent(assetId)}`,
    { signal },
  )
  if (!response.ok) throw new Error(`Relief picture ${response.status}`)
  const picture = await createImageBitmap(await response.blob())
  const resizeWidth = widest()
  return picture.width > resizeWidth
    ? createImageBitmap(picture, { resizeWidth, resizeQuality: "high" }).finally(() => picture.close())
    : picture
}

/** Loads what a look needs and sets it up on the canvas; null when this browser cannot draw it. */
export async function loadRelief(
  look: MapLook,
  canvas: HTMLCanvasElement,
  code: string,
  content: MapContent,
  signal: AbortSignal,
): Promise<ReliefRenderer | null> {
  if (look === "photo" && content.relief) {
    const { relief } = content
    const [{ createPhotoRenderer }, { buildGround, readHeights }, ...pictures] = await Promise.all([
      import("./photo-gl"),
      import("./relief-ground"),
      ...relief.pictures.slice(0, 2).flatMap(({ assetId }) => (assetId ? [readPicture(code, assetId, signal)] : [])),
    ])
    const heights = readHeights(relief)
    if (!heights || signal.aborted) return null
    return createPhotoRenderer(canvas, relief, buildGround(heights, relief.pictures[0]!.camera), pictures)
  }
  if (look === "model") {
    const [{ createModelRenderer }, model] = await Promise.all([
      import("./model/model-gl"),
      import("./model/load-model").then(({ loadModel }) => loadModel(content, signal)),
    ])
    return model && !signal.aborted ? createModelRenderer(canvas, content, model) : null
  }
  return null
}
