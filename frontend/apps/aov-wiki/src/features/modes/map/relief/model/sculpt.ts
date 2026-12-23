// Soft bodies for the creatures of the map: a few round masses melted into one skin. No DOM and no drawing.

import { bead } from "./buildings.ts"
import { add, dot, length, mix, scale, sub, unit, vertex, type Color, type Mesh, type Vec } from "./mesh.ts"

/** One mass of a body: from `from` to `to` with a radius at each end, squeezed by `flat` across the map's axes. */
export interface Mass {
  from: Vec
  to?: Vec
  /** The radius at `from` and at `to`. */
  size: number | readonly [number, number]
  color: Color
  glow?: number
  /** Makes it narrower along x, y or z than it is round. */
  flat?: Vec
}

/** How far a point is outside a mass, below 0 inside it. */
function distance(mass: Mass, at: Vec) {
  const [first, last] = typeof mass.size === "number" ? [mass.size, mass.size] : mass.size
  const flat = mass.flat ?? [1, 1, 1]
  const p: Vec = [(at[0] - mass.from[0]) / flat[0], (at[1] - mass.from[1]) / flat[1], (at[2] - mass.from[2]) / flat[2]]
  if (!mass.to) return (length(p) - first) * Math.min(...flat)
  const way: Vec = [
    (mass.to[0] - mass.from[0]) / flat[0],
    (mass.to[1] - mass.from[1]) / flat[1],
    (mass.to[2] - mass.from[2]) / flat[2],
  ]
  const share = Math.min(1, Math.max(0, dot(p, way) / (dot(way, way) || 1)))
  return (length(sub(p, scale(way, share))) - (first + (last - first) * share)) * Math.min(...flat)
}

/**
 * Melts masses into one skin and adds it to a mesh. `melt` is how wide the joints flow into each other and `cell` the
 * size of the triangles; every point takes the colour of the masses nearest to it.
 */
export function sculpt(mesh: Mesh, masses: readonly Mass[], { melt = 0.25, cell = 0.16 } = {}) {
  const low: [number, number, number] = [Infinity, Infinity, Infinity]
  const high: [number, number, number] = [-Infinity, -Infinity, -Infinity]
  for (const mass of masses) {
    const size = typeof mass.size === "number" ? mass.size : Math.max(...mass.size)
    for (const end of [mass.from, mass.to ?? mass.from])
      for (const axis of [0, 1, 2] as const) {
        const reach = size * (mass.flat?.[axis] ?? 1) + melt * 0.5 + cell * 1.5
        low[axis] = Math.min(low[axis], end[axis] - reach)
        high[axis] = Math.max(high[axis], end[axis] + reach)
      }
  }
  const count = [0, 1, 2].map((axis) => Math.ceil((high[axis]! - low[axis]!) / cell) + 1) as [number, number, number]
  const [nx, ny, nz] = count
  const field = (at: Vec) => {
    let found = Infinity
    for (const mass of masses) {
      const away = distance(mass, at)
      const near = Math.max(0, melt - Math.abs(found - away)) / melt
      found = Math.min(found, away) - near * near * melt * 0.25
    }
    return found
  }
  const values = new Float32Array(nx * ny * nz)
  let index = 0
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) values[index++] = field([low[0] + i * cell, low[1] + j * cell, low[2] + k * cell])

  // One point in every cell the skin passes through, in the middle of where it crosses the cell's edges.
  const corner = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1]
  // prettier-ignore
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]] as const
  const points = new Int32Array(values.length).fill(-1)
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const at = i + j * nx + k * nx * ny
        let sum: Vec = [0, 0, 0]
        let crossed = 0
        for (const [a, b] of edges) {
          const va = values[at + corner[a]!]!
          const vb = values[at + corner[b]!]!
          if (va < 0 === vb < 0) continue
          const share = va / (va - vb)
          const pa: Vec = [a & 1, (a >> 1) & 1, a >> 2]
          const pb: Vec = [b & 1, (b >> 1) & 1, b >> 2]
          sum = add(sum, mix(pa, pb, share))
          crossed++
        }
        if (!crossed) continue
        const spot: Vec = [
          low[0] + (i + sum[0] / crossed) * cell,
          low[1] + (j + sum[1] / crossed) * cell,
          low[2] + (k + sum[2] / crossed) * cell,
        ]
        const step = cell * 0.4
        const normal = unit([
          field(add(spot, [step, 0, 0])) - field(sub(spot, [step, 0, 0])),
          field(add(spot, [0, step, 0])) - field(sub(spot, [0, step, 0])),
          field(add(spot, [0, 0, step])) - field(sub(spot, [0, 0, step])),
        ])
        let red = 0
        let green = 0
        let blue = 0
        let glow = 0
        let total = 0
        for (const mass of masses) {
          const weight = 1 / (Math.max(0, distance(mass, spot)) + 0.03) ** 4
          red += mass.color[0] * weight
          green += mass.color[1] * weight
          blue += mass.color[2] * weight
          glow += (mass.glow ?? 0) * weight
          total += weight
        }
        points[at] = vertex(mesh, spot, normal, {
          color: [red / total, green / total, blue / total],
          glow: glow / total,
        })
      }

  // A square between the four cells round every edge the skin crosses.
  const steps = [1, nx, nx * ny]
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const at = i + j * nx + k * nx * ny
        for (let axis = 0; axis < 3; axis++) {
          if (values[at]! < 0 === values[at + steps[axis]!]! < 0) continue
          const u = steps[(axis + 1) % 3]!
          const v = steps[(axis + 2) % 3]!
          const [a, b, c, d] = [points[at]!, points[at - u]!, points[at - u - v]!, points[at - v]!]
          if (a < 0 || b < 0 || c < 0 || d < 0) continue
          mesh.triangles.push(a, b, c, a, c, d)
        }
      }
}

/** The same mass on both sides of the body. */
export const pair = (mass: Mass): Mass[] => {
  const flip = (at: Vec): Vec => [-at[0], at[1], at[2]]
  return [mass, { ...mass, from: flip(mass.from), ...(mass.to ? { to: flip(mass.to) } : null) }]
}
/** Two eyes, a dark bead each with a small light in it. */
export function eyes(mesh: Mesh, at: Vec, size: number, color: Color = [24, 20, 30], glow = 0) {
  for (const side of [-1, 1]) {
    bead(mesh, [at[0] * side, at[1], at[2]], size, { color, glow }, 1)
    if (!glow)
      bead(
        mesh,
        [at[0] * side + size * 0.3, at[1] + size * 0.75, at[2] + size * 0.45],
        size * 0.3,
        { color: [255, 255, 255], glow: 1 },
        1,
      )
  }
}
