import type { LandCode } from "../../../lib/team-influence.ts"
import { AROUND, BORDERS, DIVIDED, MAP_HEIGHT, MAP_WIDTH } from "./lands-data.ts"

/** A closed line: x and y of each point in turn, in map units, y growing to the south. */
export type Ring = readonly number[]

const DIGITS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
const VALUES = new Map([...DIGITS].map((digit, value) => [digit, value]))

/** Reads a line as scripts/team-map-lands.mjs writes it: steps from point to point, five bits to a letter. */
function unpack(text: string): number[] {
  const points: number[] = []
  const at = [0, 0]
  let [value, shift, axis] = [0, 1, 0]
  for (const digit of text) {
    const group = VALUES.get(digit)!
    value += (group % 32) * shift
    shift *= 32
    if (group >= 32) continue
    at[axis]! += value % 2 ? -(value - 1) / 2 : value / 2
    points.push(at[axis]!)
    axis = 1 - axis
    ;[value, shift] = [0, 1]
  }
  return points
}

export const MAP_SIZE = { width: MAP_WIDTH, height: MAP_HEIGHT }
export const LANDS: Record<LandCode, Ring[]> = {
  VN: DIVIDED.VN.map(unpack),
  TH: DIVIDED.TH.map(unpack),
  TW: DIVIDED.TW.map(unpack),
  ID: DIVIDED.ID.map(unpack),
}
export const NEIGHBOURS: Ring[] = AROUND.map(unpack)
export const NEIGHBOUR_BORDERS: Ring[] = BORDERS.map(unpack)

/** The west and north edges of the map and its units to a degree, those of scripts/team-map-lands.mjs. */
const WEST = 78
const NORTH = 44
const SCALE = 200
const mercator = (latitude: number) => (180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (latitude * Math.PI) / 360))

/** Where a place on the earth stands on the map. */
export const mapPoint = (longitude: number, latitude: number): [number, number] => [
  (longitude - WEST) * SCALE,
  (mercator(NORTH) - mercator(latitude)) * SCALE,
]

/**
 * The two archipelagos of Vietnam in the East Sea, too small for the outlines: the law asks every map shown in Vietnam
 * to name them. No team owns them. `label` is where the name begins.
 */
export const ARCHIPELAGOS = [
  {
    name: ["Quần đảo Hoàng Sa", "Hoang Sa Islands"],
    label: mapPoint(110.9, 15.2),
    islands: [
      [111.6, 16.53],
      [111.71, 16.45],
      [111.77, 16.05],
      [111.2, 15.78],
      [112.27, 16.98],
      [112.33, 16.83],
      [112.73, 16.66],
    ].map(([longitude, latitude]) => mapPoint(longitude!, latitude!)),
  },
  {
    name: ["Quần đảo Trường Sa", "Truong Sa Islands"],
    label: mapPoint(111.6, 7.2),
    islands: [
      [111.92, 8.64],
      [112.25, 8.86],
      [112.35, 8.93],
      [112.92, 7.89],
      [113.3, 8.18],
      [113.69, 8.97],
      [113.98, 8.81],
      [114.33, 9.89],
      [114.6, 9.9],
      [114.37, 10.18],
      [114.37, 10.38],
      [114.48, 10.38],
      [114.42, 10.67],
      [114.28, 11.05],
      [114.33, 11.43],
      [115.02, 11.08],
      [115.8, 10.73],
    ].map(([longitude, latitude]) => mapPoint(longitude!, latitude!)),
  },
] as const
