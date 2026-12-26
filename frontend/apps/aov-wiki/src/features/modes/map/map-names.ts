import type { Category, MapContent, MapPoint, Marker, PlacedCallout } from "@aov/ui/lib/battle-map"
import type { Ground } from "@aov/ui/lib/map-grounds"
import type { Role, RoleSpot } from "@aov/ui/lib/map-roles"
import { placeLabels, type Box, type LabelSpec, type Point } from "./map-labels"
import { towerBar } from "./relief/crowd-size"
import { overhead, project, type Shown } from "./relief/relief-view"

/** A marker's face as a share of the board's --marker, by category (see map-marker.css). */
const FACE: Partial<Record<Category, number>> = { EPIC: 1.42, STRUCTURE: 0.92, MONSTER: 0.82, MECHANIC: 0.64 }
/** A big monster's face where its body stands on the map too and is the larger sign. */
const FACE_GIANTS = { ...FACE, EPIC: 1.12 }
/** How far markers on one place fan out, in --marker (see .wiki-map-marker in map-marker.css). */
const FAN = 1.25

/** The sign of a monster that comes later, in pixels: at the foot of the icon of what holds its pit (map-marker.css). */
const LATER = { width: 66, height: 24 }

/** The element id of a big monster's name and of a callout, read back from `data-label`. */
export const markerLabelId = (ref: string) => `marker:${ref}`
export const calloutLabelId = (index: number) => `callout:${index}`
export const groundLabelId = (ref: string) => `ground:${ref}`

/** The room a note leaves round what it points at, in pixels. */
const MARKER_RING = 7
const GROUND_RING = 16
/** How much further off a note of a fight stands, for the arrow between them. */
const ARROW = 18

/** How far around a figure without its icon a press still means it, in pixels (.wiki-map-marker::after is wider). */
const TARGET = 3

/** How far behind a fight its soldiers still come up, and half their height, in map units. */
const TROOP = 9
const SHOULDER: Raised = { up: 1.5, head: 0 }

/** From the top of a monster to the middle of its icon, in pixels. */
const HEAD_GAP = 17

/** Where an icon floats: so many map units over the ground, or over the head of a body that tall on the screen. */
export interface Raised {
  up: number
  head: number
}
const GROUND: Raised = { up: 0, head: 0 }

/**
 * How high the plate of a role floats, as if over a body that tall, so it clears the icons beside it from straight above
 * too, and its side as a share of --marker (see map-roles.css).
 */
const ROLE: Raised = { up: 0, head: 4.5 }
/** The same for a role whose player picks a place: low over the very bush, so it reads as standing there. */
const PICKED: Raised = { up: 0, head: 1.1 }
const raisedRole = (choice: boolean) => (choice ? PICKED : ROLE)
const ROLE_FACE = 1.2
const BETWEEN = 12

/** How near behind a big monster its icon floats over a low plate, and how far beside it the plate is clear, in map units. */
const BEHIND = 6.5
const CLEAR = 5.9
/** The room of a plate, as wide as this on the whole map. */
const ROOM = 6.9

/**
 * How far a plate steps aside, as a share of its room, among the roles that show: where the same role of both sides goes
 * to one place they stand side by side while both show, and one behind a big monster leaves that one's icon free.
 */
export function asideOf(
  { objects }: Pick<MapContent, "objects">,
  { side, spots }: Role,
  { place, shared }: RoleSpot,
  roles: readonly Role[],
) {
  if (shared && roles.some((role) => role.side !== side)) return side === "BLUE" ? -0.5 : 0.5
  if (spots.length < 2) return 0
  const before = objects
    .filter(({ category }) => category === "EPIC")
    .flatMap(({ positions }) => positions)
    .find(({ x, y }) => y > place.y && y - place.y < BEHIND && Math.abs(x - place.x) < CLEAR)
  if (!before) return 0
  const off = place.x - before.x
  return ((off < 0 ? -1 : 1) * (CLEAR - Math.abs(off))) / ROOM
}

/**
 * The numbers an element over the ground is placed by. What belongs to a big monster is marked, since its icon floats
 * over its body where the look draws one.
 */
export const placed = (point: Point, height = 0, monster = false) => ({
  "data-map-place": "",
  "data-x": point.x,
  "data-y": point.y,
  "data-h": height || undefined,
  "data-monster": monster || undefined,
})

