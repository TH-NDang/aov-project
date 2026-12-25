// Building blocks of the 3D model of the map: one growing mesh, and the simple bodies everything in it is made of. No
// DOM and no drawing, so it runs under `node --test`. Coordinates are those of the map: x to the right, y towards the
// blue side's reader, z up, all in percent of the map.

export type Vec = readonly [number, number, number]
export type Color = readonly [number, number, number]

/** How the shader paints a surface (see model-gl.ts). */
export const PAINT = {
  /** Its own colour with soft light: skin, cloth, metal. */
  SMOOTH: 0,
  /** Hard facets with the grain of stone, moss on what looks up. */
  ROCK: 1,
  /** Leaves and blades: light shines through them. */
  LEAF: 2,
  /** Hard facets in its own colour: crystals and plates. */
  FACET: 3,
  /** The colours of the picture of the ground at the same place; its own colour only shades them, 128 being none. */
  PICTURED: 4,
} as const
export type Paint = (typeof PAINT)[keyof typeof PAINT]

export const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const scale = (a: Vec, by: number): Vec => [a[0] * by, a[1] * by, a[2] * by]
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
export const length = (a: Vec) => Math.hypot(a[0], a[1], a[2])
export const unit = (a: Vec): Vec => scale(a, 1 / (length(a) || 1))
export const mix = (a: Vec, b: Vec, share: number): Vec => add(scale(a, 1 - share), scale(b, share))

