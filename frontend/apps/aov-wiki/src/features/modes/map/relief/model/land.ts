// The land of the model: stones where the map has walls, grass where it has bushes, and the wood and the wall round it.

import { terrainOf, type MapContent, type MapPoint } from "@aov/ui/lib/battle-map"
import { baseFloors, beyond, groundHeight, readField, type Fields } from "./fields.ts"
import { dice, PAINT, sheet, spun, stone, vertex, type Color, type Mesh, type Vec } from "./mesh.ts"

const STONE: Color = [148, 152, 150]
const DARK_STONE: Color = [112, 112, 138]
const BLUE_METAL: Color = [150, 172, 205]
const RED_STONE: Color = [176, 146, 122]

type Random = () => number

const shade = (color: Color, by: number): Color => [
  Math.min(255, color[0] * by),
  Math.min(255, color[1] * by),
  Math.min(255, color[2] * by),
]

/** Which stone a wall is made of: the smooth metal of the blue base, the warm stone of the red one, dark by the caves. */
function stoneOf(content: MapContent, fields: Fields, at: MapPoint): { color: Color; bare: boolean } {
  for (const floor of baseFloors(content))
    if (beyond(at.x, at.y, floor.outline) < 5)
      return { color: floor.side === "BLUE" ? BLUE_METAL : RED_STONE, bare: true }
  return readField(fields, "places", 2, at.x, at.y) < 8.5
    ? { color: at.x < 50 ? DARK_STONE : [166, 156, 134], bare: false }
    : { color: STONE, bare: false }
}

/**
 * Fills a wall's outline with stones: the largest that fits first, laid along the wall, then smaller ones into what is
 * left, so the wall keeps the shape it has in the game.
 */
function buildWall(mesh: Mesh, outline: readonly MapPoint[], look: { color: Color; bare: boolean }, random: Random) {
  const xs = outline.map((point) => point.x)
  const ys = outline.map((point) => point.y)
  const step = 0.36
  const free: { x: number; y: number; room: number }[] = []
  for (let y = Math.min(...ys); y <= Math.max(...ys); y += step)
    for (let x = Math.min(...xs); x <= Math.max(...xs); x += step) {
      const room = -beyond(x, y, outline)
      if (room > 0.12) free.push({ x, y, room })
    }
  const stones: { x: number; y: number; long: number; wide: number; turn: number; high: number }[] = []
  const tops: ((x: number, y: number) => number | null)[] = []
  for (let count = 0; count < 13 && free.length; count++) {
    const best = free.reduce((a, b) => (b.room > a.room ? b : a))
    if (best.room < (count < 3 ? 0.12 : 0.34)) break
    // The way the wall runs here: the direction its points nearby spread the most.
    let xx = 0
    let xy = 0
    let yy = 0
    for (const point of free) {
      const dx = point.x - best.x
      const dy = point.y - best.y
      if (dx * dx + dy * dy > (best.room * 3) ** 2) continue
      xx += dx * dx
      xy += dx * dy
      yy += dy * dy
    }
    const turn = Math.atan2(2 * xy, xx - yy) / 2
    const spread = Math.hypot(xx - yy, 2 * xy)
    const drawn = Math.sqrt((xx + yy + spread) / Math.max(1e-6, xx + yy - spread))
    let long = best.room * Math.min(2.5, Math.max(1.25, drawn * (1.05 + random() * 0.45)))
    // A long stone may not stick out of the wall it lies in.
    const ends = () =>
      Math.max(
        ...[-1, 1].map((end) =>
          beyond(best.x + Math.cos(turn) * long * end, best.y + Math.sin(turn) * long * end, outline),
        ),
      )
    while (long > best.room * 1.1 && ends() > 0.25) long *= 0.88
    const wide = best.room * 1.18
    const high = Math.min(3.1, (look.bare ? 1 : 0.9) + best.room * (0.95 + random() * 0.6))
    stones.push({ x: best.x, y: best.y, long, wide, turn, high })
    const c = Math.cos(turn)
    const s = Math.sin(turn)
    for (let index = free.length - 1; index >= 0; index--) {
      const dx = free[index]!.x - best.x
      const dy = free[index]!.y - best.y
      const u = (dx * c + dy * s) / (long * 0.86)
      const v = (dy * c - dx * s) / (wide * 0.92)
      if (u * u + v * v < 1) free.splice(index, 1)
    }
  }
  for (const each of stones) {
    const tint = shade(look.color, 0.86 + random() * 0.24)
    const top = stone(
      mesh,
      [each.x, each.y, each.high * 0.2],
      [each.long * 1.08, each.wide * 1.08, each.high * 0.88],
      (each.turn * 180) / Math.PI + (random() - 0.5) * 14,
      { color: tint, paint: look.bare ? PAINT.FACET : PAINT.ROCK },
      random,
      { cuts: each.wide > 0.8 ? 18 : 14, deep: look.bare ? 0.2 : 0.36 },
    )
    tops.push(top)
  }
  const top = (x: number, y: number) => {
    const found = tops.map((each) => each(x, y)).filter((high) => high != null)
    return found.length ? Math.max(...found) : null
  }
  return { stones, top }
}

