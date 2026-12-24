// The battlefield map of a game mode as the Wiki and Admin read it: no React and no DOM, so it runs under
// `node --test`.

import type { HeroLane } from "../components/hero-marks"

export type Side = "BLUE" | "RED"
export type Category = "STRUCTURE" | "MINION" | "MONSTER" | "EPIC" | "MECHANIC"
export type Glyph =
  | "ALTAR"
  | "BASE"
  | "TOWER"
  | "MINION"
  | "RANGED"
  | "SIEGE"
  | "SUPER"
  | "VANGUARD"
  | "MONSTER"
  | "GIANT"
  | "DRAGON"
  | "CAESAR"
  | "BOSS"
  | "KONG"
  | "EYE"
  | "HEAL"
  | "BUSH"
  | "PORTAL"
/**
 * The lane a map lane is drawn as, named like a hero's lane so both wear the same mark. `LANE` is the older name of
 * either side lane; `heroLaneOf` tells which one from where it runs.
 */
export type LaneGlyph = HeroLane | "LANE"

export interface MapPoint {
  x: number
  y: number
}
export interface MapSpot extends MapPoint {
  key?: string | null
  side?: Side | null
  label?: string | null
}
export interface MapTiming {
  seconds?: number | null
  note?: string | null
}
export interface MapSection {
  title: string
  body: string
}
export interface MapObject {
  code: string
  name: string
  category: Category
  glyph?: Glyph | null
  iconAssetId?: string | null
  pictureAssetId?: string | null
  /** The picture of the red side's, for what looks different on each side; the other one is then the blue side's. */
  redPictureAssetId?: string | null
  family?: string | null
  tags: string[]
  summary?: string | null
  firstSpawn?: MapTiming | null
  respawn?: MapTiming | null
  /** When it goes away by itself, if nobody has taken it. */
  leaves?: MapTiming | null
  sections: MapSection[]
  change?: MapSection | null
  positions: MapSpot[]
  /** On the head of a family: from some time on these monsters leave their places and walk the map. */
  patrol?: MapPatrol | null
}
/** The pictures of an object to show for a side: its own, or both where the side is not known or not given one. */
export function picturesOf(
  object: Pick<MapObject, "pictureAssetId" | "redPictureAssetId">,
  side?: Side | null,
): string[] {
  const { pictureAssetId: blue, redPictureAssetId: red } = object
  const its = side === "RED" ? [red ?? blue] : side === "BLUE" ? [blue ?? red] : [blue, red]
  return its.filter((id) => id != null)
}

/** The way a monster walks up and down from a time of the match on. */
export interface MapPatrol {
  seconds: number
  /** What the game says of it, for the monster's card. */
  note?: string | null
  /** The way from where it comes out, in order. */
  path: PatrolStep[]
}
export interface PatrolStep extends MapPoint {
  /** It leaps here from the step before, through a gate, and does not walk. */
  leap?: boolean | null
}

export interface MapArea {
  code: string
  name: string
  side?: Side | null
  summary?: string | null
  outline: MapPoint[]
}
export interface MapLane {
  code: string
  name: string
  glyph?: LaneGlyph | null
  body?: string | null
  heroCodes: string[]
  positions: MapPoint[]
  path: MapPoint[]
}
/** A shape of the drawn ground: the jungle floor, the river, a bush or a wall. */
export type TerrainKind = "JUNGLE" | "RIVER" | "BUSH" | "WALL"
export interface MapTerrain {
  kind: TerrainKind
  outline: MapPoint[]
}
/** One picture of the ground, taken from a fixed place above it, with the camera that took it. */
export interface MapReliefPicture {
  /** Missing only in a draft whose picture is still to be uploaded. */
  assetId?: string | null
  /** The same picture without what stands on the map, for the ground under a model of its towers and monsters. */
  bareAssetId?: string | null
  /**
   * The camera as a 3 by 4 matrix, row by row: it takes (x, y, height, 1), all in percent of the map, to the place in
   * the picture, from 0 to 1 across and down once divided by the third value.
   */
  camera: number[]
}
/** A monster or a building cut out of a game picture, to stand on the photographed ground and face the reader. */
export interface MapReliefFigure {
  /** The object it shows; it stands in the places of that object's family. */
  objectCode: string
  /** Missing when it stands in the places of both sides. */
  side?: "BLUE" | "RED" | null
  /** Missing only in a draft whose picture is still to be uploaded. */
  assetId?: string | null
  /** How wide the picture is where it stands, in percent of the map. */
  width: number
  /** The point of the picture that touches the ground, from 0 to 1 across and down it. */
  footX: number
  footY: number
}
/**
 * The ground of the map as a relief: how high it stands over a square grid, and the pictures that colour it. The grid
 * reaches `margin` past every edge of the map, so the wall and the wood around it stand too.
 */
