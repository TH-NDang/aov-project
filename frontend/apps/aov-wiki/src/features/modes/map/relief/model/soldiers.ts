// The soldiers of a wave and what a tower leaves behind when it falls. Dozens of them walk at once, each a few pixels
// large, so their shapes are plain. Each stands on its own foot and faces the reader; sizes are in percent of the map.

import { champion, grand } from "./champions.ts"
import { bead, beam, crystal } from "./masonry.ts"
import { bent, dice, newMesh, PAINT, spike, spun, stone, type Look, type Mesh, type Vec } from "./mesh.ts"
import { pack, type Things } from "./things.ts"
import { CLOTH, DARK, LEATHER, metal, plate, shoulder, type Side } from "./uniform.ts"

/** With a sword, a studded piece on each shoulder and a fair plume down its back. */
function melee(side: Side) {
  const mesh = newMesh()
  for (const way of [-1, 1])
    bent(
      mesh,
      [
        [way * 0.13, 0, 0.42],
        [way * 0.16, 0.06 * way, 0.04],
      ],
      () => 0.09,
      { color: way < 0 ? LEATHER : DARK },
      6,
      1,
    )
  spun(
    mesh,
    [0, 0, 0],
    [
      [0.36, 0.3],
      [0.3, 0.52],
      [0.22, 0.7],
    ],
    8,
    { color: CLOTH[side] },
  )
  bead(mesh, [0, 0, 0.7], [0.24, 0.22, 0.07], { color: [150, 56, 48] }, 1)
  bead(mesh, [0, 0, 0.88], [0.28, 0.23, 0.22], { color: CLOTH[side] }, 1)
  for (const way of [-1, 1]) {
    shoulder(mesh, [way * 0.34, 0, 0.98], 0.25, side, way, 0.14)
    const hand: Vec = way > 0 ? [0.44, 0.34, 0.58] : [-0.42, 0.16, 0.56]
    bent(mesh, [[way * 0.36, 0.02, 0.92], hand], () => 0.09, { color: CLOTH[side] }, 6, 1)
  }
  bead(mesh, [0, 0.07, 1.2], [0.17, 0.18, 0.19], { color: [226, 184, 146] }, 1)
  bead(mesh, [0, 0.02, 1.28], [0.21, 0.22, 0.17], plate(side), 1)
  bead(mesh, [0, 0.03, 1.22], [0.23, 0.23, 0.05], metal, 1)
  bent(
    mesh,
    [
      [0, -0.04, 1.44],
      [0, -0.3, 1.3],
      [0, -0.34, 0.86],
    ],
    (share) => 0.05 + Math.sin(share * Math.PI) * 0.08,
    { color: [232, 184, 116] },
    6,
    4,
  )
  beam(mesh, [0.44, 0.3, 0.56], [0.5, 1.02, 0.8], [1, 0, 0], [0.1, 0.03], [0.03, 0.02], metal)
  return mesh
}

/** In a wide robe with a drooping hood and a short thick gun. */
function ranged(side: Side) {
  const mesh = newMesh()
  const cloth: Look = { color: CLOTH[side] }
  spun(
    mesh,
    [0, 0, 0],
    [
      [0.38, 0],
      [0.45, 0.14],
      [0.36, 0.42],
      [0.24, 0.62],
      [0.32, 0.86],
      [0.16, 1.02],
    ],
    9,
    cloth,
  )
  spun(
    mesh,
    [0, 0, 0.88],
    [
      [0.32, 0],
      [0.41, 0.03],
      [0.4, 0.15],
      [0.26, 0.18],
    ],
    8,
    metal,
  )
  bent(
    mesh,
    [
      [0, 0.16, 1.06],
      [0, 0.06, 1.36],
      [0, -0.26, 1.3],
      [0, -0.44, 0.86],
    ],
    (share) => 0.25 - share * share * 0.21,
    plate(side, 0.04),
    8,
    5,
  )
  bead(mesh, [0, 0.27, 1.12], [0.15, 0.12, 0.15], { color: DARK }, 1)
  const [grip, mouth]: [Vec, Vec] = [
    [0.3, 0.16, 0.76],
    [0.36, 0.76, 1.08],
  ]
  bent(mesh, [[-0.32, 0.02, 0.86], [-0.2, 0.36, 0.72], grip], (share) => 0.11 + share * 0.03, cloth, 6, 3)
  bent(mesh, [[0.32, 0, 0.88], grip], () => 0.14, cloth, 6, 1)
  bent(mesh, [grip, mouth], (share) => 0.12 + share * 0.03, plate(side), 7, 2)
  bent(mesh, [mouth, [0.375, 0.92, 1.165]], () => 0.18, metal, 7, 1)
  return mesh
}