/** Even random numbers that are the same on every visit. */
export function dice(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = state
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

/** Points, their normals, colours and paints, and the triangles between them. */
export interface Mesh {
  points: number[]
  normals: number[]
  /** Red, green, blue and how much the surface shines by itself, 0 to 255. */
  colors: number[]
  paints: number[]
  triangles: number[]
}

export const newMesh = (): Mesh => ({ points: [], normals: [], colors: [], paints: [], triangles: [] })

export interface Look {
  color: Color
  /** How much it shines by itself, 0 to 1. */
  glow?: number
  paint?: Paint
}

export function vertex(mesh: Mesh, at: Vec, normal: Vec, { color, glow = 0, paint = PAINT.SMOOTH }: Look) {
  mesh.points.push(at[0], at[1], at[2])
  mesh.normals.push(normal[0], normal[1], normal[2])
  mesh.colors.push(color[0], color[1], color[2], glow * 255)
  mesh.paints.push(paint)
  return mesh.paints.length - 1
}

/**
 * Adds a copy of one mesh to another: turned round its foot by `turn` degrees, made `size` times as large and set down
 * at a place.
 */
export function place(into: Mesh, from: Mesh, at: Vec, turn = 0, size = 1, tint?: (color: Color) => Color) {
  const start = into.paints.length
  const c = Math.cos((turn * Math.PI) / 180)
  const s = Math.sin((turn * Math.PI) / 180)
  for (let index = 0; index < from.paints.length; index++) {
    const x = from.points[index * 3]! * size
    const y = from.points[index * 3 + 1]! * size
    into.points.push(at[0] + x * c - y * s, at[1] + x * s + y * c, at[2] + from.points[index * 3 + 2]! * size)
    const nx = from.normals[index * 3]!
    const ny = from.normals[index * 3 + 1]!
    into.normals.push(nx * c - ny * s, nx * s + ny * c, from.normals[index * 3 + 2]!)
    const color = from.colors.slice(index * 4, index * 4 + 4)
    if (tint) color.splice(0, 3, ...tint([color[0]!, color[1]!, color[2]!]))
    into.colors.push(...color)
    into.paints.push(from.paints[index]!)
  }
  for (const corner of from.triangles) into.triangles.push(start + corner)
}

/** Two directions across a third, all at right angles. */
function acrossOf(along: Vec): [Vec, Vec] {
  const helper: Vec = Math.abs(along[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]
  const u = unit(cross(helper, along))
  return [u, cross(along, u)]
}

let balls: { points: Vec[]; triangles: number[] }[] = []

/** A round ball of triangles; each step of `detail` has four times as many. */
export function ball(detail: number) {
  if (balls[detail]) return balls[detail]!
  const t = (1 + Math.sqrt(5)) / 2
  let points: Vec[] = (
    [
      [-1, t, 0],
      [1, t, 0],
      [-1, -t, 0],
      [1, -t, 0],
      [0, -1, t],
      [0, 1, t],
      [0, -1, -t],
      [0, 1, -t],
      [t, 0, -1],
      [t, 0, 1],
      [-t, 0, -1],
      [-t, 0, 1],
    ] as Vec[]
  ).map(unit)
  // prettier-ignore
  let triangles = [
    0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8,
    3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1,
  ]
  for (let step = 0; step < detail; step++) {
    const middles = new Map<string, number>()
    const next: number[] = []
    points = [...points]
    const middle = (a: number, b: number) => {
      const key = a < b ? `${a}:${b}` : `${b}:${a}`
      let found = middles.get(key)
      if (found == null) {
        found = points.length
        points.push(unit(mix(points[a]!, points[b]!, 0.5)))
        middles.set(key, found)
      }
      return found
    }
    for (let index = 0; index < triangles.length; index += 3) {
      const [a, b, c] = [triangles[index]!, triangles[index + 1]!, triangles[index + 2]!]
      const [ab, bc, ca] = [middle(a, b), middle(b, c), middle(c, a)]
      next.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca)
    }
    triangles = next
  }
  balls = [...balls]
  balls[detail] = { points, triangles }
  return balls[detail]!
}

/**
 * A stone: a block cut flat from all sides, stretched to `half` along its own axes and turned by `turn` degrees. Each
 * face is one flat piece, so its edges stay sharp from close by. Returns how high its top is over a place, or null
 * beside it.
 */
export function stone(
  mesh: Mesh,
  at: Vec,
  half: Vec,
  turn: number,
  look: Look,
  random: () => number,
  { cuts = 15, deep = 0.3 } = {},
): (x: number, y: number) => number | null {
  // The cuts are spread evenly round the stone, each a little off its place.
  const planes = Array.from({ length: cuts }, (_, index) => {
    const z = 1 - (2 * (index + 0.5)) / cuts
    const flat = Math.sqrt(1 - z * z)
    const round = index * 2.399963 + random() * 0.7
    const normal = unit([
      Math.cos(round) * flat + (random() - 0.5) * 0.5,
      Math.sin(round) * flat + (random() - 0.5) * 0.5,
      z + (random() - 0.5) * 0.4,
    ])
    return { normal, far: 1 - deep * random() }
  })
  const c = Math.cos((turn * Math.PI) / 180)
  const s = Math.sin((turn * Math.PI) / 180)
  planes.forEach(({ normal, far }, own) => {
    const [u, v] = acrossOf(normal)
    const middle = scale(normal, far)
    let face: Vec[] = [
      [-3, -3],
      [3, -3],
      [3, 3],
      [-3, 3],
    ].map(([a, b]) => add(middle, add(scale(u, a!), scale(v, b!))))
    planes.forEach((plane, index) => {
      if (index === own || face.length < 3) return
      const kept: Vec[] = []
      face.forEach((corner, at) => {
        const next = face[(at + 1) % face.length]!
        const here = dot(corner, plane.normal) - plane.far
        const there = dot(next, plane.normal) - plane.far
        if (here <= 0) kept.push(corner)
        if (here < 0 !== there < 0 && here !== there) kept.push(mix(corner, next, here / (here - there)))
      })
      face = kept
    })
    if (face.length < 3) return
    const slope = unit([normal[0] / half[0], normal[1] / half[1], normal[2] / half[2]])
    const out: Vec = [slope[0] * c - slope[1] * s, slope[0] * s + slope[1] * c, slope[2]]
    const start = mesh.paints.length
    for (const corner of face) {
      const [x, y, z] = [corner[0] * half[0], corner[1] * half[1], corner[2] * half[2]]
      vertex(mesh, [at[0] + x * c - y * s, at[1] + x * s + y * c, at[2] + z], out, look)
    }
    for (let corner = 2; corner < face.length; corner++) mesh.triangles.push(start, start + corner - 1, start + corner)
  })
  return (x, y) => {
    const u = ((x - at[0]) * c + (y - at[1]) * s) / half[0]
    const v = ((y - at[1]) * c - (x - at[0]) * s) / half[1]
    let high = Infinity
    let low = -Infinity
    for (const { normal, far } of planes) {
      const left = far - normal[0] * u - normal[1] * v
      if (normal[2] > 1e-6) high = Math.min(high, left / normal[2])
      else if (normal[2] < -1e-6) low = Math.max(low, left / normal[2])
      else if (left < 0) return null
    }
    return high > low ? at[2] + high * half[2] : null
  }
}

/**
 * A body spun round its axis from `profile`, pairs of radius and height; `sides` low gives a cut gem or a pillar.
 * `lean` moves its top sideways.
 */
export function spun(
  mesh: Mesh,
  at: Vec,
  profile: readonly (readonly [number, number])[],
  sides: number,
  look: Look | ((share: number) => Look),
  { twist = 0, lean = [0, 0], wave = 0 }: { twist?: number; lean?: readonly [number, number]; wave?: number } = {},
) {
  const start = mesh.paints.length
  const top = profile.at(-1)![1] || 1
  profile.forEach(([radius, height], ring) => {
    const share = profile.length > 1 ? ring / (profile.length - 1) : 0
    const style = typeof look === "function" ? look(share) : look
    const before = profile[Math.max(0, ring - 1)]!
    const after = profile[Math.min(profile.length - 1, ring + 1)]!
    const slope = unit([after[1] - before[1], 0, before[0] - after[0]])
    for (let side = 0; side < sides; side++) {
      const round = ((side + (ring % 2) * 0 + twist * share) / sides) * 2 * Math.PI
      const wide = radius * (1 + (side % 2 ? wave : -wave))
      const c = Math.cos(round)
      const s = Math.sin(round)
      const tilt = height / top
      vertex(
        mesh,
        [at[0] + c * wide + lean[0] * tilt, at[1] + s * wide + lean[1] * tilt, at[2] + height],
        [c * slope[0], s * slope[0], slope[2]],
        style,
      )
    }
  })
  for (let ring = 0; ring < profile.length - 1; ring++)
    for (let side = 0; side < sides; side++) {
      const a = start + ring * sides + side
      const b = start + ring * sides + ((side + 1) % sides)
      mesh.triangles.push(a, b, a + sides, b, b + sides, a + sides)
    }
}

/** A pointed body from `from` to `to`: a horn, a claw, a crystal. */
export function spike(
  mesh: Mesh,
  from: Vec,
  to: Vec,
  radius: number,
  look: Look | ((share: number) => Look),
  sides = 6,
) {
  bent(mesh, [from, mix(from, to, 0.5), to], (share) => radius * (1 - share) ** 0.8, look, sides)
}

/** A round body along a way through `way`, as thick as `radius` says at each share of it. */
export function bent(
  mesh: Mesh,
  way: readonly Vec[],
  radius: (share: number) => number,
  look: Look | ((share: number) => Look),
  sides = 8,
  steps = Math.max(4, way.length * 3),
) {
  const start = mesh.paints.length
  for (let step = 0; step <= steps; step++) {
    const share = step / steps
    const at = along(way, share)
    const ahead = unit(sub(along(way, Math.min(1, share + 0.02)), along(way, Math.max(0, share - 0.02))))
    const [u, v] = acrossOf(ahead)
    const style = typeof look === "function" ? look(share) : look
    const wide = Math.max(0.004, radius(share))
    for (let side = 0; side < sides; side++) {
      const round = (side / sides) * 2 * Math.PI
      const out = add(scale(u, Math.cos(round)), scale(v, Math.sin(round)))
      vertex(mesh, add(at, scale(out, wide)), out, style)
    }
  }
  for (let step = 0; step < steps; step++)
    for (let side = 0; side < sides; side++) {
      const a = start + step * sides + side
      const b = start + step * sides + ((side + 1) % sides)
      mesh.triangles.push(a, b, a + sides, b, b + sides, a + sides)
    }
}

/** A point on the smooth way through some points, from 0 to 1. */
export function along(way: readonly Vec[], share: number): Vec {
  if (way.length < 2) return way[0]!
  const at = Math.min(0.99999, Math.max(0, share)) * (way.length - 1)
  const index = Math.floor(at)
  const t = at - index
  const p1 = way[index]!
  const p2 = way[index + 1]!
  const p0 = way[index - 1] ?? sub(scale(p1, 2), p2)
  const p3 = way[index + 2] ?? sub(scale(p2, 2), p1)
  const axis = (n: 0 | 1 | 2) =>
    0.5 *
    (2 * p1[n] +
      (p2[n] - p0[n]) * t +
      (2 * p0[n] - 5 * p1[n] + 4 * p2[n] - p3[n]) * t * t +
      (3 * p1[n] - p0[n] - 3 * p2[n] + p3[n]) * t * t * t)
  return [axis(0), axis(1), axis(2)]
}

/** Where the reader looks from when the map opens. */
const READER: Vec = [0, 0.74, 0.67]

/**
 * A thin curved sheet along a way: a leaf, a petal, a wing's skin, a blade. `wide` gives half its width at each share,
 * `side` the direction across it, or "reader" to lie open to whoever looks at the map, and `cup` how far its edges fold
 * up from its middle.
 */
export function sheet(
  mesh: Mesh,
  way: readonly Vec[],
  wide: (share: number) => number,
  side: Vec | "reader",
  look: Look | ((share: number, across: number) => Look),
  { steps = 6, cup = 0, thick = 0 }: { steps?: number; cup?: number; thick?: number } = {},
) {
  const columns = cup || thick ? [-1, 0, 1] : [-1, 1]
  const start = mesh.paints.length
  for (let step = 0; step <= steps; step++) {
    const share = step / steps
    const at = along(way, share)
    const ahead = unit(sub(along(way, Math.min(1, share + 0.03)), along(way, Math.max(0, share - 0.03))))
    const face = unit(cross(ahead, side === "reader" ? cross(READER, ahead) : side))
    const across = unit(cross(face, ahead))
    const half = wide(share)
    for (const column of columns) {
      const up = cup * half * column * column + (column ? 0 : -thick * Math.min(1, half * 4))
      const style = typeof look === "function" ? look(share, column) : look
      const out = unit(add(scale(face, 1), scale(across, -column * (cup * 1.4 + (thick ? 0.5 : 0)))))
      vertex(mesh, add(at, add(scale(across, half * column), scale(face, up))), out, style)
    }
  }
  const row = columns.length
  for (let step = 0; step < steps; step++)
    for (let column = 0; column < row - 1; column++) {
      const a = start + step * row + column
      mesh.triangles.push(a, a + 1, a + row, a + 1, a + row + 1, a + row)
    }
}

/**
 * A solid drawn along a way from a cut that changes as it goes: a horn, a plate of bone, a blade of steel. `cut` gives
 * its corners at each share as pairs, how far to `side` and how far up from the way (up lies where the way crosses it); it runs smooth along the way and
 * keeps a sharp edge at every corner. The look may differ from one side of the cut to the next.
 */
export function carve(
  mesh: Mesh,
  way: readonly Vec[],
  side: Vec | ((share: number) => Vec),
  cut: (share: number) => readonly (readonly [number, number])[],
  look: Look | ((share: number, strip: number) => Look),
  steps = 14,
) {
  const rings = Array.from({ length: steps + 1 }, (_, step) => {
    const share = step / steps
    const at = along(way, share)
    const ahead = unit(sub(along(way, Math.min(1, share + 0.02)), along(way, Math.max(0, share - 0.02))))
    const up = unit(cross(ahead, typeof side === "function" ? side(share) : side))
    const across = cross(up, ahead)
    return { at, corners: cut(share).map(([far, high]) => add(at, add(scale(across, far), scale(up, high)))) }
  })
  const corners = rings[0]!.corners.length
  for (let strip = 0; strip < corners; strip++) {
    const next = (strip + 1) % corners
    const start = mesh.paints.length
    rings.forEach(({ at, corners: ring }, step) => {
      const [a, b] = [ring[strip]!, ring[next]!]
      const before = rings[Math.max(0, step - 1)]!
      const after = rings[Math.min(steps, step + 1)]!
      const middle = (from: typeof before) => mix(from.corners[strip]!, from.corners[next]!, 0.5)
      // Where the cut closes to a point its side has no width, so the one before it says which way it faces.
      const edge = length(sub(b, a)) > 1e-3 ? sub(b, a) : sub(before.corners[next]!, before.corners[strip]!)
      const face = unit(cross(sub(middle(after), middle(before)), edge))
      const out = dot(face, sub(mix(a, b, 0.5), at)) < 0 ? scale(face, -1) : face
      const style = typeof look === "function" ? look(step / steps, strip) : look
      vertex(mesh, a, out, style)
      vertex(mesh, b, out, style)
    })
    for (let step = 0; step < steps; step++) {
      const a = start + step * 2
      mesh.triangles.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
  }
}

/** The skin of a wing: stretched between bones that all start at one joint, hanging in a little between their tips. */
export function web(mesh: Mesh, joint: Vec, tips: readonly Vec[], look: (share: number) => Look, sag = 0.22) {
  const steps = 5
  for (let bone = 0; bone < tips.length - 1; bone++) {
    const [a, b] = [tips[bone]!, tips[bone + 1]!]
    const start = mesh.paints.length
    const face = unit(cross(sub(a, joint), sub(b, joint)))
    for (let out = 0; out <= steps; out++)
      for (let over = 0; over <= steps; over++) {
        const share = out / steps
        const across = over / steps
        const edge = mix(a, b, across)
        const pulled = 1 - sag * 4 * across * (1 - across)
        vertex(mesh, mix(joint, edge, share * pulled), face, look(share))
      }
    for (let out = 0; out < steps; out++)
      for (let over = 0; over < steps; over++) {
        const corner = start + out * (steps + 1) + over
        mesh.triangles.push(corner, corner + 1, corner + steps + 1, corner + 1, corner + steps + 2, corner + steps + 1)
      }
  }
}
