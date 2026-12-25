// The buildings of the model: towers, main buildings and the gate (in files of their own) and the altars. Each is built once, round its own foot, and
// set down wherever the map has one. They face the reader (y grows towards them) and measure in percent of the map.

import { bead, round } from "./masonry.ts"
import { newMesh, PAINT, spun, vertex, type Color } from "./mesh.ts"
import { blueBase, redBase } from "./bases.ts"
import { gate } from "./portal.ts"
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

export const BUILDINGS = {
  blueTower,
  redTower,
  blueBase,
  redBase,
  blueAltar: () => altar([140, 158, 184], [206, 220, 236]),
  redAltar: () => altar([168, 122, 98], [244, 186, 132]),
  gate,
}