/** Behind a crossbow under one broad plate, that breaks towers. */
function crossbow(side: Side) {
  const mesh = newMesh()
  spun(
    mesh,
    [0, -0.5, 0],
    [
      [0.28, 0],
      [0.32, 0.24],
      [0.27, 0.6],
      [0.12, 0.84],
    ],
    8,
    { color: CLOTH[side] },
  )
  bead(mesh, [0, -0.48, 0.92], [0.22, 0.22, 0.2], plate(side), 1)
  bent(
    mesh,
    Array.from({ length: 9 }, (_, step): Vec => {
      const turn = (step / 8) * 2 * Math.PI
      return [Math.cos(turn) * 0.27, -0.48 + Math.sin(turn) * 0.27, 0.94]
    }),
    () => 0.06,
    metal,
    4,
    8,
  )
  // The plate widens and rises to a point at the front, over a pale frame on two legs; the bow sweeps back.
  const layer = (grow: number, high: number, look: Look) => {
    const widest: Vec = [0, 0.5, 0.96 + high]
    beam(mesh, [0, -0.3 - grow, 0.6 + high], widest, [1, 0, 0], [0.16 + grow, 0.46 + grow], [0.05, 0.05], look)
    beam(mesh, widest, [0, 1.12 + grow, 1.2 + high], [1, 0, 0], [0.46 + grow, 0.04], [0.05, 0.05], look)
  }
  layer(0.08, 0, metal)
  layer(0, 0.1, plate(side))
  beam(mesh, [0, -0.02, 0.84], [0, 0.48, 1.07], [1, 0, 0], [0.09, 0.24], [0.03, 0.03], { color: CLOTH[side] })
  for (const way of [-1, 1]) {
    beam(mesh, [way * 0.36, 0.42, 0.9], [way * 0.4, 0.6, 0.02], [1, 0, 0], [0.1, 0.05], [0.13, 0.07], metal)
    beam(mesh, [way * 0.2, -0.16, 0.64], [way * 0.82, -0.52, 0.62], [0, 1, 0], [0.12, 0.02], [0.05, 0.03], metal)
  }
  spike(mesh, [0, 1.0, 1.16], [0, 1.44, 1.5], 0.16, plate(side, 0.5), 4)
  return mesh
}

