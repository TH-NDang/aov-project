// Which figure stands for which object of the map. Kept apart from the figures themselves, so the page can ask whether
// an object has one without loading them.

import { refOf, type MapContent, type MapObject } from "@aov/ui/lib/battle-map"
import type { BUILDINGS } from "./buildings.ts"
import type { CREATURES } from "./creatures.ts"

export type Figure = keyof typeof BUILDINGS | keyof typeof CREATURES

/** A figure for an object of the map: which one, how large, and turned how far from facing the reader. */
export interface Cast {
  figure: Figure
  size?: number
  turn?: number
  /**
   * It never moves and lies low, so a picture of the bare ground shows it well enough. A name says what of it still
   * stands over the picture.
   */
  painted?: true | Figure
  /** One of its three sides faces down its lane, towards the other base. */
  down?: "lane"
}

/** Which way the lane runs from a building of the red side towards the blue base, in degrees round its foot. */
export const laneFrom = (x: number, y: number) => (x > 92 ? 90 : y < 8 ? 180 : 135)

/** A giant of the jungle in its nest, turned as on the side of the map its camp lies in. */
const inNest = (nest: Figure, giant: Figure, turns: { blue: number; red: number }, size: number) => (red: boolean) => [
  { figure: nest, turn: red ? 180 : 0, painted: true as const },
  { figure: giant, turn: red ? turns.red : turns.blue, size },
]
const ICE = { blue: 58, red: -55 }
const FIRE = { blue: 40, red: -138 }

/**
 * The monsters of a camp are turned as the game's own close shots show them. The two halves of the map mirror each other,
 * but their monsters do not: each side has an angle of its own.
 */
const STAGE: Record<string, (red: boolean) => Cast[]> = {
  "tru-trong": (red) => [red ? { figure: "redTower", down: "lane", size: 1.08 } : { figure: "blueTower" }],
  "tru-giua": (red) => [red ? { figure: "redTower", down: "lane", size: 1.08 } : { figure: "blueTower" }],
  "tru-ngoai": (red) => [red ? { figure: "redTower", down: "lane", size: 1.08 } : { figure: "blueTower" }],
  "nha-chinh": (red) => [{ figure: red ? "redBase" : "blueBase", size: 0.88 }],
  "te-dan": (red) => [{ figure: red ? "redAltar" : "blueAltar", turn: red ? 180 : 0, painted: true }],

  "khong-lo-thuat-si": inNest("blueNest", "blueGiant", ICE, 0.8),
  "khong-lo-thuat-si-cuong-hoa": inNest("blueNest", "lateBlueGiant", ICE, 0.8),
  "khong-lo-luc-si": inNest("redNest", "redGiant", FIRE, 0.86),
  "khong-lo-luc-si-cuong-hoa": inNest("redNest", "lateRedGiant", FIRE, 0.86),
  "khi-ba-tieu": (red) => [{ figure: "monkey", size: 0.62, turn: red ? -38 : 95 }],
  "tho-nhay-nhot": (red) => [{ figure: "rabbit", size: 0.7, turn: red ? 146 : -42 }],
  "ech-xanh": (red) => [{ figure: "frog", size: 0.8, turn: red ? -80 : 76 }],
  "than-lan-da-quang": (red) => [{ figure: "lizard", size: 0.66, turn: red ? 171 : -43 }],
  "cua-ky-cuc": (red) => [{ figure: "crab", size: 0.62, turn: red ? 42 : -64 }],
  "linh-quy": (red) => [{ figure: "plated", size: 0.8, turn: red ? -93 : 52 }],
  "bo-anh-sang": (red) => [{ figure: "firefly", size: 0.62, turn: red ? -110 : 70 }],
  "rong-tieu-lam": () => [{ figure: "hatchling", painted: true }],
  "linh-vu-thu": () => [{ figure: "cub", size: 0.8, turn: -40 }],
  "cong-dich-chuyen": () => [{ figure: "gate", size: 0.94, turn: -16 }],
  "mat-tinh-linh": () => [{ figure: "spiritEye", painted: "spiritLight" }],
  "goi-mau": () => [{ figure: "heal", painted: "healLight" }],
}

/** The big monsters that share a pit through the match, each with a figure of its own. */
const GIANTS: Record<string, Cast> = {
  caesar: { figure: "caesar", turn: 30 },
  "caesar-hac-am": { figure: "darkCaesar", turn: 45, size: 0.92 },
  rong: { figure: "dragon", size: 1.12, turn: -122 },
  "rong-anh-sang": { figure: "lightDragon", size: 1.12, turn: -122 },
  "caesar-bao-chua": { figure: "tyrantCaesar", turn: 48, size: 0.95 },
  "rong-bao-chua": { figure: "tyrantDragon", turn: 30 },
  "king-kong": { figure: "kong", turn: 30 },
}
const GIANT_BY_GLYPH: Partial<Record<string, Cast>> = {
  CAESAR: GIANTS.caesar,
  DRAGON: GIANTS.rong,
  KONG: GIANTS["king-kong"],
  BOSS: GIANTS["caesar-bao-chua"],
}

/** The figure of a form a camp of one side changes to, kept beside those of the pits. */
export const lateKey = (code: string, side?: string | null) => (side === "RED" ? `${code}.red` : code)

export const giantOf = (object: Pick<MapObject, "code" | "glyph">): Cast | null =>
  GIANTS[object.code] ?? GIANT_BY_GLYPH[object.glyph ?? ""] ?? null

/** A figure for an object this code does not know by its name, so a new monster or a moved map still shows something. */
const BY_GLYPH: Record<string, (red: boolean) => Cast[]> = {
  TOWER: (red) => [red ? { figure: "redTower", down: "lane", size: 1.08 } : { figure: "blueTower" }],
  BASE: (red) => [{ figure: red ? "redBase" : "blueBase" }],
  ALTAR: (red) => [{ figure: red ? "redAltar" : "blueAltar", painted: true }],
  EYE: () => [{ figure: "spiritEye", painted: "spiritLight" }],
  HEAL: () => [{ figure: "heal", painted: "healLight" }],
  PORTAL: () => [{ figure: "gate", size: 0.94 }],
}

export function castOf(object: Pick<MapObject, "code" | "glyph">, red: boolean): Cast[] {
  return STAGE[object.code]?.(red) ?? (object.glyph && BY_GLYPH[object.glyph]?.(red)) ?? []
}

/**
 * The place that stands for every bush of the map: the reader turns them off as one, so how much is left of it is how
 * much is left of them all.
 */
export function bushPlace({ objects }: Pick<MapContent, "objects">): string | null {
  const bush = objects.find(({ glyph }) => glyph === "BUSH")
  return bush?.positions[0] ? refOf(bush.code, bush.positions[0].key) : null
}

/** Whether the model shows the object itself, so the board needs no icon to say what stands there. */
export const isModelled = (object: Pick<MapObject, "code" | "glyph">) =>
  object.glyph === "BUSH" || giantOf(object) !== null || castOf(object, false).length > 0