/** A tuft of leaves over a round spot. */
function leaves(mesh: Mesh, at: Vec, radius: number, count: number, color: Color, random: Random) {
  for (let index = 0; index < count; index++) {
    const round = random() * 2 * Math.PI
    const up = random() ** 0.7
    const flat = Math.sqrt(1 - up * up)
    const out: Vec = [Math.cos(round) * flat, Math.sin(round) * flat, up * 0.85]
    const from: Vec = [at[0] + out[0] * radius * 0.55, at[1] + out[1] * radius * 0.55, at[2] + out[2] * radius * 0.5]
    const reach = radius * (0.38 + random() * 0.26)
    const to: Vec = [from[0] + out[0] * reach, from[1] + out[1] * reach, from[2] + (out[2] + 0.12) * reach]
    const tint = shade(color, 0.6 + up * 0.55 + random() * 0.2)
    sheet(
      mesh,
      [from, to],
      (share) => radius * 0.19 * Math.sin(Math.PI * (0.22 + share * 0.74)),
      [-Math.sin(round), Math.cos(round), (random() - 0.5) * 0.8],
      { color: tint, paint: PAINT.LEAF },
      { steps: 2 },
    )
  }
}

/** Tall blades standing over a bush's outline, leaning out from its middle. */
function buildBush(
  mesh: Mesh,
  outline: readonly MapPoint[],
  ground: (x: number, y: number) => number,
  random: Random,
  { painted = false } = {},
) {
  const xs = outline.map((point) => point.x)
  const ys = outline.map((point) => point.y)
  const step = 0.31
  const reach = Math.max(1, ...outline.map((point) => -beyond(point.x, point.y, outline)))
  for (let y = Math.min(...ys) - 0.2; y <= Math.max(...ys) + 0.2; y += step)
    for (let x = Math.min(...xs) - 0.2; x <= Math.max(...xs) + 0.2; x += step) {
      const px = x + (random() - 0.5) * step * 1.3
      const py = y + (random() - 0.5) * step * 1.3
      const edge = beyond(px, py, outline)
      if (edge > 0.12) continue
      const rise = ground(px, py)
      // A bush of the pictures is a low hill already: its blades start inside it and stand over its top.
      const foot = painted ? Math.min(rise, Math.max(0, rise) * 0.55) : rise
      const round = random() * 2 * Math.PI
      const high = painted
        ? (1.0 + random() * 0.75) * Math.min(1, 0.66 - edge * 0.5)
        : (1.25 + random() * 0.95) * Math.min(1, 0.72 - edge * 0.4) - foot * 0.6
      const lean = 0.22 + random() * 0.5 + (reach + edge) * 0.05
      const dx = Math.cos(round) * lean
      const dy = Math.sin(round) * lean
      const bright = 0.8 + random() * 0.4
      blade(mesh, [px, py, foot - 0.05], dx, dy, high, 0.085 + random() * 0.05, round, bright, painted)
    }
}

