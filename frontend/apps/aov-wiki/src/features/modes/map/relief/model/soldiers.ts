// The soldiers of a wave and what a tower leaves behind when it falls. Dozens of them walk at once, each a few pixels
// large, so their shapes are plain. Each stands on its own foot and faces the reader; sizes are in percent of the map.

import { bead, beam, crystal } from "./masonry.ts"
import { bent, dice, newMesh, PAINT, spike, spun, stone, type Color, type Look, type Mesh, type Vec } from "./mesh.ts"
import { pair, sculpt } from "./sculpt.ts"
import { pack, type Things } from "./things.ts"

type Side = "blue" | "red"

const flat = PAINT.FACET
const METAL: Color = [214, 208, 204]
const DARK: Color = [58, 54, 66]
const LEATHER: Color = [122, 92, 74]

/** The cloth of a side, and its bright plates. */
const CLOTH: Record<Side, Color> = { blue: [52, 104, 180], red: [168, 50, 46] }
const PLATE: Record<Side, Color> = { blue: [92, 178, 240], red: [246, 112, 74] }

const metal: Look = { color: METAL, paint: flat }
const plate = (side: Side, glow = 0.12): Look => ({ color: PLATE[side], paint: flat, glow })

/** A round plate with a pale rim and a stud, open towards `out`: a shoulder, a helmet or a shield. */
function boss(mesh: Mesh, at: Vec, size: number, side: Side, stud: Vec) {
  bead(mesh, at, size, { color: METAL }, 1)
  bead(mesh, [at[0] + stud[0] * 0.1, at[1] + stud[1] * 0.1, at[2] + size * 0.2], size * 0.92, plate(side), 1)
  spike(
    mesh,
    [at[0] + stud[0] * size * 0.8, at[1] + stud[1] * size * 0.8, at[2] + stud[2] * size * 0.8],
    [at[0] + stud[0] * size * 1.7, at[1] + stud[1] * size * 1.7, at[2] + stud[2] * size * 1.7],
    size * 0.34,
    metal,
    4,
  )
}

/** With a sword, a pointed helmet and one round shoulder plate. */
function melee(side: Side) {
  const mesh = newMesh()
  sculpt(
    mesh,
    [
      { from: [0, 0, 0.42], to: [0, 0.06, 0.92], size: [0.3, 0.24], color: CLOTH[side] },
      ...pair({ from: [0.14, 0, 0.36], to: [0.17, 0.08, 0.06], size: [0.13, 0.12], color: [132, 52, 44] }),
      { from: [0.3, 0.02, 0.86], to: [0.44, 0.36, 0.56], size: [0.12, 0.1], color: CLOTH[side] },
      { from: [-0.3, 0.02, 0.86], to: [-0.36, 0.32, 0.7], size: [0.12, 0.1], color: CLOTH[side] },
    ],
    { melt: 0.1, cell: 0.13 },
  )
  bead(mesh, [0, 0.12, 1.16], [0.2, 0.2, 0.2], { color: [226, 184, 146] }, 1)
  boss(mesh, [0, 0.08, 1.3], 0.25, side, [0, -0.15, 1])
  boss(mesh, [-0.36, 0, 0.98], 0.24, side, [-1, 0, 0.3])
  beam(mesh, [0.44, 0.34, 0.56], [0.5, 1.0, 0.76], [1, 0, 0], [0.09, 0.03], [0.03, 0.02], metal)
  return mesh
}

/** In a hooded robe with a short gun. */
function ranged(side: Side) {
  const mesh = newMesh()
  spun(
    mesh,
    [0, 0, 0],
    [
      [0.4, 0],
      [0.36, 0.2],
      [0.22, 0.52],
      [0.27, 0.86],
      [0.12, 1.02],
    ],
    8,
    { color: CLOTH[side] },
  )
  bead(mesh, [0, 0.04, 1.14], [0.22, 0.24, 0.24], { color: CLOTH[side] }, 1)
  spike(mesh, [0, -0.08, 1.22], [0, -0.34, 1.46], 0.16, { color: CLOTH[side] }, 5)
  bead(mesh, [0, 0.2, 1.1], [0.13, 0.1, 0.13], { color: DARK }, 1)
  beam(mesh, [-0.32, 0, 0.94], [0.32, 0, 0.94], [0, 1, 0], [0.17, 0.17], [0.05, 0.05], metal)
  const [grip, mouth]: [Vec, Vec] = [
    [0.2, 0.22, 0.74],
    [0.24, 0.72, 0.88],
  ]
  bent(mesh, [grip, mouth], () => 0.13, plate(side), 7, 2)
  bent(mesh, [mouth, [0.25, 0.86, 0.92]], () => 0.15, metal, 7, 2)
  return mesh
}