/** On a cart with a short thick barrel. */
function cannon(side: Side) {
  const mesh = newMesh()
  const disc = (x: number, far: number, size: number, look: Look) =>
    bent(
      mesh,
      [
        [x, 0, 0.34],
        [x + far, 0, 0.34],
      ],
      () => size,
      look,
      9,
      1,
    )
  beam(mesh, [0, -0.46, 0.34], [0, 0.46, 0.34], [1, 0, 0], [0.42, 0.42], [0.09, 0.09], metal)
  for (const way of [-1, 1]) {
    disc(way * 0.42, way * 0.14, 0.34, metal)
    disc(way * 0.53, way * 0.05, 0.24, { color: DARK })
    disc(way * 0.55, way * 0.05, 0.09, plate(side))
    beam(mesh, [way * 0.38, -0.1, 0.5], [way * 0.52, -0.14, 0.98], [0, 1, 0], [0.34, 0.2], [0.05, 0.04], plate(side, 0))
    beam(mesh, [way * 0.22, way * 0.5, 0.3], [way * 0.22, way * 0.56, 0.6], [1, 0, 0], [0.2, 0.16], [0.05, 0.03], metal)
  }
  bent(
    mesh,
    [
      [0, -0.16, 0.4],
      [0, -0.14, 0.78],
      [0, -0.12, 1.12],
    ],
    (share) => 0.33 - share * 0.1,
    { color: CLOTH[side] },
    9,
    3,
  )
  const crown: Vec[] = [
    [0, -0.12, 1.1],
    [0, -0.12, 1.24],
  ]
  bent(mesh, crown, (share) => 0.25 + share * 0.04, metal, 8, 1)
  bead(mesh, [0, -0.12, 1.24], [0.22, 0.22, 0.09], plate(side), 1)
  const [breech, mouth]: [Vec, Vec] = [
    [0.2, 0.06, 0.72],
    [0.24, 0.78, 1.04],
  ]
  bent(mesh, [breech, mouth], (share) => 0.21 + share * 0.05, plate(side), 8, 2)
  bent(
    mesh,
    [
      [0.215, 0.36, 0.855],
      [0.222, 0.5, 0.915],
    ],
    () => 0.28,
    metal,
    8,
    1,
  )
  bead(mesh, [0.242, 0.8, 1.05], [0.19, 0.06, 0.19], { color: DARK }, 1)
  return mesh
}

/** What is left where a tower stood: the stump of its foot and the stones round it. */
function ruin(side: Side) {
  const mesh = newMesh()
  const next = dice(side === "blue" ? 11 : 29)
  const look: Look = { color: side === "blue" ? [138, 148, 172] : [164, 142, 130], paint: PAINT.FACET }
  spun(
    mesh,
    [0, 0, 0],
    [
      [1.15, 0],
      [1.05, 0.34],
      [0.82, 0.38],
      [0.78, 0.86],
      [0.56, 0.7],
      [0.01, 0.42],
    ],
    9,
    look,
  )
  for (let index = 0; index < 9; index++) {
    const turn = (index / 9) * 2 * Math.PI + next() * 0.6
    const far = 1.0 + next() * 0.7
    const size = 0.2 + next() * 0.26
    const half: Vec = [size * 1.2, size, size * 0.8]
    stone(mesh, [Math.cos(turn) * far, Math.sin(turn) * far, size * 0.4], half, next() * 360, look, next, { cuts: 9 })
  }
  crystal(mesh, [0.2, 0.1, 0.42], 0.5, 0.16, plate(side, 0.5), [0.4, 0.2])
  return mesh
}

/** By the code the map gives each kind of soldier. */
const KINDS: Record<string, { make: (side: Side) => Mesh; size: number }> = {
  "linh-can-chien": { make: melee, size: 1.15 },
  "linh-danh-xa": { make: ranged, size: 1.1 },
  "no-cong-thanh": { make: crossbow, size: 1.15 },
  "phao-cong-thanh": { make: cannon, size: 1.15 },
  "linh-sieu-cap": { make: champion, size: 1.05 },
  "linh-sieu-cap-cuong-hoa": { make: grand, size: 1.1 },
}

/** The key of what is left of a fallen tower among the figures of the waves. */
export const RUIN = "ruin"

export interface SoldierFigure {
  /** `code.side` of a soldier, or what is left of a tower. */
  key: string
  things: Things
  size: number
}

/** Every figure the waves need. */
export function buildSoldiers(): SoldierFigure[] {
  return (["blue", "red"] as const).flatMap((side) => [
    ...Object.entries(KINDS).map(([code, { make, size }]) => ({
      key: `${code}.${side}`,
      things: pack(make(side)),
      size,
    })),
    { key: `${RUIN}.${side}`, things: pack(ruin(side)), size: 1 },
  ])
}
