import {
  CATEGORY_NAMES,
  familyOf,
  heads,
  isRandom,
  PATROL,
  refOf,
  resolveRef,
  terrainOf,
  type MapContent,
  type MapObject,
  type Marker,
  type Resolved,
  type Side,
  type TempoMoment,
} from "@aov/ui/lib/battle-map"
import { SIDES } from "@aov/ui/lib/map-sight"

export type Named = readonly [vi: string, en: string]

/** What the board calls monsters of which the game picks one, in a pit and on their way. */
export const RANDOM_BOSS: Named = ["Boss ngẫu nhiên", "Random boss"]
export const PATROL_BOSS: Named = ["Boss đi tuần", "Boss on patrol"]
/** The ground a tower or a base shoots at. */
export const TOWER_RANGE: Named = ["Vùng trụ bắn", "Tower range"]
/** What a press does to a soldier, to a standing tower and to a fallen one, for a pointer that rests on them. */
export const PRESSES: Record<"soldier" | "tower" | "ruin", Named> = {
  soldier: ["Bấm để hạ lính", "Press to kill it"],
  tower: ["Bấm để phá trụ", "Press to break it"],
  ruin: ["Bấm để dựng lại trụ", "Press to raise it again"],
}

/** The places a random monster may come to as one phrase, joined by `or`: "Caesar pit or Dragon pit". */
export const eitherPlace = ({ positions }: MapObject, or: string) =>
  positions
    .flatMap(({ label }) => label ?? [])
    .map((label, index) => (index ? label.charAt(0).toLowerCase() + label.slice(1) : label))
    .join(` ${or} `)

/** A time of the match in words: "minute 15". */
export function minuteName(seconds: number): Named {
  const [minute, second] = [Math.floor(seconds / 60), Math.floor(seconds % 60)]
  if (!second) return [`Phút ${minute}`, `Minute ${minute}`]
  if (!minute) return [`Giây ${second}`, `Second ${second}`]
  return [`Phút ${minute} giây ${second}`, `Minute ${minute}, second ${second}`]
}

/** The same as a whole phrase, so nobody takes "15:00" on the clock for an hour of the day. */
export function momentName(seconds: number): Named {
  if (seconds < 1) return ["Lúc trận bắt đầu", "As the match starts"]
  const [minute, second] = [Math.floor(seconds / 60), Math.floor(seconds % 60)]
  // Written out rather than built from `minuteName`: a phrase inside another one cannot be found in a phrasebook.
  if (!second) return [`Phút ${minute} của trận`, `Minute ${minute} of the match`]
  if (!minute) return [`Giây ${second} của trận`, `Second ${second} of the match`]
  return [`Phút ${minute} giây ${second} của trận`, `Minute ${minute}, second ${second} of the match`]
}

/** The name of what a reference leads to. */
export const nameOf = (chosen: Resolved): Named => {
  if (chosen.kind === "object" && chosen.patrol) return PATROL_BOSS
  const { name } = chosen.kind === "object" ? chosen.object : chosen.kind === "area" ? chosen.area : chosen.lane
  return [name, name]
}

/** The soldiers of every lane as one thing to show or hide. */
export const SOLDIERS = "soldiers"
const TOWERS = "towers"

/** The ways and the areas, drawn on the ground itself. */
export const LANES = "lanes"
export const AREAS = "areas"
/** How far the towers shoot. */
export const REACH = "reach"
/** The roles of a side over its lanes, shown only while the lanes are. */
export const lanesOf = (side: Side) => `${LANES}.${side}`

/** What a layer turns on and off: itself, and the part of each side under it. */
export const keysOf = ({ key, sided }: Pick<Layer, "key" | "sided">) => (sided ? [key, ...SIDES.map(lanesOf)] : [key])

/** What a reader has to ask for: the map is quieter without it. */
export const AT_FIRST_OFF: readonly string[] = [lanesOf("RED"), AREAS]

/** One thing the reader shows or hides on the board. */
export interface Layer {
  key: string
  /** Null for the name the game gives the object. */
  name: Named | null
  /** The object whose icon it wears. */
  object: MapObject | null
  /** The icon of the thing itself where no single object stands for it. */
  mark: "random" | "patrol" | "lanes" | "areas" | "reach" | null
  /** When it first comes, for the time before; 0 for what is always there. */
  seconds: number
  /** Whether each side has a part of its own to show or hide under it, see `lanesOf`. */
  sided?: boolean
}

/** What a sign shows: the icon of an object, or that of a thing no single object stands for. */
export type Sign = Pick<Layer, "key" | "object" | "mark">

export interface LayerGroup {
  key: string
  name: Named
  layers: Layer[]
}

/** The layer a marker belongs to: the towers and the bases with their altars are one. */
export function layerOf({ object, ...marker }: Pick<Marker, "object"> & { patrol?: unknown }): string {
  if (object.category === "MINION") return SOLDIERS
  if (object.category === "STRUCTURE") return TOWERS
  return refOf(object.code, marker.patrol ? PATROL : null)
}

const startOf = (object: MapObject) => object.firstSpawn?.seconds ?? 0

