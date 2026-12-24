// Puts the whole model together from what the map says: its land, and a figure on every place an object has. No DOM and
// no drawing. Nothing here is a picture of the game: every shape is built by this code.

import { refOf, type MapContent, type MapObject } from "@aov/ui/lib/battle-map"
import { BUILDINGS } from "./buildings.ts"
import { heightAt, type Heights } from "../relief-ground.ts"
import { castOf, giantOf, laneFrom, lateKey, type Figure } from "./cast.ts"
import { CREATURES } from "./creatures.ts"
import { buildFields, groundHeight, MARGIN, readField, type Fields } from "./fields.ts"
import { buildGrass, buildLand } from "./land.ts"
import { newMesh, place, type Mesh } from "./mesh.ts"
import { pack, type Things } from "./things.ts"

export interface Model {
  /** The ground drawn from the outlines of the map, three numbers a point; none where the map has pictures of it. */
  drawn: { fields: Fields; land: { points: Float32Array; triangles: Uint32Array } } | null
  /** What stays in its place through the match. */
  things: Things
  /** The blades of the bushes. */
  grass: Things
  /**
   * What comes and goes, each round its own foot. The big monsters of the pits are named by the object they show, and the
   * later forms of a camp by that and their side.
   */
  figures: { key: string; things: Things }[]
  /** Where the buildings and the monsters of the jungle stand: which figure, and the place of the map it belongs to. */
  settled: Settled[]
}

export interface Settled {
  key: string
  ref: string
  x: number
  y: number
  /** A tower goes down into the ground, all else fades. */
  tower: boolean
}

const FIGURES = { ...BUILDINGS, ...CREATURES }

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

/** Builds the figures of a map, on the bare ground of its relief when `heights` are given, else with ground of our own. */
export function buildModel(content: MapContent, heights?: Heights | null): Model {
  const fields = heights ? null : buildFields(content)
  const mesh = newMesh()
  const grass = newMesh()
  const high = (x: number, y: number) =>
    heights ? heightAt(heights, x, y) : groundHeight(readField(fields!, "ground", 0, x, y))
  if (fields) buildLand(mesh, content, fields)
  buildGrass(grass, content, high, { painted: !!heights })
  const made = new Map<Figure, Mesh>()
  const meshOf = (figure: Figure) => {
    let found = made.get(figure)
    if (!found) made.set(figure, (found = FIGURES[figure]()))
    return found
  }
  // What the pictures of the ground show already is not built a second time.
  const piecesOf = (object: MapObject, red: boolean, lane = 0) =>
    castOf(object, red).flatMap(({ figure, turn = 0, size = 1, painted, down }) => {
      const shown = heights && painted ? painted : figure
      return shown === true ? [] : [{ shown, turn: down ? lane : turn, size }]
    })
  const putUp = (pieces: ReturnType<typeof piecesOf>) => {
    const figure = newMesh()
    for (const { shown, turn, size } of pieces) place(figure, meshOf(shown), [0, 0, 0], turn, size)
    return pack(figure)
  }
  // The towers of a side and the monsters of a kind share a figure, turned and sized alike.
  const figures = new Map<string, Things>()
  const settled: Settled[] = []
  for (const object of content.objects)
    for (const { x, y, side, key: spot } of object.positions) {
      const pieces = piecesOf(object, side ? side === "RED" : x > y, laneFrom(x, y))
      if (!pieces.length) continue
      const key = pieces.map(({ shown, turn, size }) => `${shown} ${turn} ${size}`).join()
      if (!figures.has(key)) figures.set(key, putUp(pieces))
      settled.push({ key, ref: refOf(object.code, spot), x, y, tower: object.glyph === "TOWER" })
    }
  for (const object of content.objects) {
    const cast = giantOf(object)
    // A later form of a camp has no place of its own: it stands in for the one that is settled there.
    if (!cast && object.category === "EPIC" && object.family)
      for (const side of ["BLUE", "RED"]) {
        const pieces = piecesOf(object, side === "RED")
        if (pieces.length) figures.set(lateKey(object.code, side), putUp(pieces))
      }
    if (!cast) continue
    const giant = newMesh()
    place(giant, meshOf(cast.figure), [0, 0, 0], cast.turn ?? 0, cast.size ?? 1)
    figures.set(object.code, pack(giant))
  }
  return {
    drawn: fields && { fields, land: buildGround(fields) },
    things: pack(mesh),
    grass: pack(grass),
    figures: [...figures].map(([key, things]) => ({ key, things })),
    settled,
  }
}
