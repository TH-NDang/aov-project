// How the figures of the model reach the graphics card. No DOM and no drawing.

import type { Mesh } from "./mesh.ts"

/** Figures packed for the graphics card, 20 bytes a point: place, normal with the kind of paint, colour with its glow. */
export interface Things {
  points: ArrayBuffer
  triangles: Uint32Array
}

/** Packs a mesh the way the graphics card reads it. */
export function pack({ points, normals, colors, paints, triangles }: Mesh): Things {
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
