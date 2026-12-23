// Puts the whole model together from what the map says: its land, and a figure on every place an object has. No DOM and
// no drawing. Nothing here is a picture of the game: every shape is built by this code.

import type { MapContent } from "@aov/ui/lib/battle-map"
import { BUILDINGS } from "./buildings.ts"
import { heightAt, type Heights } from "../relief-ground.ts"
import { castOf, giantOf, laneFrom, type Figure } from "./cast.ts"
import { CREATURES } from "./creatures.ts"
import { buildFields, groundHeight, MARGIN, readField, type Fields } from "./fields.ts"
import { buildGrass, buildLand } from "./land.ts"
import { newMesh, place, type Mesh } from "./mesh.ts"

export interface Model {
  /** The ground drawn from the outlines of the map, three numbers a point; none where the map has pictures of it. */
  drawn: { fields: Fields; land: { points: Float32Array; triangles: Uint32Array } } | null
  /** What stays in its place through the match. */
  things: Things
  /** The big monsters of the pits by the object they show, each round its own foot: they come, grow and give way. */
  giants: { code: string; things: Things }[]
}

/** Figures packed for the graphics card, 20 bytes a point: place, normal with the kind of paint, colour with its glow. */
export interface Things {
  points: ArrayBuffer
  triangles: Uint32Array
}

const FIGURES = { ...BUILDINGS, ...CREATURES }

/** The first wave waits by the outer tower of each lane: how far ahead of the tower each soldier stands. */
const WAVE = [
  ["Shield", 3.4],
  ["Gun", -1.6],
  ["Gun", -4.2],
] as const

function placeWaves(
  set: (figure: Figure, x: number, y: number, turn: number, size: number) => void,
  content: MapContent,
) {
  const towers = content.objects.filter(({ glyph }) => glyph === "TOWER").flatMap(({ positions }) => positions)
  for (const { path } of content.lanes) {
    if (path.length < 2) continue
    // The way of the lane in short steps, from the blue base to the red one.
    const way = path.slice(1).flatMap((to, index) => {
      const from = path[index]!
      const steps = Math.max(1, Math.round(Math.hypot(to.x - from.x, to.y - from.y) / 0.2))
      return Array.from({ length: steps }, (_, step) => ({
        x: from.x + ((to.x - from.x) * step) / steps,
        y: from.y + ((to.y - from.y) * step) / steps,
      }))
    })
    for (const side of ["blue", "red"] as const) {
      const ahead = side === "blue" ? 1 : -1
      // The outer tower is the one that stands furthest along the lane from its own base.
      const outer = towers
        .filter((tower) => (tower.side === "BLUE") === (side === "blue"))
        .map((tower) => {
          const far = way.map(({ x, y }) => Math.hypot(x - tower.x, y - tower.y))
          const near = Math.min(...far)
          return { near, at: far.indexOf(near) }
        })
        .filter(({ near }) => near < 5)
        .sort((a, b) => (b.at - a.at) * ahead)[0]
      if (!outer) continue
      for (const [walker, by] of WAVE) {
        const at = Math.round(outer.at + (by * ahead) / 0.2)
        const [spot, next] = [way[at], way[at + 5 * ahead]]
        if (!spot || !next) continue
        const turn = (Math.atan2(next.y - spot.y, next.x - spot.x) * 180) / Math.PI - 90
        set(`${side}${walker}`, spot.x, spot.y, turn, 0.8)
      }
    }
  }
}

function buildGround(fields: Fields): { points: Float32Array; triangles: Uint32Array } {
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
function pack({ points, normals, colors, paints, triangles }: Mesh): Things {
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

/** Builds the figures of a map, on the bare ground of its relief when `heights` are given, else with ground of our own. */
export function buildModel(content: MapContent, heights?: Heights | null): Model {
  const fields = heights ? null : buildFields(content)
  const mesh = newMesh()
  const high = (x: number, y: number) =>
    heights ? heightAt(heights, x, y) : groundHeight(readField(fields!, "ground", 0, x, y))
  if (fields) buildLand(mesh, content, fields)
  else buildGrass(mesh, content, high)
  const made = new Map<Figure, Mesh>()
  const set = (figure: Figure, x: number, y: number, turn: number, size: number) => {
    let found = made.get(figure)
    if (!found) made.set(figure, (found = FIGURES[figure]()))
    place(mesh, found, [x, y, Math.max(-0.25, high(x, y))], turn, size)
  }
  for (const object of content.objects)
    for (const { x, y, side } of object.positions) {
      const red = side ? side === "RED" : x > y
      for (const { figure, turn = 0, size = 1, painted, down } of castOf(object, red)) {
        // What the pictures of the ground show already is not built a second time.
        const shown = heights && painted ? painted : figure
        if (shown !== true) set(shown, x, y, down ? laneFrom(x, y) : turn, size)
      }
    }
  placeWaves(set, content)
  const giants = content.objects.flatMap((object) => {
    const cast = giantOf(object)
    if (!cast) return []
    const giant = newMesh()
    place(giant, FIGURES[cast.figure](), [0, 0, 0], cast.turn ?? 0, cast.size ?? 1)
    return [{ code: object.code, things: pack(giant) }]
  })
  return { drawn: fields && { fields, land: buildGround(fields) }, things: pack(mesh), giants }
}
