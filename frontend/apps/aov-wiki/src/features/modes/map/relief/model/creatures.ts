// The creatures of the model: each is sculpted once, standing on its own foot and facing the reader (y grows towards
// them), about as large as in the game. Sizes are in percent of the map.

import { bead, crystal } from "./masonry.ts"
import { bent, newMesh, PAINT, sheet, spike, spun, web, type Color, type Look, type Mesh, type Vec } from "./mesh.ts"
import { crab, firefly, frog, lizard, monkey, plated, rabbit } from "./beasts.ts"
import { GIANTS } from "./giants.ts"
import { blueGolem, nest, redGolem } from "./golems.ts"
import { eyes, pair, sculpt } from "./sculpt.ts"

const flat = PAINT.FACET

/** The small winged dragon over the pond in the lower corner. */
function hatchling() {
  const mesh = newMesh()
  const body: Color = [96, 206, 230]
  sculpt(
    mesh,
    [
      { from: [0, -0.2, 1.5], to: [0, 0.1, 2.15], size: [0.2, 0.28], color: body },
      { from: [0, 0.2, 2.4], to: [0, 0.4, 2.75], size: [0.17, 0.15], color: [226, 240, 246] },
      { from: [0, 0.45, 2.85], to: [0, 0.8, 2.72], size: [0.19, 0.09], color: body },
      ...pair({ from: [0.15, -0.1, 1.55], to: [0.3, 0.25, 1.2], size: [0.14, 0.07], color: body }),
    ],
    { melt: 0.12, cell: 0.075 },
  )
  bent(
    mesh,
    [
      [0, -0.2, 1.5],
      [0, -0.35, 1.0],
      [0.15, -0.1, 0.5],
      [0.1, 0.1, 0.15],
    ],
    (share) => 0.15 * (1 - share) + 0.03,
    { color: body },
    7,
    14,
  )
  for (const side of [-1, 1]) {
    const elbow: Vec = [side * 0.95, -0.35, 2.95]
    bent(
      mesh,
      [[side * 0.2, -0.05, 2.15], [side * 0.55, -0.25, 2.6], elbow, [side * 2.3, -0.3, 2.85]],
      (share) => 0.075 * (1 - share * 0.75),
      { color: [224, 234, 244] },
      5,
      12,
    )
    const tips: Vec[] = [
      [side * 2.5, -0.2, 2.75],
      [side * 2.05, 0.05, 1.75],
      [side * 1.25, 0.1, 1.3],
      [side * 0.25, 0, 1.7],
    ]
    for (const tip of tips.slice(1, 3))
      bent(mesh, [elbow, tip], (share) => 0.05 * (1 - share * 0.7), { color: [224, 234, 244] }, 5, 4)
    web(mesh, elbow, tips, (share) => ({
      color: [48 + share * 40, 140 + share * 90, 236],
      glow: 0.32,
      paint: PAINT.LEAF,
    }))
    spike(mesh, [side * 0.1, 0.4, 3.0], [side * 0.34, 0.05, 3.4], 0.06, { color: [212, 244, 250], paint: flat }, 4)
  }
  eyes(mesh, [0.1, 0.68, 2.9], 0.04, [255, 236, 150], 1)
  return mesh
}

/** Leaves in a rosette with a light floating over them; the picture of the ground shows the leaves already. */
function lightOverLeaves(mesh: Mesh, leaves: Color | null) {
  if (!leaves) return mesh
  rosette(mesh, 0.72, leaves, 11)
  rosette(mesh, 0.44, [leaves[0] * 1.5, leaves[1] * 1.35, leaves[2] * 1.4], 7)
  return mesh
}

/** It shows the jungle around to whoever takes it: a ring of light with a spark in its middle. */
function spiritEye(leaves: Color | null) {
  const mesh = newMesh()
  const [middle, wide] = [1.12, 0.42]
  const ring = Array.from({ length: 25 }, (_, step): Vec => {
    const turn = (step / 24) * 2 * Math.PI
    return [Math.cos(turn) * wide, -Math.sin(turn) * wide * 0.6, middle + Math.sin(turn) * wide * 0.8]
  })
  bent(mesh, ring, () => 0.045, { color: [120, 236, 190], glow: 1 }, 6, 48)
  crystal(mesh, [0, 0, middle - 0.18], 0.36, 0.11, { color: [230, 250, 255], glow: 1, paint: flat }, [0, 0])
  return lightOverLeaves(mesh, leaves)
}

/** It gives health: a star of ice that hangs over its leaves, open to the reader. */
function heal(leaves: Color | null) {
  const mesh = newMesh()
  const middle: Vec = [0, 0, 1.08]
  const point = (turn: number, far: number): Vec => {
    const by = (turn * Math.PI) / 180
    return [Math.cos(by) * far, -Math.sin(by) * far * 0.6, middle[2] + Math.sin(by) * far * 0.8]
  }
  for (let ray = 0; ray < 8; ray++) {
    const long = ray % 2 ? 0.36 : 0.5
    const turn = ray * 45 + 22
    const look: Look = { color: ray % 2 ? [96, 206, 255] : [186, 240, 255], glow: 1, paint: flat }
    spike(mesh, point(turn, long * 0.42), point(turn, long), 0.085, look, 4)
    spike(mesh, point(turn, long * 0.42), point(turn, 0.05), 0.085, look, 4)
  }
  bead(mesh, middle, 0.1, { color: [240, 252, 255], glow: 1 }, 1)
  return lightOverLeaves(mesh, leaves)
}

