// What the buildings are made of: blocks, plates, beads and gems.

import { add, ball, cross, dot, mix, scale, spun, sub, unit, vertex, type Look, type Mesh, type Vec } from "./mesh.ts"

/** A place round the foot: which way, how far and how high. */
export const round = (turn: number, far: number, high: number): Vec => [
  Math.cos((turn * Math.PI) / 180) * far,
  Math.sin((turn * Math.PI) / 180) * far,
  high,
]

/** A ball of light or a smooth bead. */
export function bead(mesh: Mesh, at: Vec, size: number | Vec, look: Look, detail = 2) {
  const half = typeof size === "number" ? ([size, size, size] as const) : size
  const start = mesh.paints.length
  const { points, triangles } = ball(detail)
  for (const point of points)
    vertex(mesh, [at[0] + point[0] * half[0], at[1] + point[1] * half[1], at[2] + point[2] * half[2]], point, look)
  for (const corner of triangles) mesh.triangles.push(start + corner)
}

/** A pointed crystal standing on its foot. */
export function crystal(mesh: Mesh, at: Vec, high: number, wide: number, look: Look, lean: readonly [number, number]) {
  spun(
    mesh,
    at,
    [
      [wide * 0.55, 0],
      [wide, high * 0.42],
      [0.01, high],
    ],
    5,
    look,
    { lean, twist: 0.3 },
  )
}

/** A block with flat sides that narrows on its way: `side` is the direction across it, its size given at both ends. */
export function beam(
  mesh: Mesh,
  from: Vec,
  to: Vec,
  side: Vec,
  [wideFrom, wideTo]: readonly [number, number],
  [deepFrom, deepTo]: readonly [number, number],
  look: Look | ((face: number) => Look),
) {
  const ahead = unit(sub(to, from))
  const face = unit(cross(ahead, side))
  const across = unit(cross(face, ahead))
  const corner = (at: Vec, wide: number, deep: number, u: number, v: number) =>
    add(at, add(scale(across, u * wide), scale(face, v * deep)))
  const ring = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const
  ring.forEach(([u, v], index) => {
    const [nextU, nextV] = ring[(index + 1) % 4]!
    const out = unit(add(scale(across, u + nextU), scale(face, v + nextV)))
    quad(
      mesh,
      [
        corner(from, wideFrom, deepFrom, u, v),
        corner(from, wideFrom, deepFrom, nextU, nextV),
        corner(to, wideTo, deepTo, nextU, nextV),
        corner(to, wideTo, deepTo, u, v),
      ],
      out,
      typeof look === "function" ? look(index) : look,
    )
  })
  quad(
    mesh,
    ring.map(([u, v]) => corner(to, wideTo, deepTo, u, v)),
    ahead,
    typeof look === "function" ? look(4) : look,
  )
}

export function quad(mesh: Mesh, corners: readonly Vec[], normal: Vec, look: Look) {
  const [a, b, c, d] = corners.map((corner) => vertex(mesh, corner, normal, look)) as [number, number, number, number]
  mesh.triangles.push(a, b, c, a, c, d)
}

/** A flat face of any outline, turned away from the middle of what it belongs to. */
export function face(mesh: Mesh, corners: readonly [Vec, Vec, Vec, Vec], look: Look, out?: Vec) {
  const [a, b, , d] = corners
  const normal = unit(cross(sub(b, a), sub(d, a)))
  const away = out ?? mix(mix(corners[0], corners[1], 0.5), mix(corners[2], corners[3], 0.5), 0.5)
  quad(mesh, corners, dot(normal, [away[0], away[1], out ? out[2] : 0]) < 0 ? scale(normal, -1) : normal, look)
}

/** A flat plate of any outline round the foot, its rim a little narrower at the top. */
export function plate(mesh: Mesh, outline: readonly Vec[], low: number, high: number, look: Look, rim = 0.94) {
  const count = outline.length
  const middle = vertex(mesh, [0, 0, high], [0, 0, 1], look)
  outline.forEach((corner, index) => {
    const next = outline[(index + 1) % count]!
    const lower = ([x, y]: Vec): Vec => [x, y, low]
    const upper = ([x, y]: Vec): Vec => [x * rim, y * rim, high]
    quad(mesh, [lower(corner), lower(next), upper(next), upper(corner)], unit(add(corner, next)), look)
    const a = vertex(mesh, upper(corner), [0, 0, 1], look)
    const b = vertex(mesh, upper(next), [0, 0, 1], look)
    mesh.triangles.push(a, b, middle)
  })
}
