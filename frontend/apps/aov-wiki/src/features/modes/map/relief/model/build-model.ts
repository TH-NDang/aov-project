// Puts the whole model together from what the map says: its land, and a figure on every place an object has. No DOM and
// no drawing. Nothing here is a picture of the game: every shape is built by this code.

import type { MapContent } from "@aov/ui/lib/battle-map"
import { BUILDINGS } from "./buildings.ts"
import { castOf, CREATURE, type Figure } from "./cast.ts"
import { CREATURES } from "./creatures.ts"
import { buildFields, groundHeight, MARGIN, readField, type Fields } from "./fields.ts"
import { buildLand } from "./land.ts"
import { newMesh, place, type Mesh } from "./mesh.ts"

export interface Model {
  fields: Fields
  /** The ground itself, three numbers a point. */
  land: { points: Float32Array; triangles: Uint32Array }
  /** Everything on it, 20 bytes a point: place, normal with the kind of paint, colour with its glow. */
  things: { points: ArrayBuffer; triangles: Uint32Array }
}

const FIGURES = { ...BUILDINGS, ...CREATURES }

/** Where the first waves meet: along each lane, how far from its middle, and who walks there. */
function placeWaves(
  set: (figure: Figure, x: number, y: number, turn: number, size: number) => void,
  content: MapContent,
) {
  const walkers = ["Shield", "Shield", "Gun", "Gun", "Cart"] as const
  for (const { path } of content.lanes) {
    if (path.length < 2) continue
    const lengths = path.map((point, index) =>
      index ? Math.hypot(point.x - path[index - 1]!.x, point.y - path[index - 1]!.y) : 0,
    )
    const whole = lengths.reduce((sum, value) => sum + value, 0)
    const at = (far: number) => {
      let left = far
      for (let index = 1; index < path.length; index++) {
        if (left <= lengths[index]! || index === path.length - 1) {
          const [a, b] = [path[index - 1]!, path[index]!]
          const share = left / (lengths[index]! || 1)
          return {
            x: a.x + (b.x - a.x) * share,
            y: a.y + (b.y - a.y) * share,
            dx: (b.x - a.x) / lengths[index]!,
            dy: (b.y - a.y) / lengths[index]!,
          }
        }
        left -= lengths[index]!
      }
      return null
    }
    for (const side of ["blue", "red"] as const)
      walkers.forEach((walker, index) => {
        const far = 2.4 + Math.floor((index + 1) / 2) * 1.5 + (index % 2) * 0.3
        const spot = at(whole / 2 + (side === "blue" ? -far : far))
        if (!spot) return
        const ahead = side === "blue" ? 1 : -1
        const across = index === 0 || walker === "Cart" ? 0 : index % 2 ? 0.75 : -0.75
        const turn = (Math.atan2(spot.dy * ahead, spot.dx * ahead) * 180) / Math.PI - 90
        set(`${side}${walker}`, spot.x - spot.dy * across, spot.y + spot.dx * across, turn, CREATURE)
      })
  }
}

function buildGround(fields: Fields): Model["land"] {
  const steps = 250
  const step = (100 + 2 * MARGIN) / steps
  const points = new Float32Array((steps + 1) ** 2 * 3)
  const triangles = new Uint32Array(steps * steps * 6)
  for (let row = 0, at = 0; row <= steps; row++)
    for (let column = 0; column <= steps; column++) {
      const x = column * step - MARGIN
      const y = row * step - MARGIN
      points[at++] = x
      points[at++] = y
      points[at++] = groundHeight(readField(fields, "ground", 0, x, y))
    }
  for (let row = 0, at = 0; row < steps; row++)
    for (let column = 0; column < steps; column++) {
      const corner = row * (steps + 1) + column
      triangles.set([corner, corner + 1, corner + steps + 1, corner + 1, corner + steps + 2, corner + steps + 1], at)
      at += 6
    }
  return { points, triangles }
}

/** Packs a mesh the way the graphics card reads it. */
function pack({ points, normals, colors, paints, triangles }: Mesh): Model["things"] {
  const count = paints.length
  const packed = new ArrayBuffer(count * 20)
  const places = new Float32Array(packed)
  const signed = new Int8Array(packed)
  const bytes = new Uint8ClampedArray(packed)
  for (let index = 0; index < count; index++) {
    for (let axis = 0; axis < 3; axis++) {
      places[index * 5 + axis] = points[index * 3 + axis]!
      signed[index * 20 + 12 + axis] = Math.round(normals[index * 3 + axis]! * 127)
    }
    signed[index * 20 + 15] = paints[index]!
    for (let part = 0; part < 4; part++) bytes[index * 20 + 16 + part] = colors[index * 4 + part]!
  }
  return { points: packed, triangles: new Uint32Array(triangles) }
}

export function buildModel(content: MapContent): Model {
  const fields = buildFields(content)
  const mesh = newMesh()
  buildLand(mesh, content, fields)
  const made = new Map<Figure, Mesh>()
  const set = (figure: Figure, x: number, y: number, turn: number, size: number) => {
    let found = made.get(figure)
    if (!found) made.set(figure, (found = FIGURES[figure]()))
    place(mesh, found, [x, y, Math.max(-0.25, groundHeight(readField(fields, "ground", 0, x, y)))], turn, size)
  }
  for (const object of content.objects)
    for (const { x, y, side } of object.positions) {
      const red = side ? side === "RED" : x > y
      for (const { figure, turn = 0, size = 1 } of castOf(object, red)) set(figure, x, y, turn, size)
    }
  placeWaves(set, content)
  return { fields, land: buildGround(fields), things: pack(mesh) }
}