function rosette(mesh: Mesh, wide: number, color: Color, count: number) {
  for (let leaf = 0; leaf < count; leaf++) {
    const turn = (leaf / count) * 2 * Math.PI
    const far = wide * (leaf % 2 ? 0.72 : 1)
    sheet(
      mesh,
      [
        [0, 0, 0.1],
        [Math.cos(turn) * far * 0.55, Math.sin(turn) * far * 0.55, 0.24],
        [Math.cos(turn) * far, Math.sin(turn) * far, 0.1],
      ],
      (share) => wide * 0.24 * Math.sin(Math.PI * (0.14 + share * 0.82)),
      [-Math.sin(turn), Math.cos(turn), 0],
      { color, paint: PAINT.LEAF },
      { steps: 4, cup: 0.2 },
    )
  }
}

/** The soldiers of a wave: with a shield, with a gun, and on the cart that breaks towers. */
function soldier(kind: "shield" | "gun" | "cart", side: "blue" | "red") {
  const mesh = newMesh()
  const cloth: Color = side === "blue" ? [78, 160, 236] : [232, 88, 66]
  const deep: Color = side === "blue" ? [46, 108, 186] : [172, 54, 48]
  const metal: Color = [212, 214, 216]
  const y = kind === "cart" ? -0.35 : 0
  sculpt(
    mesh,
    [
      { from: [0, y, 0.2], to: [0, y, 0.72], size: [0.3, 0.2], color: deep },
      { from: [0, y + 0.03, 0.98], size: 0.21, color: cloth },
      { from: [0, y - 0.12, 1.12], to: [0, y - 0.24, 1.3], size: [0.13, 0.03], color: cloth },
      ...pair({ from: [0.22, y + 0.03, 0.68], to: [0.32, y + 0.26, 0.52], size: [0.09, 0.08], color: cloth }),
    ],
    { melt: 0.09, cell: 0.06 },
  )
  bead(mesh, [0, y + 0.17, 0.97], [0.13, 0.09, 0.1], { color: [40, 34, 44] }, 1)
  // The pale edge of the hood and the straps over the chest.
  bent(
    mesh,
    [
      [-0.17, y + 0.12, 0.82],
      [-0.19, y + 0.16, 1.02],
      [0, y + 0.17, 1.17],
      [0.19, y + 0.16, 1.02],
      [0.17, y + 0.12, 0.82],
    ],
    () => 0.035,
    { color: metal },
    5,
    12,
  )
  bent(
    mesh,
    [
      [-0.24, y + 0.06, 0.74],
      [0, y + 0.25, 0.62],
      [0.25, y + 0.1, 0.42],
    ],
    () => 0.045,
    { color: [236, 226, 206] },
    5,
    8,
  )
  eyes(mesh, [0.055, y + 0.25, 0.98], 0.028, side === "blue" ? [150, 226, 255] : [255, 206, 120], 1)
  if (kind === "shield") {
    spun(
      mesh,
      [-0.3, 0.32, 0.36],
      [
        [0.02, 0],
        [0.24, 0.12],
        [0.26, 0.3],
        [0.02, 0.52],
      ],
      9,
      { color: metal, paint: flat },
    )
    bead(mesh, [-0.3, 0.52, 0.62], 0.09, { color: cloth, glow: 0.3 }, 1)
    spike(mesh, [0.34, 0.28, 0.5], [0.42, 0.82, 0.86], 0.08, { color: metal, paint: flat }, 4)
  } else if (kind === "gun") {
    bent(
      mesh,
      [
        [0.12, 0.2, 0.58],
        [0.12, 0.62, 0.58],
      ],
      () => 0.12,
      { color: cloth },
      8,
      3,
    )
    bent(
      mesh,
      [
        [0.12, 0.6, 0.58],
        [0.12, 0.82, 0.58],
      ],
      (share) => 0.09 + share * 0.03,
      { color: metal },
      8,
      3,
    )
  } else {
    sheet(
      mesh,
      [
        [0, -0.75, 0.3],
        [0, 0.1, 0.42],
        [0, 1.15, 0.34],
      ],
      (share) => 0.4 * (1 - share ** 2.4) + 0.02,
      [1, 0, 0],
      { color: metal, paint: flat },
      { steps: 7, cup: 0.45, thick: 0.1 },
    )
    sheet(
      mesh,
      [
        [0, -0.1, 0.62],
        [0, 0.6, 0.6],
        [0, 1.25, 0.46],
      ],
      (share) => 0.24 * (1 - share) + 0.01,
      [1, 0, 0],
      { color: cloth, paint: flat },
      { steps: 5, cup: -0.6 },
    )
    for (const x of [-0.36, 0.36]) bead(mesh, [x, 0, 0.2], [0.07, 0.2, 0.2], { color: [92, 84, 88] }, 1)
  }
  return mesh
}

export const CREATURES = {
  ...GIANTS,
  blueGiant: blueGolem,
  redGiant: redGolem,
  blueNest: () => nest("blue"),
  redNest: () => nest("red"),
  monkey,
  rabbit,
  frog,
  lizard,
  crab,
  plated,
  firefly,
  hatchling,
  spiritEye: () => spiritEye([44, 112, 92]),
  spiritLight: () => spiritEye(null),
  heal: () => heal([34, 116, 112]),
  healLight: () => heal(null),
  blueShield: () => soldier("shield", "blue"),
  blueGun: () => soldier("gun", "blue"),
  blueCart: () => soldier("cart", "blue"),
  redShield: () => soldier("shield", "red"),
  redGun: () => soldier("gun", "red"),
  redCart: () => soldier("cart", "red"),
}