export interface MapRelief {
  pictures: MapReliefPicture[]
  /** What stands on the map, for ground whose pictures were taken without it. */
  figures?: MapReliefFigure[]
  margin: number
  /** Points along one side of the grid. */
  size: number
  /** The heights of the lowest and highest byte, in percent of the map. */
  low: number
  high: number
  /** One byte a point, row by row from the top left, in base64. */
  heights: string
}
export interface MapCallout extends MapPoint {
  label: string
  objectCode?: string | null
  spotKey?: string | null
}
export interface TempoMoment {
  seconds: number
  phase?: string | null
  /** What a player should watch for from this time on, in one sentence. */
  notice?: string | null
  callouts: MapCallout[]
  /** What the game says of this time; one that begins with an object's name and a colon speaks of that object. */
  steps: string[]
}
export interface MapContent {
  name?: string | null
  observedOn?: string | null
  summary?: string | null
  backgroundAssetId?: string | null
  objects: MapObject[]
  areas: MapArea[]
  lanes: MapLane[]
  tempo: TempoMoment[]
  sources: { label: string; url?: string | null; observedOn?: string | null }[]
  /** Only draws the ground; references name areas, never terrain. */
  terrain: MapTerrain[]
  /** The ground in three dimensions; without it, or where it cannot be drawn, the terrain is. */
  relief?: MapRelief | null
}

export const CATEGORIES: readonly Category[] = ["STRUCTURE", "MINION", "MONSTER", "EPIC", "MECHANIC"]

/** Names of the categories, in Vietnamese and English. The Vietnamese ones are the game's own labels. */
export const CATEGORY_NAMES: Record<Category, readonly [string, string]> = {
  STRUCTURE: ["Công trình", "Structures"],
  MINION: ["Lính", "Minions"],
  MONSTER: ["Quái rừng", "Jungle"],
  EPIC: ["Quái to", "Epic monsters"],
  MECHANIC: ["Cơ chế", "Mechanics"],
}

export const SIDE_NAMES: Record<Side, readonly [string, string]> = {
  BLUE: ["Phe xanh", "Blue side"],
  RED: ["Phe đỏ", "Red side"],
}

/** Terrain kinds from the bottom layer up: walls are drawn last so they stand over the floor and the river. */
export const TERRAIN_KINDS: readonly TerrainKind[] = ["JUNGLE", "RIVER", "BUSH", "WALL"]

/** The terrain of one kind, in the order of the snapshot; shapes with fewer than three points are left out. */
export const terrainOf = (content: Pick<MapContent, "terrain">, kind: TerrainKind) =>
  (content.terrain ?? []).filter((shape) => shape.kind === kind && shape.outline.length >= 3)

/** Objects that stand on the map themselves; forms of a family are shown with their head. */
export const heads = (content: MapContent) => content.objects.filter((object) => !object.family)

/** The head of a family first, then its forms in the order of the snapshot. */
export function familyOf(content: MapContent, object: MapObject) {
  const headCode = object.family ?? object.code
  const head = content.objects.find((candidate) => candidate.code === headCode) ?? object
  return [head, ...content.objects.filter((candidate) => candidate.family === headCode)]
}

/** Whether the game picks one of a family's monsters for one of its places, so none of either is certain. */
export function isRandom(content: MapContent, head: MapObject): boolean {
  const start = head.firstSpawn?.seconds
  const together = familyOf(content, head).filter((form) => form.firstSpawn?.seconds === start)
  return head.category === "EPIC" && head.positions.length > 1 && together.length > 1
}

