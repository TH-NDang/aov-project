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

/** The foot of a painted building in the heights of a relief, in percent of the map. */
const FEET: Partial<Record<string, number>> = { TOWER: 1.3, BASE: 3.6 }

/** The ground of the game without what stands on it; null when the map has no such pictures. */
async function readBare(code: string, content: MapContent, signal: AbortSignal) {
  const { relief } = content
  const ids = relief?.pictures.slice(0, 2).flatMap(({ bareAssetId }) => bareAssetId ?? []) ?? []
  if (!relief || !ids.length || ids.length < Math.min(2, relief.pictures.length)) return null
  const [{ buildGround, levelled, readHeights }, ...pictures] = await Promise.all([
    import("./relief-ground"),
    ...ids.map((id) => readPicture(code, id, signal)),
  ])
  const painted = readHeights(relief)
  if (!painted) return null
  const feet = content.objects.flatMap(({ glyph, positions }) => {
    const wide = FEET[glyph ?? ""]
    return wide ? positions.map(({ x, y }) => ({ x, y, wide })) : []
  })
  const heights = levelled(painted, feet)
  return { relief, heights, ground: buildGround(heights, relief.pictures[0]!.camera), pictures }
}

const loadSoldiers = () => import("./model/soldiers").then(({ buildSoldiers }) => buildSoldiers())

/**
 * Loads what a look needs and sets it up on the canvas; null when this browser cannot draw it. `changed` hears that a
 * picture which was still on its way has come, so the board draws again.
 */
export async function loadRelief(
  look: MapLook,
  canvas: HTMLCanvasElement,
  code: string,
  content: MapContent,
  signal: AbortSignal,
  changed: () => void,
): Promise<ReliefRenderer | null> {
  if (look === "photo" && content.relief) {
    const { relief } = content
    const [{ createPhotoRenderer }, soldiers, { buildGround, readHeights }, ...pictures] = await Promise.all([
      import("./photo-gl"),
      loadSoldiers(),
      import("./relief-ground"),
      ...relief.pictures.slice(0, 2).flatMap(({ assetId }) => (assetId ? [readPicture(code, assetId, signal)] : [])),
    ])
    const heights = readHeights(relief)
    if (!heights || signal.aborted) return null
    const ground = buildGround(heights, relief.pictures[0]!.camera)
    const readFigure = (assetId: string) => readPicture(code, assetId, signal)
    return createPhotoRenderer(canvas, content, relief, heights, ground, pictures, soldiers, readFigure, changed)
  }
  if (look === "model") {
    const [{ createModelRenderer }, soldiers, { loadModel }, bare] = await Promise.all([
      import("./model/model-gl"),
      loadSoldiers(),
      import("./model/load-model"),
      readBare(code, content, signal).catch(() => null),
    ])
    const model = await loadModel(content, bare?.heights ?? null, signal)
    return model && !signal.aborted ? createModelRenderer(canvas, content, model, soldiers, bare) : null
  }
  return null
}
