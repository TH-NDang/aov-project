// The buildings of the model: towers and main buildings (in files of their own), altars and the gate. Each is built once, round its own foot, and
// set down wherever the map has one. They face the reader (y grows towards them) and measure in percent of the map.

import { bead, crystal, round } from "./masonry.ts"
import { dice, newMesh, PAINT, spun, stone, vertex, type Color } from "./mesh.ts"
import { blueBase, redBase } from "./bases.ts"
import { blueTower, redTower } from "./towers.ts"

/** The altar: a crescent of metal let into the floor. */
function altar(color: Color, light: Color) {
  const mesh = newMesh()
  spun(
    mesh,
    [0, 0, 0],
    [
      [1.75, 0],
      [1.72, 0.1],
      [1.6, 0.14],
      [0.01, 0.14],
    ],
    44,
    { color },
  )
  for (const [far, thick, from, to] of [
    [1.3, 0.26, 130, 395],
    [0.78, 0.17, 160, 440],
  ] as const) {
    const start = mesh.paints.length
    const steps = 34
    for (let step = 0; step <= steps; step++) {
      const share = step / steps
      const wide = thick * Math.sin(Math.PI * share) ** 0.6
      const turn = from + (to - from) * share
      for (const [radius, high] of [
        [far - wide, 0.15],
        [far, 0.27],
        [far + wide, 0.15],
      ] as const)
        vertex(mesh, round(turn, radius, high), [0, 0, 1], { color: high > 0.2 ? light : color, paint: PAINT.FACET })
      if (step < steps)
        for (const offset of [0, 1]) {
          const a = start + step * 3 + offset
          mesh.triangles.push(a, a + 1, a + 3, a + 1, a + 4, a + 3)
        }
    }
  }
  bead(mesh, [0, 0, 0.18], [0.36, 0.36, 0.1], { color: light, glow: 0.7 })
  return mesh
}

/** The gate in the corner of the map: a broken ring of stone with violet light in it. */
function gate() {
  const mesh = newMesh()
  const random = dice(77)
  const middle = 2.0
  for (let index = 0; index < 9; index++) {
    const turn = (index * 40 - 60) * (Math.PI / 180)
    stone(
      mesh,
      [Math.cos(turn) * 1.75, 0, middle + Math.sin(turn) * 1.75],
      [0.62, 0.5, 0.52],
      0,
      { color: [150, 150, 186], paint: PAINT.ROCK },
      random,
      { cuts: 14 },
    )
  }
  spun(
    mesh,
    [0, 0, 0],
    [
      [1.8, 0],
      [1.5, 0.35],
      [1.1, 0.45],
    ],
    9,
    { color: [96, 86, 128], paint: PAINT.FACET },
  )
  bead(mesh, [0, 0, middle], [1.25, 0.12, 1.25], { color: [150, 54, 228], glow: 0.85 })
  bead(mesh, [0, 0.1, middle], [0.6, 0.12, 0.6], { color: [255, 170, 255], glow: 1 })
  for (let index = 0; index < 8; index++) {
    const turn = index * 45 + random() * 20
    crystal(
      mesh,
      round(turn, 1.7 + random() * 0.7, 0),
      0.9 + random() * 0.9,
      0.26,
      {
        color: [126, 58, 214],
        glow: 0.5,
        paint: PAINT.FACET,
      },
      [(random() - 0.5) * 0.8, (random() - 0.5) * 0.8],
    )
  }
  return mesh
}

export const BUILDINGS = {
  blueTower,
  redTower,
  blueBase,
  redBase,
  blueAltar: () => altar([140, 158, 184], [206, 220, 236]),
  redAltar: () => altar([168, 122, 98], [244, 186, 132]),
  gate,
}