/** One drawn marker: a place of a head object. */
export interface Marker {
  ref: string
  object: MapObject
  spot: MapSpot
  /** Index within markers that stand on the same place, so they can be fanned out. */
  stack: number
  stackSize: number
  /** What stands there at the time the board shows, when that time is told: see `standingAt`. */
  forms?: MapObject[]
  /** When it first comes, for a sign shown while something else still holds its place. */
  later?: number
}

/** How close two places must be to count as one, in percent of the map. */
const SAME_PLACE = 1.5

/** Markers of every head object of the given categories, with the ones on one place grouped. */
export function markers(content: MapContent, categories: ReadonlySet<Category>): Marker[] {
  const drawn = heads(content)
    .filter((object) => categories.has(object.category))
    .flatMap((object) =>
      object.positions.map((spot) => ({ ref: refOf(object.code, spot.key), object, spot, stack: 0, stackSize: 1 })),
    )
  const groups: Marker[][] = []
  for (const marker of drawn) {
    const group = groups.find(
      ([first]) =>
        Math.abs(first!.spot.x - marker.spot.x) < SAME_PLACE && Math.abs(first!.spot.y - marker.spot.y) < SAME_PLACE,
    )
    if (group) group.push(marker)
    else groups.push([marker])
  }
  return groups.flatMap((group) => group.map((marker, index) => ({ ...marker, stack: index, stackSize: group.length })))
}

/** A place of the big monsters with what stands in it at one time of the match. */
export interface Standing extends Marker {
  /** One monster, or every one the game picks from at random. */
  forms: MapObject[]
  /** Whether something is there for certain: it has come by then, and the game has no other place to pick. */
  certain: boolean
  /** The way it walks by then, instead of keeping to one place. */
  patrol?: MapPatrol
}

/** The point a share of the way along a line, by its length. */
export function alongPath(path: readonly MapPoint[], share: number): MapPoint {
  const steps = path.slice(1).map((point, index) => Math.hypot(point.x - path[index]!.x, point.y - path[index]!.y))
  let left = steps.reduce((sum, step) => sum + step, 0) * share
  for (const [index, step] of steps.entries()) {
    if (left <= step && step > 0) {
      const [from, to] = [path[index]!, path[index + 1]!]
      return { x: from.x + ((to.x - from.x) * left) / step, y: from.y + ((to.y - from.y) * left) / step }
    }
    left -= step
  }
  return path.at(-1)!
}

/** How far along its way a walking monster is drawn at rest: past the middle of the map and the pits, near its end. */
const ON_PATROL = 0.95

/** Where a monster stands on its way. */
export const walkSpot = ({ path }: MapPatrol): MapSpot => ({ key: null, ...alongPath(path, ON_PATROL) })

/** The key of a reference to a monster on its way, next to the keys of its places: `code.patrol`. */
export const PATROL = "patrol"

/** The forms a family has when it sets out, of which the game picks one; none when it never does. */
export function patrolForms(content: MapContent, object: MapObject): MapObject[] {
  const family = familyOf(content, object)
  const start = family[0]!.patrol?.seconds
  if (start == null) return []
  const from = (form: MapObject) => form.firstSpawn?.seconds ?? 0
  const out = family.filter((form) => from(form) <= start)
  const last = Math.max(...out.map(from))
  return out.filter((form) => from(form) === last)
}

/** The monsters of a marker's family on their way. */
function walkerOf(
  content: MapContent,
  marker: Marker,
  patrol: MapPatrol,
  seconds: number | null,
  chosen?: MapObject | null,
) {
  const wanted = familyOf(content, marker.object).find((form) => form.code === chosen?.code)
  return {
    ...marker,
    stack: 0,
    stackSize: 1,
    forms: wanted ? [wanted] : patrolForms(content, marker.object),
    ref: refOf(marker.object.code, PATROL),
    spot: walkSpot(patrol),
    certain: seconds == null || seconds >= patrol.seconds,
    patrol,
  }
}

/**
 * The big monsters of every place at a time of the match: a pit belongs to whichever of its objects came last, in the
 * latest form it has by then, and is empty once that form has gone away or set out on patrol; it then stands once, on
 * its way. Without a time each place shows what comes to it first. A chosen monster takes its places whatever the time
 * is, so a reader looking at a form sees it stand there.
 */
