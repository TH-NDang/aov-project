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
}

/** Creatures stand a little larger than in the game, so they can still be told apart on the whole map. */
export const CREATURE = 1.25

const STAGE: Record<string, (red: boolean) => Cast[]> = {
  "tru-trong": (red) => [{ figure: red ? "redTower" : "blueTower" }],
  "tru-giua": (red) => [{ figure: red ? "redTower" : "blueTower" }],
  "tru-ngoai": (red) => [{ figure: red ? "redTower" : "blueTower" }],
  "nha-chinh": (red) => [{ figure: red ? "redBase" : "blueBase" }],
  "te-dan": (red) => [{ figure: red ? "redAltar" : "blueAltar", turn: red ? 180 : 0 }],
  caesar: () => [{ figure: "caesar", size: 1.15, turn: 24 }],
  rong: () => [{ figure: "dragon", size: 1.2, turn: -14 }],
  "khong-lo-thuat-si": (red) => [
    { figure: "blueNest", turn: red ? 180 : 0 },
    { figure: "blueGiant", turn: red ? -150 : 20 },
  ],
  "khong-lo-luc-si": (red) => [
    { figure: "redNest", turn: red ? 180 : 0 },
    { figure: "redGiant", turn: red ? 160 : -20 },
  ],
  "khi-ba-tieu": () => [{ figure: "monkey", size: CREATURE }],
  "tho-nhay-nhot": () => [{ figure: "rabbit", size: CREATURE, turn: 15 }],
  "ech-xanh": () => [{ figure: "frog", size: CREATURE, turn: -20 }],
  "than-lan-da-quang": () => [{ figure: "lizard", size: CREATURE, turn: 18 }],
  "cua-ky-cuc": () => [{ figure: "crab", size: CREATURE, turn: 25 }],
  "linh-quy": () => [{ figure: "shaggy", size: CREATURE, turn: -25 }],
  "bo-anh-sang": () => [{ figure: "firefly", size: CREATURE, turn: -10 }],
  "rong-tieu-lam": () => [{ figure: "hatchling", size: CREATURE }],
  "cong-dich-chuyen": () => [{ figure: "gate", size: 1.2, turn: -45 }],
  "mat-tinh-linh": () => [{ figure: "spiritEye", size: CREATURE }],
  "goi-mau": () => [{ figure: "heal", size: CREATURE }],
}

/** A figure for an object this code does not know by its name, so a new monster or a moved map still shows something. */
const BY_GLYPH: Record<string, (red: boolean) => Cast[]> = {
  TOWER: (red) => [{ figure: red ? "redTower" : "blueTower" }],
  BASE: (red) => [{ figure: red ? "redBase" : "blueBase" }],
  ALTAR: (red) => [{ figure: red ? "redAltar" : "blueAltar" }],
  EYE: () => [{ figure: "spiritEye", size: CREATURE }],
  HEAL: () => [{ figure: "heal", size: CREATURE }],
  PORTAL: () => [{ figure: "gate", size: 1.2 }],
}

export function castOf(object: Pick<MapObject, "code" | "glyph">, red: boolean): Cast[] {
  return STAGE[object.code]?.(red) ?? (object.glyph && BY_GLYPH[object.glyph]?.(red)) ?? []
}

/** Whether the model shows the object itself, so the board needs no icon to say what stands there. */
export const isModelled = (object: Pick<MapObject, "code" | "glyph">) =>
  object.glyph === "BUSH" || castOf(object, false).length > 0
