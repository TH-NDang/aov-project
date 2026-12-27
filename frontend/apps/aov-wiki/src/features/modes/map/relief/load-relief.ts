import type { MapContent } from "@aov/ui/lib/battle-map"
import { WIKI_API_ROOT } from "../../../../lib/wiki-api"
import type { ReliefRenderer } from "./gl-kit"
import { counted, tally, type Tell } from "./load-progress"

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
async function readPicture(code: string, assetId: string, signal: AbortSignal, tell?: Tell) {
  const response = await fetch(
    `${WIKI_API_ROOT}/game-modes/${encodeURIComponent(code)}/map/relief-pictures/${encodeURIComponent(assetId)}`,
    { signal },
  )
  if (!response.ok) throw new Error(`Relief picture ${response.status}`)
  const picture = await createImageBitmap(await (tell ? counted(response, tell) : response).blob())
  const resizeWidth = widest()
  return picture.width > resizeWidth
    ? createImageBitmap(picture, { resizeWidth, resizeQuality: "high" }).finally(() => picture.close())
    : picture
}

/** The foot of a painted building in the heights of a relief, in percent of the map. */
const FEET: Partial<Record<string, number>> = { TOWER: 1.3, BASE: 3.6 }

/** The pictures of the ground without what stands on it; none when the map lacks one of them. */
function bareOf({ relief }: MapContent) {
  const pictures = relief?.pictures.slice(0, 2) ?? []
  const ids = pictures.flatMap(({ bareAssetId }) => bareAssetId ?? [])
  return ids.length === pictures.length ? ids : []
}

/** The ground those pictures lie on; null when there is none. */
async function readLand({ relief, objects }: MapContent) {
  if (!relief) return null
  const { buildGround, levelled, readHeights } = await loadGround()
  const painted = readHeights(relief)
  if (!painted) return null
  const feet = objects.flatMap(({ glyph, positions }) => {
    const wide = FEET[glyph ?? ""]
    return wide ? positions.map(({ x, y }) => ({ x, y, wide })) : []
  })
  const heights = levelled(painted, feet)
  return { relief, heights, ground: buildGround(heights, relief.pictures[0]!.camera) }
}

const loadGround = () => import("./relief-ground")
const loadSoldiers = () => import("./model/soldiers").then(({ buildSoldiers }) => buildSoldiers())
const loadBuilder = () => import("./model/load-model")
const loadDrawing = () => import("./model/model-gl")

/** Asks for the code of the model ahead, while the map itself is still on its way. */
export function askRelief() {
  for (const load of [loadGround, loadBuilder, loadDrawing, () => import("./model/soldiers")])
    void load().catch(() => undefined)
}

/** What the parts of a look weigh in the wait for it: its code, then each picture, then the model being built. */
const WEIGHTS = { code: 1, picture: 4, model: 3 }

/**
 * Loads what a look needs and sets it up on the canvas; null when this browser cannot draw it. `changed` hears that a
 * picture which was still on its way has come, so the board draws again, and `tell` how much of the wait is over.
 */
export async function loadRelief(
  look: MapLook,
  canvas: HTMLCanvasElement,
  code: string,
  content: MapContent,
  signal: AbortSignal,
  changed: () => void,
  tell: Tell,
): Promise<ReliefRenderer | null> {
  if (look === "photo" && content.relief) {
    const { relief } = content
    const ids = relief.pictures.slice(0, 2).flatMap(({ assetId }) => assetId ?? [])
    const [coded, ...parts] = tally([WEIGHTS.code, ...ids.map(() => WEIGHTS.picture)], tell)
    const [{ createPhotoRenderer }, soldiers, { buildGround, readHeights }, ...pictures] = await Promise.all([
      import("./photo-gl").finally(() => coded!(1)),
      loadSoldiers(),
      loadGround(),
      ...ids.map((id, index) => readPicture(code, id, signal, parts[index])),
    ])
    const heights = readHeights(relief)
    if (!heights || signal.aborted) return null
    const ground = buildGround(heights, relief.pictures[0]!.camera)
    const readFigure = (assetId: string) => readPicture(code, assetId, signal)
    return createPhotoRenderer(canvas, content, relief, heights, ground, pictures, soldiers, readFigure, changed)
  }
  if (look === "model") {
    const ids = bareOf(content)
    const weights = [WEIGHTS.code, WEIGHTS.model, ...ids.map(() => WEIGHTS.picture)]
    const [coded, built, ...parts] = tally(weights, tell)
    const landed = ids.length ? readLand(content).catch(() => null) : null
    // The model is built while the pictures are still on their way: it needs only the heights they lie on.
    const [{ createModelRenderer }, soldiers, { loadModel }, land, pictures, model] = await Promise.all([
      loadDrawing().finally(() => coded!(1)),
      loadSoldiers(),
      loadBuilder(),
      landed,
      Promise.all(ids.map((id, index) => readPicture(code, id, signal, parts[index]))).catch(() => null),
      Promise.all([loadBuilder(), landed])
        .then(([{ loadModel }, ground]) => loadModel(content, ground?.heights ?? null, signal))
        .finally(() => built!(1)),
    ])
    const bare = land && pictures ? { ...land, pictures } : null
    // Without its pictures the ground is one of our own, which the model then has to have.
    const whole = land && !bare ? await loadModel(content, null, signal) : model
    return whole && !signal.aborted ? createModelRenderer(canvas, content, whole, soldiers, bare) : null
  }
  return null
}