/** Behind a crossbow on wheels, long and pointed, that breaks towers. */
function crossbow(side: Side) {
  const mesh = newMesh()
  spun(
    mesh,
    [0, -0.42, 0],
    [
      [0.32, 0],
      [0.34, 0.24],
      [0.24, 0.62],
      [0.1, 0.84],
    ],
    8,
    { color: CLOTH[side] },
  )
  bead(mesh, [0, -0.4, 0.94], [0.2, 0.2, 0.2], { color: CLOTH[side] }, 1)
  bent(
    mesh,
    Array.from({ length: 9 }, (_, step): Vec => {
      const turn = (step / 8) * 2 * Math.PI
      return [Math.cos(turn) * 0.23, -0.4 + Math.sin(turn) * 0.23, 1.0]
    }),
    () => 0.05,
    metal,
    4,
    8,
  )
  // The bow: a bright blade over a pale frame, with the bolt before it.
  for (const way of [-1, 1]) {
    beam(mesh, [way * 0.16, -0.12, 0.62], [way * 0.03, 1.0, 0.7], [1, 0, 0], [0.22, 0.04], [0.09, 0.03], plate(side))
    beam(mesh, [way * 0.12, 0.3, 0.42], [way * 0.86, 0.02, 0.5], [0, 1, 0], [0.13, 0.05], [0.06, 0.03], metal)
    spun(
      mesh,
      [way * 0.36, 0.28, 0.24],
      [
        [0.01, -0.04],
        [0.24, 0],
        [0.01, 0.04],
      ],
      8,
      { color: DARK },
    )
  }
  spike(mesh, [0, 0.96, 0.7], [0, 1.36, 0.72], 0.12, { color: PLATE[side], paint: flat, glow: 0.6 }, 4)
  return mesh
}

/** On a cart with a short thick barrel. */
function cannon(side: Side) {
  const mesh = newMesh()
  beam(mesh, [0, -0.42, 0.34], [0, 0.46, 0.34], [1, 0, 0], [0.42, 0.42], [0.1, 0.1], metal)
  for (const way of [-1, 1]) {
    bent(
      mesh,
      [
        [way * 0.4, 0, 0.3],
        [way * 0.56, 0, 0.3],
      ],
      () => 0.3,
      { color: DARK },
      9,
      1,
    )
    bead(mesh, [way * 0.56, 0, 0.3], [0.05, 0.24, 0.24], metal, 1)
    beam(
      mesh,
      [way * 0.36, -0.2, 0.46],
      [way * 0.44, -0.2, 0.96],
      [0, 1, 0],
      [0.24, 0.16],
      [0.05, 0.04],
      plate(side, 0),
    )
  }
  bent(
    mesh,
    [
      [0, -0.2, 0.4],
      [0, -0.16, 1.02],
    ],
    (share) => 0.26 - share * 0.05,
    { color: CLOTH[side] },
    8,
    3,
  )
  bent(
    mesh,
    [
      [0, -0.16, 1.0],
      [0, -0.16, 1.16],
    ],
    () => 0.24,
    metal,
    7,
    1,
  )
  bead(mesh, [0, -0.16, 1.16], 0.17, plate(side), 1)
  bent(
    mesh,
    [
      [0.16, 0.05, 0.72],
      [0.18, 0.72, 0.98],
    ],
    (share) => 0.2 + share * 0.04,
    plate(side),
    8,
    2,
  )
  bent(
    mesh,
    [
      [0.17, 0.34, 0.83],
      [0.17, 0.46, 0.88],
    ],
    () => 0.26,
    metal,
    8,
    1,
  )
  bead(mesh, [0.18, 0.75, 0.99], [0.17, 0.05, 0.17], { color: DARK }, 1)
  return mesh
}

