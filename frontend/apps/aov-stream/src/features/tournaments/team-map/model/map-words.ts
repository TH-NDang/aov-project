import { mapPoint } from "./lands.ts"

/** Where the names of the divided countries stand: in the sea beside each, running away from its coast. */
export const LAND_WORDS = {
  VN: { at: mapPoint(109.9, 12.4), side: "right" },
  TH: { at: mapPoint(98, 10.6), side: "left" },
  TW: { at: mapPoint(122.1, 23.9), side: "right" },
  ID: { at: mapPoint(105.2, -9.3), side: "middle" },
} as const

/** The neighbours that have a name on the map, by country code. */
export const NEIGHBOUR_WORDS: readonly (readonly [string, readonly [number, number]])[] = [
  ["LA", mapPoint(102.9, 19.6)],
  ["KH", mapPoint(104.9, 12.7)],
  ["MM", mapPoint(96, 21.5)],
  ["MY", mapPoint(102.2, 4.1)],
  ["PH", mapPoint(121.2, 16.4)],
  ["CN", mapPoint(109.5, 27)],
  ["IN", mapPoint(81.5, 22)],
  ["BD", mapPoint(90, 24)],
  ["LK", mapPoint(80.7, 7.4)],
  ["JP", mapPoint(138, 36)],
  ["KR", mapPoint(127.9, 36.4)],
  ["AU", mapPoint(133, -22)],
  ["PG", mapPoint(144, -6.4)],
]

/** The sea between them, by the name it has in Vietnam. */
export const SEA_WORDS = [{ name: ["Biển Đông", "East Sea"], at: mapPoint(116.6, 13.4) }] as const