/** Everything the reader can show or hide: the ground first, then what stands on it in the order the match brings it. */
export function layerGroups(content: MapContent): LayerGroup[] {
  const all = heads(content)
  const of = (category: MapObject["category"]) =>
    all.filter((object) => object.category === category && object.positions.length > 0)
  const plain = (object: MapObject): Layer => ({
    key: object.code,
    name: null,
    object,
    mark: null,
    seconds: startOf(object),
  })

  const drawn = (key: string, name: Named, mark: Layer["mark"]): Layer => ({
    key,
    name,
    object: null,
    mark,
    seconds: 0,
  })

  const epics = of("EPIC")
    .sort((a, b) => startOf(a) - startOf(b))
    .flatMap((object): Layer[] => {
      const random = familyOf(content, object).filter((form) => startOf(form) === startOf(object)).length > 1
      const inPit: Layer = random ? { ...plain(object), name: RANDOM_BOSS, mark: "random" } : plain(object)
      const { patrol } = object
      if (!patrol) return [inPit]
      const key = refOf(object.code, PATROL)
      return [inPit, { key, name: PATROL_BOSS, object, mark: "patrol", seconds: patrol.seconds }]
    })

  /** Too few for a group of their own: the bushes go with the ground, heal packs and eyes with what stands on it. */
  const mechanics = of("MECHANIC")
  const isBush = ({ glyph }: MapObject) => glyph === "BUSH"
  const soldier = of("MINION")[0]
  const tower = of("STRUCTURE")
    .filter(({ glyph }) => glyph === "TOWER")
    .at(-1)
  const field = [
    soldier && { ...plain(soldier), key: SOLDIERS, name: CATEGORY_NAMES.MINION },
    tower && { ...plain(tower), key: TOWERS, name: ["Trụ và nhà chính", "Towers and bases"] as const },
    tower && drawn(REACH, TOWER_RANGE, "reach"),
    ...mechanics.filter((object) => !isBush(object)).map(plain),
  ].filter((layer) => !!layer)

  const ground = [
    content.lanes.length > 0 && { ...drawn(LANES, ["Đường", "Lanes"], "lanes"), sided: true },
    content.areas.length > 0 && drawn(AREAS, ["Khu vực", "Areas"], "areas"),
    ...mechanics.filter(isBush).map(plain),
  ].filter((layer) => !!layer)

  return [
    { key: "ground", name: ["Địa hình", "Ground"] as const, layers: ground },
    { key: "epics", name: CATEGORY_NAMES.EPIC, layers: epics },
    { key: "field", name: ["Lính và công trình", "Minions and structures"] as const, layers: field },
    { key: "monsters", name: CATEGORY_NAMES.MONSTER, layers: of("MONSTER").map(plain) },
  ].filter(({ layers }) => layers.length > 0)
}

/**
 * What a mark of the match wears on its line: the big monsters that come then, two at most, else the first thing it
 * speaks of.
 */
export function signsOf(content: MapContent, { seconds, callouts }: TempoMoment): Sign[] {
  const named = callouts.flatMap(({ objectCode }) => {
    const found = resolveRef(content, objectCode)
    return found?.kind === "object" ? [found] : []
  })
  const epics = named.filter(({ object }) => object.category === "EPIC")
  const signs = (epics.length ? epics : named.slice(0, 1)).map(({ object, head }): Sign => {
    if (head.patrol && seconds >= head.patrol.seconds) return { key: refOf(head.code, PATROL), object, mark: "patrol" }
    return isRandom(content, head)
      ? { key: head.code, object, mark: "random" }
      : { key: object.code, object, mark: null }
  })
  return signs.filter(({ key }, index) => signs.findIndex((sign) => sign.key === key) === index).slice(0, 2)
}

/** Whether a name stands for a marker: that of its place, of its layer or of its object, which is not out on patrol. */
export const isNamedBy = (marker: Marker, name: string | null) =>
  name != null &&
  (marker.ref === name || layerOf(marker) === name || (!("patrol" in marker) && marker.object.code === name))

/**
 * How many places each layer has among some markers of a map; an altar goes with its base and is not counted beside it.
 * The bushes are those of the ground, as only a few wear a sign, and `guns` is how many towers and bases still stand.
 */
export function countLayers(
  content: Pick<MapContent, "lanes" | "areas" | "terrain">,
  markers: readonly Marker[],
  guns: number,
): Map<string, number> {
  const counts = new Map([
    [LANES, content.lanes.length],
    [AREAS, content.areas.length],
    [REACH, guns],
  ])
  const bushes = terrainOf(content, "BUSH").length
  for (const marker of markers) {
    if (marker.object.glyph === "ALTAR") continue
    const key = layerOf(marker)
    counts.set(key, marker.object.glyph === "BUSH" && bushes ? bushes : (counts.get(key) ?? 0) + 1)
  }
  return counts
}

/** What comes at a mark of the match, in the words of its notes. */
export const labelsOf = (moment: TempoMoment) => moment.callouts.map(({ label }) => label).join(", ")