/** The same for the plate of a role. */
export const placedRole = (point: Point, choice: boolean) => ({
  ...placed(point),
  "data-head": raisedRole(choice).head,
  "data-kept": "",
})

/** The place of an icon on the board, in its pixels. */
export function raisedAt({ matrix, width, height }: Shown, { x, y }: Point, { up, head }: Raised): Point {
  if (!head) {
    const point = project(matrix, x, y, up)
    return { x: point.x * width, y: point.y * height }
  }
  const point = overhead(matrix, x, y, head)
  return { x: point.x * width, y: point.y * height - HEAD_GAP }
}

/**
 * Places the names drawn over the relief (`[data-label]` elements of the board) for the view it rests in, so they cover
 * no marker and no other name where the picture has room. Returns how far each name's top left corner lies from the
 * point it belongs to, in pixels, so it can follow that point while the reader moves the map.
 */
export function placeNames(
  field: HTMLElement,
  shown: Shown,
  {
    markers,
    dimmed,
    callouts,
    stretches,
    roles,
    grounds,
    raise,
    figures,
    bare,
    before,
  }: {
    markers: readonly Marker[]
    /** Those of the markers drawn faint, which a note may cover. */
    dimmed?: ReadonlySet<string>
    callouts: readonly PlacedCallout[]
    /** Where soldiers walk to a fight: a note beside it leaves them in sight. */
    stretches: readonly (readonly MapPoint[])[]
    /** The places of the roles, each under its plate. */
    roles: readonly (Point & { choice: boolean; aside: number })[]
    /** The areas that wear their name. */
    grounds: readonly Ground[]
    raise: (marker: Marker, spot: Point) => Raised
    /** The big monsters stand on the map themselves: their icons are smaller, and names keep off their bodies. */
    figures: boolean
    /** The markers whose icon waits for the pointer: names keep off the figure under it too. */
    bare: ReadonlySet<string>
    /** What this returned last when the view has not changed since, so names that still fit do not move. */
    before?: ReadonlyMap<string, Point>
  },
): Map<string, Point> {
  const face = parseFloat(getComputedStyle(field).getPropertyValue("--marker")) || 22
  const { width, height } = shown
  const at = (x: number, y: number, raised = GROUND) => raisedAt(shown, { x, y }, raised)
  const square = (centre: Point, size: number): Box => ({
    x: centre.x - size / 2,
    y: centre.y - size / 2,
    width: size,
    height: size,
  })
  const elements = [...field.querySelectorAll<HTMLElement>("[data-label]")]
  const sizes = new Map(elements.map((element) => [element.dataset.label!, element]))
  const size = (id: string) => {
    const element = sizes.get(id)
    return element && element.offsetWidth > 0 ? { width: element.offsetWidth, height: element.offsetHeight } : null
  }
  const board = { x: 0, y: 0, width, height }
  // The buttons of the view and the way to the layers lie over corners of the board, the words of a mark over its foot.
  const buttons = field.parentElement?.querySelectorAll(
    ":scope > :is(.wiki-map-tools, .wiki-map-layers-open, .wiki-map-moment)",
  )
  const tools = [...(buttons ?? [])].map((element): Box => {
    const [on, own] = [field.getBoundingClientRect(), element.getBoundingClientRect()]
    return { x: own.x - on.x, y: own.y - on.y, width: own.width, height: own.height }
  })
  const reaches = (right: number, y: number) =>
    right > width || tools.some((box) => right > box.x && y > box.y && y < box.y + box.height)

  const shares: typeof FACE = figures ? FACE_GIANTS : FACE
  const faces = new Map<string, { centre: Point; size: number }>()
  const signs: Box[] = []
  for (const marker of markers) {
    const { x, y } = at(marker.spot.x, marker.spot.y, raise(marker, marker.spot))
    if (marker.later != null) {
      signs.push({ x: x + face * 0.5, y, ...LATER })
      continue
    }
    const spread = (marker.stack - (marker.stackSize - 1) / 2) * face * FAN
    faces.set(marker.ref, {
      centre: { x: x + spread, y: y - spread },
      size: face * (shares[marker.object.category] ?? 1),
    })
  }
  const plates = roles.flatMap(({ x, y, choice, aside }): Box[] => {
    const side = face * ROLE_FACE
    const [top, foot] = [at(x, y, raisedRole(choice)), at(x, y)].map((spot) => ({
      x: spot.x + aside * (side + BETWEEN),
      y: spot.y,
    })) as [Point, Point]
    return [square(top, side + 4), { x: foot.x - 7, y: top.y, width: 14, height: Math.max(0, foot.y - top.y) }]
  })
  const obstacles = [
    ...[...faces.values()].map(({ centre, size: side }) => square(centre, side)),
    ...signs,
    ...plates,
    ...tools,
  ]
  if (figures)
    for (const { ref, object, spot } of markers) {
      const icon = faces.get(ref)
      if (!icon || (object.category !== "EPIC" && !bare.has(ref))) continue
      const top = icon.centre.y + icon.size / 2
      const foot = at(spot.x, spot.y)
      const more = bare.has(ref) ? TARGET : 0
      const wide = icon.size + 2 * more
      obstacles.push({ x: foot.x - wide / 2, y: top, width: wide, height: Math.max(0, foot.y + more - top) })
    }
  const origins = new Map<string, Point>()

  // The notes come first and keep off each other, what they point at and every marker that is not faint.
  const rings = callouts.map((callout, index) => {
    const on = callout.ref ? faces.get(callout.ref) : undefined
    const ringed = markers.find(({ ref }) => ref === callout.ref)
    origins.set(calloutLabelId(index), at(callout.x, callout.y, ringed && raise(ringed, callout)))
    // The life of a tower hangs over it, wider than its sign.
    const unit = at(callout.x + 0.5, callout.y).x - at(callout.x - 0.5, callout.y).x
    const wide = ringed?.object.category === "STRUCTURE" ? towerBar(Math.abs(unit)) : 0
    const off = callout.fight ? ARROW : 0
    return on
      ? { centre: on.centre, radius: Math.max(on.size, wide) / 2 + MARKER_RING + off }
      : { centre: at(callout.x, callout.y), radius: GROUND_RING + off }
  })
  const notes = callouts.flatMap((_, index): LabelSpec[] => {
    const id = calloutLabelId(index)
    const measured = size(id)
    const ring = rings[index]!
    return measured
      ? [
          {
            kind: "callout",
            id,
            ...ring,
            leftward: reaches(ring.centre.x + ring.radius + measured.width, ring.centre.y),
            ...measured,
          },
        ]
      : []
  })
  const kept = [...faces].flatMap(([ref, { centre, size: side }]) => (dimmed?.has(ref) ? [] : [square(centre, side)]))
  const around = rings.map(({ centre, radius }) => square(centre, radius * 2))
  const fights = callouts.filter(({ ref }) => !ref)
  const troops = stretches
    .flat()
    .filter(({ x, y }) => fights.some((fight) => Math.hypot(fight.x - x, fight.y - y) < TROOP))
    .map(({ x, y }) => square(at(x, y, SHOULDER), GROUND_RING))
  const noted = placeLabels(board, [...around, ...kept, ...plates, ...tools, ...troops], notes)
  const written = notes.flatMap(({ id, width, height }) => {
    const corner = noted.get(id)
    return corner ? [{ ...corner, width, height }] : []
  })

  const labels: LabelSpec[] = []
  for (const marker of markers) {
    const id = markerLabelId(marker.ref)
    const measured = size(id)
    const found = faces.get(marker.ref)
    if (!measured || !found) continue
    origins.set(id, at(marker.spot.x, marker.spot.y, raise(marker, marker.spot)))
    labels.push({ kind: "marker", id, centre: found.centre, radius: found.size / 2, ...measured })
  }

  for (const { ref, spots } of grounds) {
    const id = groundLabelId(ref)
    const measured = size(id)
    if (!measured || !spots[0]) continue
    origins.set(id, at(spots[0].x, spots[0].y))
    labels.push({ kind: "ground", id, centres: spots.map(({ x, y }) => at(x, y)), ...measured })
  }

  const stood = labels.flatMap(({ id }) => {
    const [origin, offset] = [origins.get(id), before?.get(id)]
    return origin && offset ? [[id, { x: origin.x + offset.x, y: origin.y + offset.y }] as const] : []
  })
  const corners = new Map([...noted, ...placeLabels(board, obstacles, labels, new Map(stood), written)])
  return new Map(
    [...corners].map(([id, corner]) => {
      const origin = origins.get(id) ?? { x: 0, y: 0 }
      return [id, { x: corner.x - origin.x, y: corner.y - origin.y }]
    }),
  )
}