/** Twice as tall as the others: bent under its armour, with a tower shield and a mace. */
function champion(side: Side) {
  const mesh = newMesh()
  sculpt(
    mesh,
    [
      { from: [0, -0.16, 0.86], to: [0, 0.16, 1.52], size: [0.4, 0.5], color: CLOTH[side] },
      ...pair({ from: [0.24, -0.06, 0.66], to: [0.3, 0.1, 0.12], size: [0.2, 0.18], color: LEATHER }),
      { from: [0.56, 0.1, 1.5], to: [0.74, 0.5, 0.84], size: [0.24, 0.2], color: CLOTH[side] },
      { from: [-0.56, 0.1, 1.5], to: [-0.72, 0.5, 1.1], size: [0.24, 0.2], color: CLOTH[side] },
    ],
    { melt: 0.2, cell: 0.2 },
  )
  bead(mesh, [0, -0.06, 1.72], [0.52, 0.5, 0.42], plate(side), 1)
  bead(mesh, [0, 0.5, 1.72], [0.22, 0.24, 0.24], metal, 1)
  for (const way of [-1, 1]) {
    bead(mesh, [way * 0.62, 0.08, 1.6], [0.36, 0.36, 0.34], metal, 1)
    bead(mesh, [way * 0.66, 0.06, 1.7], [0.33, 0.33, 0.32], plate(side), 1)
    beam(mesh, [way * 0.14, 0.1, 2.06], [way * 0.2, 0.6, 1.84], [1, 0, 0], [0.1, 0.05], [0.04, 0.03], metal)
  }
  // The shield stands before its left side, the mace swings on its right.
  beam(mesh, [-0.92, 0.62, 0.36], [-0.98, 0.66, 2.0], [0.86, 0.5, 0], [0.3, 0.46], [0.07, 0.07], (face) =>
    face % 2 ? metal : { color: [104, 92, 94], paint: flat },
  )
  bent(
    mesh,
    [
      [0.74, 0.3, 0.66],
      [0.86, 1.12, 1.06],
    ],
    () => 0.07,
    { color: LEATHER },
    6,
    1,
  )
  bead(mesh, [0.88, 1.2, 1.1], 0.2, { color: [150, 136, 132], paint: flat }, 1)
  for (const [x, z] of [
    [0.26, 0],
    [-0.26, 0],
    [0, 0.26],
    [0, -0.26],
  ] as const)
    spike(mesh, [0.88, 1.2, 1.1], [0.88 + x, 1.26, 1.1 + z], 0.12, metal, 4)
  return mesh
}

/** The strongest of all: a ball of plates on two fists, each with a stud as large as a head. */
function grand(side: Side) {
  const mesh = newMesh()
  sculpt(
    mesh,
    [
      { from: [0, -0.1, 0.9], to: [0, 0.14, 1.5], size: [0.46, 0.5], color: CLOTH[side] },
      ...pair({ from: [0.26, -0.1, 0.66], to: [0.32, 0, 0.14], size: [0.22, 0.2], color: LEATHER }),
      ...pair({ from: [0.72, 0.1, 1.5], to: [0.94, 0.46, 0.66], size: [0.28, 0.26], color: DARK }),
    ],
    { melt: 0.2, cell: 0.21 },
  )
  bead(mesh, [0, 0.42, 1.56], [0.26, 0.24, 0.24], metal, 1)
  for (const x of [-0.1, 0.1]) bead(mesh, [x, 0.64, 1.6], 0.05, { color: PLATE[side], glow: 1 }, 0)
  bead(mesh, [0, 0, 1.96], [0.4, 0.42, 0.3], plate(side), 1)
  bent(
    mesh,
    [
      [0, -0.04, 2.14],
      [0, -0.1, 2.5],
    ],
    (share) => 0.19 - share * 0.07,
    metal,
    6,
    1,
  )
  for (const way of [-1, 1]) {
    bead(mesh, [way * 0.78, 0.02, 1.68], [0.5, 0.52, 0.46], metal, 1)
    bead(mesh, [way * 0.86, 0, 1.76], [0.47, 0.49, 0.45], plate(side), 1)
    bent(
      mesh,
      [
        [way * 1.2, 0, 1.86],
        [way * 1.5, 0, 2.02],
      ],
      (share) => 0.19 - share * 0.07,
      metal,
      6,
      1,
    )
    bead(mesh, [way * 1.0, 0.56, 0.42], [0.34, 0.38, 0.36], metal, 1)
    bead(mesh, [way * 1.06, 0.6, 0.46], [0.33, 0.35, 0.34], plate(side), 1)
  }
  return mesh
}

/** What is left where a tower stood: the stump of its foot and the stones round it. */
function ruin(side: Side) {
  const mesh = newMesh()
  const next = dice(side === "blue" ? 11 : 29)
  const look: Look = { color: side === "blue" ? [138, 148, 172] : [164, 142, 130], paint: flat }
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
  crystal(mesh, [0.2, 0.1, 0.42], 0.5, 0.16, { color: PLATE[side], glow: 0.5, paint: flat }, [0.4, 0.2])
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
