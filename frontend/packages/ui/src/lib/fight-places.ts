// Where on the 5v5 battlefield a teamfight happens, as Admin records it and Stream tells it: no React and no DOM, so it
// runs under `node --test`.
import type { Glyph, MapContent, Side } from "./battle-map"

/**
 * A place of the 5v5 battlefield: an area or a lane of its map, by the code the map keeps for good (battlefield map,
 * rev 3). Shapes are percent of the map, x right and y down, blue base bottom left; they only draw the small map of a
 * fight, so a later change of the map's terrain does not move them.
 */
export type FightPlace = {
  code: string
  /** Its name in Vietnamese, the game's own. */
  name: string
  /** Its name in English, as the game's English broadcasts call the lanes and monsters. */
  en: string
  /** Its name among the places of its side of the map, where the side already says the rest. */
  short: string
  /** An area is filled, a lane is a line. */
  kind: "area" | "lane"
  shape: string
  /** The map object whose game icon stands for it: the monster of a den or a buff camp, a tower, the base. */
  icon: { object: string; glyph: Glyph } | "river"
  /** The team a jungle or a base belongs to. */
  side?: Side
}

export const FIGHT_PLACES: readonly FightPlace[] = [
  {
    code: "hang-rong",
    name: "Hang Rồng",
    en: "Abyssal Dragon pit",
    short: "Hang Rồng",
    icon: { object: "rong", glyph: "DRAGON" },
    kind: "area",
    shape: "M74.1 71.9L70.6 78L63.6 78L60.1 71.9L63.6 65.8L70.6 65.8Z",
  },
  {
    code: "hang-caesar",
    name: "Hang Caesar",
    en: "Dark Slayer pit",
    short: "Hang Caesar",
    icon: { object: "caesar", glyph: "CAESAR" },
    kind: "area",
    shape: "M39.9 28.1L36.4 34.2L29.4 34.2L25.9 28.1L29.4 22L36.4 22Z",
  },
  {
    code: "song",
    name: "Sông",
    en: "River",
    short: "Sông",
    icon: "river",
    kind: "area",
    shape: "M4 12L12 4L96 88L88 96Z",
  },
  {
    code: "duong-giua",
    name: "Đường giữa",
    en: "Mid lane",
    short: "Đường giữa",
    icon: { object: "tru-ngoai", glyph: "TOWER" },
    kind: "lane",
    shape: "M12 88L88 12",
  },
  {
    code: "duong-rong",
    name: "Đường Rồng",
    en: "Abyssal Dragon lane",
    short: "Đường Rồng",
    icon: { object: "tru-ngoai", glyph: "TOWER" },
    kind: "lane",
    shape: "M12 96.5L82.5 96.5L86.1 96L89.5 94.6L92.4 92.4L94.6 89.5L96 86.1L96.5 82.5L96.5 12",
  },
  {
    code: "duong-caesar",
    name: "Đường Caesar",
    en: "Dark Slayer lane",
    short: "Đường Caesar",
    icon: { object: "tru-ngoai", glyph: "TOWER" },
    kind: "lane",
    shape: "M3.5 88L3.5 17.5L4 13.9L5.4 10.5L7.6 7.6L10.5 5.4L13.9 4L17.5 3.5L88 3.5",
  },
  {
    code: "rung-xanh-rong",
    name: "Rừng xanh phía Rồng",
    en: "Blue jungle, Dragon side",
    short: "Rừng xanh",
    icon: { object: "khong-lo-luc-si", glyph: "GIANT" },
    side: "BLUE",
    kind: "area",
    shape: "M33 73L49 57L85 93L33 93Z",
  },
  {
    code: "rung-xanh-caesar",
    name: "Rừng xanh phía Caesar",
    en: "Blue jungle, Slayer side",
    short: "Rừng xanh",
    icon: { object: "khong-lo-thuat-si", glyph: "GIANT" },
    side: "BLUE",
    kind: "area",
    shape: "M7 15L43 51L27 67L7 67Z",
  },
  {
    code: "rung-do-rong",
    name: "Rừng đỏ phía Rồng",
    en: "Red jungle, Dragon side",
    short: "Rừng đỏ",
    icon: { object: "khong-lo-thuat-si", glyph: "GIANT" },
    side: "RED",
    kind: "area",
    shape: "M93 85L57 49L73 33L93 33Z",
  },
  {
    code: "rung-do-caesar",
    name: "Rừng đỏ phía Caesar",
    en: "Red jungle, Slayer side",
    short: "Rừng đỏ",
    icon: { object: "khong-lo-luc-si", glyph: "GIANT" },
    side: "RED",
    kind: "area",
    shape: "M67 27L51 43L15 7L67 7Z",
  },
  {
    code: "nha-xanh",
    name: "Nhà xanh",
    en: "Blue base",
    short: "Nhà xanh",
    icon: { object: "nha-chinh", glyph: "BASE" },
    side: "BLUE",
    kind: "area",
    shape: "M0 68L12 70L22 80L30 88L32 100L0 100Z",
  },
  {
    code: "nha-do",
    name: "Nhà đỏ",
    en: "Red base",
    short: "Nhà đỏ",
    icon: { object: "nha-chinh", glyph: "BASE" },
    side: "RED",
    kind: "area",
    shape: "M100 32L88 30L78 20L70 12L68 0L100 0Z",
  },
]

const BY_CODE = new Map(FIGHT_PLACES.map((place) => [place.code, place]))

export const fightPlace = (code?: string | null): FightPlace | null => (code ? (BY_CODE.get(code) ?? null) : null)

/** The Vietnamese name of a place, or its code when the map has none by it (a place of a later map). */
export const placeName = (code?: string | null) => (code ? (BY_CODE.get(code)?.name ?? code) : null)

/** The address of the game icon of the map object that stands for each fight place, by its code, where the map has one. */
export function placeIcons(
  content: Pick<MapContent, "objects">,
  images: Readonly<Record<string, { url: string } | undefined>>,
): Partial<Record<string, string>> {
  const icons: Partial<Record<string, string>> = {}
  for (const place of FIGHT_PLACES) {
    if (place.icon === "river") continue
    const { object } = place.icon
    const asset = content.objects.find((entry) => entry.code === object)?.iconAssetId
    const url = asset ? images[asset]?.url : undefined
    if (url) icons[place.code] = url
  }
  return icons
}
