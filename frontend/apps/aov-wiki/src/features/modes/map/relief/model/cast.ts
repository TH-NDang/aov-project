// Which figure stands for which object of the map. Kept apart from the figures themselves, so the page can ask whether
// an object has one without loading them.

import type { MapObject } from "@aov/ui/lib/battle-map"
import type { BUILDINGS } from "./buildings.ts"
import type { CREATURES } from "./creatures.ts"

export type Figure = keyof typeof BUILDINGS | keyof typeof CREATURES

/** A figure for an object of the map: which one, how large, and turned how far from facing the reader. */
export interface Cast {
  figure: Figure
  size?: number
  turn?: number
  /** It never moves and lies low, so a picture of the bare ground shows it well enough. */
  painted?: boolean
}

const STAGE: Record<string, (red: boolean) => Cast[]> = {
  "tru-trong": (red) => [{ figure: red ? "redTower" : "blueTower" }],
  "tru-giua": (red) => [{ figure: red ? "redTower" : "blueTower" }],
  "tru-ngoai": (red) => [{ figure: red ? "redTower" : "blueTower" }],
  "nha-chinh": (red) => [{ figure: red ? "redBase" : "blueBase", size: 0.88 }],
  "te-dan": (red) => [{ figure: red ? "redAltar" : "blueAltar", turn: red ? 180 : 0, painted: true }],

  "khong-lo-thuat-si": (red) => [
    { figure: "blueNest", turn: red ? 180 : 0, painted: true },
    { figure: "blueGiant", turn: red ? -150 : 20, size: 0.68 },
  ],
  "khong-lo-luc-si": (red) => [
    { figure: "redNest", turn: red ? 180 : 0, painted: true },
    { figure: "redGiant", turn: red ? 160 : -20, size: 0.72 },
  ],
  "khi-ba-tieu": () => [{ figure: "monkey", size: 0.62 }],
  "tho-nhay-nhot": () => [{ figure: "rabbit", size: 0.55, turn: 15 }],
  "ech-xanh": () => [{ figure: "frog", size: 0.7, turn: -20 }],
  "than-lan-da-quang": () => [{ figure: "lizard", size: 0.62, turn: 18 }],
  "cua-ky-cuc": () => [{ figure: "crab", size: 0.62, turn: 25 }],
  "linh-quy": () => [{ figure: "shaggy", size: 0.78, turn: -25 }],
  "bo-anh-sang": () => [{ figure: "firefly", size: 0.62, turn: -10 }],
  "rong-tieu-lam": () => [{ figure: "hatchling", painted: true }],
  "cong-dich-chuyen": () => [{ figure: "gate", size: 1.2, turn: -45, painted: true }],
  "mat-tinh-linh": () => [{ figure: "spiritEye" }],
  "goi-mau": () => [{ figure: "heal" }],
}

const CAESAR: Cast = { figure: "caesar", turn: 30 }
const DRAGON: Cast = { figure: "dragon", size: 1.12, turn: -122 }

/** The big monsters that share a pit through the match, each with a figure of its own. */
const GIANTS: Record<string, Cast> = {
  caesar: CAESAR,
  "caesar-hac-am": CAESAR,
  rong: DRAGON,
  "rong-anh-sang": DRAGON,
  "caesar-bao-chua": CAESAR,
  "rong-bao-chua": DRAGON,
  "king-kong": { figure: "redGiant", size: 1.6 },
}
const GIANT_BY_GLYPH: Partial<Record<string, Cast>> = { CAESAR, DRAGON, BOSS: CAESAR }

export const giantOf = (object: Pick<MapObject, "code" | "glyph">): Cast | null =>
  GIANTS[object.code] ?? GIANT_BY_GLYPH[object.glyph ?? ""] ?? null

/** A figure for an object this code does not know by its name, so a new monster or a moved map still shows something. */
const BY_GLYPH: Record<string, (red: boolean) => Cast[]> = {
  TOWER: (red) => [{ figure: red ? "redTower" : "blueTower" }],
  BASE: (red) => [{ figure: red ? "redBase" : "blueBase" }],
  ALTAR: (red) => [{ figure: red ? "redAltar" : "blueAltar", painted: true }],
  EYE: () => [{ figure: "spiritEye" }],
  HEAL: () => [{ figure: "heal" }],
  PORTAL: () => [{ figure: "gate", size: 1.2, painted: true }],
}

export function castOf(object: Pick<MapObject, "code" | "glyph">, red: boolean): Cast[] {
  return STAGE[object.code]?.(red) ?? (object.glyph && BY_GLYPH[object.glyph]?.(red)) ?? []
}

/** Whether the model shows the object itself, so the board needs no icon to say what stands there. */
export const isModelled = (object: Pick<MapObject, "code" | "glyph">) =>
  object.glyph === "BUSH" || giantOf(object) !== null || castOf(object, false).length > 0