export function standingAt(
  content: MapContent,
  seconds: number | null,
  chosen?: MapObject | null,
  {
    everything = false,
    patrols = everything,
    without,
  }: {
    /** Leaves no place empty, whatever has gone away by then. */
    everything?: boolean
    /** Has the monsters that go on patrol walk at any time. */
    patrols?: boolean
    /** Family heads left out of the places, which then show what else comes to them. */
    without?: ReadonlySet<string>
  } = {},
): Standing[] {
  const epics = markers(content, new Set<Category>(["EPIC"]))
  const places = new Map<string, Marker[]>()
  for (const marker of epics) {
    const place = marker.stack ? [...places.keys()].at(-1)! : marker.ref
    places.set(place, [...(places.get(place) ?? []), marker])
  }
  const walkers = new Map<MapObject, Standing>()
  for (const marker of epics) {
    const { patrol } = marker.object
    if (!patrol || walkers.has(marker.object)) continue
    if (patrols || (seconds != null && seconds >= patrol.seconds))
      walkers.set(marker.object, walkerOf(content, marker, patrol, seconds, chosen))
  }
  const standing = [...places.values()].flatMap((group): Standing[] => {
    const comers = group
      .filter(({ object }) => !without?.has(object.code))
      .flatMap((marker) =>
        familyOf(content, marker.object).map((form) => ({ marker, form, from: form.firstSpawn?.seconds ?? 0 })),
      )
    if (!comers.length) return []
    const wanted = comers.find(({ form }) => form.code === chosen?.code)
    const come = comers.filter(({ from }) => seconds != null && from <= seconds)
    const from = come.length ? Math.max(...come.map((comer) => comer.from)) : Math.min(...comers.map((c) => c.from))
    const there = wanted ? [wanted] : comers.filter((comer) => comer.from === from)
    const { marker } = there[0]!
    const gone = (form: MapObject) => seconds != null && form.leaves?.seconds != null && form.leaves.seconds <= seconds
    const forms = there.filter((comer) => comer.marker === marker).map(({ form }) => form)
    const left = seconds != null && !!marker.object.patrol && seconds >= marker.object.patrol.seconds
    if (!everything && (left || (!wanted && forms.every(gone)))) return []
    const certain =
      forms.length === 1 && !isRandom(content, marker.object) && (!!wanted || seconds == null || come.length > 0)
    return [{ ...marker, stack: 0, stackSize: 1, forms, certain }]
  })
  return [...standing, ...walkers.values()]
}

/**
 * The random groups that have yet to come to places something else still holds, once for every place the game may pick, so
 * a map that shows everything at once can say so there.
 */
export function laterAt(content: MapContent, standings: readonly Standing[], seconds: number | null): Standing[] {
  const held = new Set(standings.map(({ ref }) => ref))
  return markers(content, new Set<Category>(["EPIC"])).flatMap((marker): Standing[] => {
    const { object } = marker
    const later = object.firstSpawn?.seconds
    if (later == null || later <= (seconds ?? 0) || held.has(marker.ref) || !isRandom(content, object)) return []
    const forms = familyOf(content, object).filter((form) => form.firstSpawn?.seconds === later)
    return [{ ...marker, stack: 0, stackSize: 1, forms, certain: false, later }]
  })
}

/** The times at which what stands in the places of the big monsters changes, in order. */
export const standingTimes = (content: MapContent) =>
  [
    ...new Set(
      content.objects
        .filter((object) => object.category === "EPIC")
        .flatMap((object) => [object.firstSpawn?.seconds, object.leaves?.seconds, object.patrol?.seconds])
        .filter((at) => at != null),
    ),
  ].sort((a, b) => a - b)

/**
 * A reference other content uses for a place: an object, area or lane code, or `code.key` for one place of it. A monster
 * on its way is `code.patrol`.
 */
export const refOf = (code: string, key?: string | null) => (key ? `${code}.${key}` : code)

export type Resolved =
  | {
      kind: "object"
      object: MapObject
      head: MapObject
      spot: MapSpot | null
      /** Set when the reference names the monster on its way and not in its place. */
      patrol?: MapPatrol | null
    }
  | { kind: "area"; area: MapArea }
  | { kind: "lane"; lane: MapLane }