const ROOT: Color = [16, 74, 44]
const TIP: Color = [84, 168, 74]
/** What shades the colours of a picture not at all. */
const PLAIN = 128

function blade(
  mesh: Mesh,
  at: Vec,
  dx: number,
  dy: number,
  high: number,
  wide: number,
  round: number,
  bright: number,
  painted: boolean,
) {
  const start = mesh.paints.length
  const sx = -Math.sin(round) * wide
  const sy = Math.cos(round) * wide
  for (const share of [0, 0.5, 1]) {
    const bend = share * share
    const color = painted
      ? shade([PLAIN, PLAIN, PLAIN], 0.8 + share * 0.2 + bright * 0.12)
      : shade(
          [
            ROOT[0] + (TIP[0] - ROOT[0]) * share,
            ROOT[1] + (TIP[1] - ROOT[1]) * share,
            ROOT[2] + (TIP[2] - ROOT[2]) * share,
          ],
          bright,
        )
    const paint = painted ? PAINT.PICTURED : PAINT.LEAF
    const middle: Vec = [at[0] + dx * bend, at[1] + dy * bend, at[2] + high * (share - bend * 0.12)]
    const half = share === 1 ? 0 : 1 - share * 0.35
    const normal: Vec = [Math.cos(round) * 0.5, Math.sin(round) * 0.5, 0.75]
    vertex(mesh, [middle[0] - sx * half, middle[1] - sy * half, middle[2]], normal, { color, paint })
    if (half) vertex(mesh, [middle[0] + sx * half, middle[1] + sy * half, middle[2]], normal, { color, paint })
  }
  mesh.triangles.push(start, start + 1, start + 2, start + 1, start + 3, start + 2, start + 2, start + 3, start + 4)
}

/** A fir of three skirts, or the burnt tree of the red corner. */
function tree(mesh: Mesh, at: Vec, high: number, side: number, random: Random) {
  if (side > 1.35) {
    // Dry spikes round the red base.
    const color: Color = [150 + random() * 40, 58 + random() * 26, 40]
    spun(
      mesh,
      at,
      [
        [0.34 * high * 0.3, 0],
        [0.16 * high * 0.3, high * 0.5],
        [0.01, high],
      ],
      5,
      { color, paint: PAINT.FACET },
      {
        lean: [(random() - 0.5) * high * 0.4, (random() - 0.5) * high * 0.4],
      },
    )
    if (random() < 0.5) leaves(mesh, [at[0], at[1], high * 0.42], high * 0.3, 14, [168, 48, 40], random)
    return
  }
  const cold = 0.75 + random() * 0.4
  const color: Color = side < -0.35 ? [64 * cold, 112 * cold, 184 * cold] : [44 * cold, 124 * cold, 110 * cold]
  spun(
    mesh,
    at,
    [
      [0.13, 0],
      [0.09, high * 0.4],
    ],
    5,
    { color: [72, 58, 58] },
  )
  for (let skirt = 0; skirt < 3; skirt++) {
    const foot = high * (0.16 + skirt * 0.25)
    const wide = high * (0.3 - skirt * 0.075)
    spun(
      mesh,
      [at[0], at[1], at[2] + foot],
      [
        [wide, 0],
        [wide * 0.42, high * 0.2],
        [0.01, high * 0.36],
      ],
      9,
      (share) => ({ color: shade(color, 0.75 + share * 0.5), paint: PAINT.FACET }),
      { wave: 0.16, twist: random() },
    )
  }
}