/** What a reference names, or null when the map has no such place. */
export function resolveRef(content: MapContent, ref: string | null | undefined): Resolved | null {
  if (!ref) return null
  const [code, key] = ref.split(".", 2) as [string, string | undefined]
  const object = content.objects.find((candidate) => candidate.code === code)
  if (object) {
    const head = familyOf(content, object)[0]!
    const spot = key ? (head.positions.find((candidate) => candidate.key === key) ?? null) : null
    const patrol = key === PATROL && !spot ? (head.patrol ?? null) : null
    if (key && !spot && !patrol) return null
    return { kind: "object", object, head, spot, patrol }
  }
  if (key) return null
  const area = content.areas.find((candidate) => candidate.code === code)
  if (area) return { kind: "area", area }
  const lane = content.lanes.find((candidate) => candidate.code === code)
  return lane ? { kind: "lane", lane } : null
}

/**
 * The hero lane whose mark a map lane wears. A side lane saved under the older `LANE` name is the Dark Slayer lane when
 * it stands above the middle diagonal (x + y = 100, blue base bottom left) and the Abyssal Dragon lane below it.
 */
export function heroLaneOf(lane: Pick<MapLane, "glyph" | "positions" | "path">): HeroLane {
  if (lane.glyph && lane.glyph !== "LANE") return lane.glyph
  const point = lane.positions[0] ?? lane.path[0]
  return point && point.x + point.y > 100 ? "DRAGON" : "TOP"
}

/** Whether soldiers walk a lane. The jungle and the support roam: they have a way from the base to their place at most. */
export const isWalked = ({ glyph, path }: Pick<MapLane, "glyph" | "path">) =>
  path.length > 1 && glyph !== "JUNGLE" && glyph !== "SUPPORT"

/** A time of the match as the game writes it: minutes and two-digit seconds. */
export function clock(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`
}

/** The game's wording when it has one, else the time; null when neither is known. */
export function timingText(timing: MapTiming | null | undefined) {
  if (!timing) return null
  if (timing.note?.trim()) return timing.note.trim()
  return timing.seconds == null ? null : clock(timing.seconds)
}

/** A fixed spawn time as a clock, for lists with room for a few characters only; null when the game gives none. */
export const spawnClock = (timing: MapTiming | null | undefined) =>
  timing?.seconds == null ? null : clock(timing.seconds)

/** Whether a point lies inside a polygon (even-odd rule). */
export function inside(point: MapPoint, outline: readonly MapPoint[]) {
  let within = false
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const a = outline[i]!
    const b = outline[j]!
    if (a.y > point.y !== b.y > point.y && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) {
      within = !within
    }
  }
  return within
}

/** Head objects with at least one place inside the area, each once. */
export function objectsIn(content: MapContent, area: MapArea) {
  return heads(content).filter((object) => object.positions.some((spot) => inside(spot, area.outline)))
}

/** The middle of an outline, where its name is written. */
export function centre(outline: readonly MapPoint[]): MapPoint {
  if (!outline.length) return { x: 50, y: 50 }
  const sum = outline.reduce((total, point) => ({ x: total.x + point.x, y: total.y + point.y }), { x: 0, y: 0 })
  return { x: sum.x / outline.length, y: sum.y / outline.length }
}

/** The SVG path of a polyline or a closed outline. */
export const pathOf = (points: readonly MapPoint[], closed = false) =>
  points.length ? `M${points.map((point) => `${point.x} ${point.y}`).join("L")}${closed ? "Z" : ""}` : ""

const at = (point: MapPoint) => `${Math.round(point.x * 100) / 100} ${Math.round(point.y * 100) / 100}`

/** The point `length` along the way from `from` to `to`, at most half way. */
function toward(from: MapPoint, to: MapPoint, length: number): MapPoint {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const distance = Math.hypot(dx, dy)
  if (!distance) return from
  const share = Math.min(length, distance / 2) / distance
  return { x: from.x + dx * share, y: from.y + dy * share }
}

/**
 * The SVG path of a closed outline with every corner rounded by up to `radius`, so a traced wall reads as rock rather
 * than as a polygon. Short sides round fully, long straight sides stay straight; the curve never leaves the outline's
 * corners.
 */
export function roundedPath(outline: readonly MapPoint[], radius = 2) {
  if (outline.length < 3) return pathOf(outline, true)
  const corners = outline.map((point, index) => ({
    point,
    enter: toward(point, outline[(index + outline.length - 1) % outline.length]!, radius),
    leave: toward(point, outline[(index + 1) % outline.length]!, radius),
  }))
  const first = corners[0]!
  const rest = [...corners.slice(1), first]
  return `M${at(first.leave)}${rest.map((corner) => `L${at(corner.enter)}Q${at(corner.point)} ${at(corner.leave)}`).join("")}Z`
}

/**
 * The wall that closes the map in, as in the game where the outer lanes run along it: the square's edge with an
 * opening `width` in from it, its corners rounded. Fill it with the even-odd rule. Maps with traced terrain draw it.
 */
export function frameWallPath(width = 1.3, radius = 3) {
  const near = width
  const far = 100 - width
  const opening = [
    { x: near, y: near },
    { x: far, y: near },
    { x: far, y: far },
    { x: near, y: far },
  ]
  return `M0 0H100V100H0Z${roundedPath(opening, radius)}`
}

/** The last mark of the timeline reached at `seconds`, or null before the first one. */
export function momentAt(tempo: readonly TempoMoment[], seconds: number) {
  return tempo.filter((moment) => moment.seconds <= seconds).at(-1) ?? null
}

/** Marks passed when the clock moves from `from` (excluded) to `to` (included); none when it goes back. */
export const crossed = <Mark extends { seconds: number }>(marks: readonly Mark[], from: number, to: number) =>
  to <= from ? [] : marks.filter((mark) => mark.seconds > from && mark.seconds <= to)

/** A callout as the board draws it, with the marker it stands on. */
export interface PlacedCallout extends MapCallout {
  ref: string | null
}

/** How far from a place its callout may stand and still be about that place, in percent of the map. */
const CALLOUT_REACH = 8

/**
 * The callouts of a mark as the board draws them. One that names an object standing where it points moves onto that
 * marker, whose reference is then `ref`, so the note and the monster are one thing to the eye; a later form points at
 * its family's place, and one on patrol by then where it walks. The others, such as the way a wave takes, stay where
 * they are with no marker.
 */
export function placeCallouts(
  content: MapContent,
  callouts: readonly MapCallout[],
  standings: readonly Standing[] = [],
): PlacedCallout[] {
  return callouts.map((callout) => {
    const named = resolveRef(content, callout.objectCode)
    if (named?.kind !== "object") return { ...callout, ref: null }
    const { code, positions } = named.head
    const walker = standings.find((standing) => standing.patrol && standing.certain && standing.object.code === code)
    if (walker) return { ...callout, x: walker.spot.x, y: walker.spot.y, ref: walker.ref }

    const away = (spot: MapPoint) => Math.hypot(spot.x - callout.x, spot.y - callout.y)
    const spot = callout.spotKey
      ? positions.find((candidate) => candidate.key === callout.spotKey)
      : positions.filter((candidate) => away(candidate) <= CALLOUT_REACH).sort((a, b) => away(a) - away(b))[0]
    return spot ? { ...callout, x: spot.x, y: spot.y, ref: refOf(code, spot.key) } : { ...callout, ref: null }
  })
}

/** A time of the match when big monsters appear or change: the game's own words for them, and the first one's symbol. */
export interface EpicCall {
  seconds: number
  labels: string[]
  glyph: Glyph | null
}

/**
 * The marks of the timeline that name a big monster, each with only the callouts that do, for reminders while a match
 * plays. The opening mark is left out: nothing is called at 0:00.
 */
export function epicCalls(content: MapContent): EpicCall[] {
  const epics = new Map(
    content.objects.filter((object) => object.category === "EPIC").map((object) => [object.code, object]),
  )
  return content.tempo.flatMap((moment) => {
    const named = moment.callouts.flatMap((callout) => {
      const object = callout.objectCode ? epics.get(callout.objectCode) : undefined
      return object ? [{ label: callout.label, object }] : []
    })
    if (moment.seconds <= 0 || !named.length) return []
    return [
      { seconds: moment.seconds, labels: named.map((entry) => entry.label), glyph: named[0]!.object.glyph ?? null },
    ]
  })
}

/** A time of the match and its place on the timeline's rail, from 0 to 1. */
export interface RailStop {
  seconds: number
  at: number
}

/** What the rail keeps free after its last mark, in steps from one mark to the next. */
const RAIL_TAIL = 0.5

/**
 * What the timeline's rail is measured by: its marks an even step apart, so each has the same room for what it wears and
 * for a finger, then the end of the line.
 */
export function railStops(tempo: readonly TempoMoment[], end: number): RailStop[] {
  const times = [...new Set([0, ...tempo.map(({ seconds }) => seconds)])].sort((a, b) => a - b)
  const steps = times.length - 1 + RAIL_TAIL
  return [...times.map((seconds, index) => ({ seconds, at: index / steps })), { seconds: end, at: 1 }]
}

/** Reads one measure of the rail off the other, evenly between the two stops around it. */
function railBetween(stops: readonly RailStop[], value: number, from: keyof RailStop, to: keyof RailStop) {
  const next = Math.max(
    1,
    stops.findIndex((stop) => value <= stop[from]),
  )
  const [a, b] = value >= stops.at(-1)![from] ? [stops.at(-2)!, stops.at(-1)!] : [stops[next - 1]!, stops[next]!]
  const share = Math.min(1, Math.max(0, (value - a[from]) / (b[from] - a[from])))
  return a[to] + (b[to] - a[to]) * share
}

/** Where a time sits on the timeline's rail, from 0 to 1. */
export const railAt = (seconds: number, stops: readonly RailStop[]) => railBetween(stops, seconds, "seconds", "at")

/** The time at a place of the rail; the inverse of `railAt`. */
export const railTime = (at: number, stops: readonly RailStop[]) => railBetween(stops, at, "at", "seconds")

/** Where the timeline ends: a while after its last mark, so the last phase has room. */
export const timelineEnd = (tempo: readonly TempoMoment[]) => Math.max(60, (tempo.at(-1)?.seconds ?? 0) + 150)

/**
 * The objectives a match records, as the objects of the battlefield map that stand for them. A recorded tower is any
 * tower, so it takes the outer tower's icon.
 */
export const OBJECTIVE_OBJECTS = {
  DARK_SLAYER: "caesar",
  ABYSSAL_DRAGON: "rong",
  TURRET: "tru-ngoai",
  BASE: "nha-chinh",
} as const
export type MapObjective = keyof typeof OBJECTIVE_OBJECTS

/** The Wiki's drawn symbol of each objective, for when the map has no game icon for it or cannot be read. */
export const OBJECTIVE_GLYPHS: Record<MapObjective, Glyph> = {
  DARK_SLAYER: "CAESAR",
  ABYSSAL_DRAGON: "DRAGON",
  TURRET: "TOWER",
  BASE: "BASE",
}

/** When Caesar and the dragon first take a later form, where the map does not say: the 8th minute. */
const GROWN_AT = 480

/**
 * The second of a game from which an objective is a grown form of its monster: the first spawn of the earliest later
 * form of its family on the map (the dark Caesar, the light dragon), or the 8th minute where the map is not read. Null
 * for an objective that does not grow, such as a tower or the base. A match records the monster, not its form, so which
 * later form it was is not told.
 */
export function grownAt(objective: string, content?: Pick<MapContent, "objects"> | null): number | null {
  if (objective !== "DARK_SLAYER" && objective !== "ABYSSAL_DRAGON") return null
  const head = OBJECTIVE_OBJECTS[objective]
  const later = (content?.objects ?? [])
    .filter((object) => object.family === head)
    .map((object) => object.firstSpawn?.seconds)
    .filter((seconds): seconds is number => seconds != null)
  return later.length ? Math.min(...later) : GROWN_AT
}

/** The address of the game icon uploaded for each objective's object on a map, where it has one. */
export function objectiveIcons(
  content: Pick<MapContent, "objects">,
  images: Readonly<Record<string, { url: string } | undefined>>,
): Partial<Record<MapObjective, string>> {
  const icons: Partial<Record<MapObjective, string>> = {}
  for (const [objective, code] of Object.entries(OBJECTIVE_OBJECTS) as [MapObjective, string][]) {
    const asset = content.objects.find((object) => object.code === code)?.iconAssetId
    const url = asset ? images[asset]?.url : undefined
    if (url) icons[objective] = url
  }
  return icons
}