/** The wall round the battlefield, one stone after another, and the wood behind it. */
function buildEdge(mesh: Mesh, random: Random) {
  for (let side = 0; side < 4; side++)
    for (let along = -2; along < 102;) {
      const long = 1.5 + random() * 1.4
      const out = 1.7 + random() * 0.5
      const middle = along + long * 0.8
      const x = side === 0 ? middle : side === 1 ? 100 + out : side === 2 ? middle : -out
      const y = side === 0 ? -out : side === 1 ? middle : side === 2 ? 100 + out : middle
      const red = x - y > 62
      const blue = x - y < -62
      const color: Color = red ? [150, 112, 98] : blue ? [122, 142, 182] : [122, 132, 142]
      stone(
        mesh,
        [x, y, 0.35],
        side % 2 ? [1.1, long, 1.3 + random() * 0.9] : [long, 1.1, 1.3 + random() * 0.9],
        (random() - 0.5) * 14,
        { color: shade(color, 0.85 + random() * 0.25), paint: PAINT.ROCK },
        random,
        { cuts: 13 },
      )
      if (random() < 0.3 && !red)
        leaves(mesh, [x, y, 1.35], 0.9, 40, random() < 0.75 ? [38, 124, 88] : [58, 106, 190], random)
      along += long * 1.45
    }
  for (let count = 0; count < 260; count++) {
    const far = 3.6 + random() ** 1.6 * 6
    const along = -8 + random() * 116
    const side = Math.floor(random() * 4)
    const x = side === 0 || side === 2 ? along : side === 1 ? 100 + far : -far
    const y = side === 1 || side === 3 ? along : side === 2 ? 100 + far : -far
    const corner = (x - y) / 100
    // The near side stays low, so the wood never stands in front of the map.
    const high = (side === 2 ? 1.8 : 3) + random() * (side === 2 ? 1 : 2.6)
    tree(mesh, [x, y, -0.2], high, corner * 1.9, random)
  }
}

/** Everything that grows or lies on the ground. */
export function buildLand(mesh: Mesh, content: MapContent, fields: Fields) {
  const random = dice(7)
  for (const { outline } of terrainOf(content, "WALL")) {
    const middle = outline.reduce((sum, point) => ({ x: sum.x + point.x, y: sum.y + point.y }), { x: 0, y: 0 })
    const look = stoneOf(content, fields, { x: middle.x / outline.length, y: middle.y / outline.length })
    const { stones, top } = buildWall(mesh, outline, look, random)
    if (look.bare) continue
    // Low plants in small groups on top of the wall, now and then blue ones.
    for (const each of stones.slice(0, 7)) {
      if (random() > 0.72) continue
      const blue = random() < 0.22
      const along = (random() - 0.5) * 1.2 * each.long
      const tufts = 2 + Math.floor(random() * 3 + each.wide)
      for (let tuft = 0; tuft < tufts; tuft++) {
        const x = each.x + Math.cos(each.turn) * along + (random() - 0.5) * each.wide * 1.3
        const y = each.y + Math.sin(each.turn) * along + (random() - 0.5) * each.wide * 1.3
        const high = top(x, y)
        if (high == null) continue
        const color: Color = blue ? [70, 118, 216] : random() < 0.3 ? [58, 146, 92] : [34, 120, 96]
        leaves(mesh, [x, y, high - 0.12], 0.42 + random() * 0.34, 30, color, random)
      }
    }
  }
  const ground = (x: number, y: number) => groundHeight(readField(fields, "ground", 0, x, y))
  for (const { outline } of terrainOf(content, "BUSH")) buildBush(mesh, outline, ground, random)
  buildEdge(mesh, random)
}

/** The grass of the bushes over a ground that has pictures: they show it from one side only, blades from all. */
export function buildGrass(mesh: Mesh, content: MapContent, ground: (x: number, y: number) => number) {
  const random = dice(7)
  for (const { outline } of terrainOf(content, "BUSH")) buildBush(mesh, outline, ground, random, { painted: true })
}
