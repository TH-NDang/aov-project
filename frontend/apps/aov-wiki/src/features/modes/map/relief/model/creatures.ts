// The creatures of the model: each is sculpted once, standing on its own foot and facing the reader (y grows towards
// them), about as large as in the game. Sizes are in percent of the map.

import { bead, crystal } from "./buildings.ts"
import { bent, dice, newMesh, PAINT, sheet, spike, spun, stone, web, type Color, type Mesh, type Vec } from "./mesh.ts"
import { sculpt, type Mass } from "./sculpt.ts"

/** The same mass on both sides of the body. */
const pair = (mass: Mass): Mass[] => {
  const flip = (at: Vec): Vec => [-at[0], at[1], at[2]]
  return [mass, { ...mass, from: flip(mass.from), ...(mass.to ? { to: flip(mass.to) } : null) }]
}
const flat = PAINT.FACET

/** Two eyes, a dark bead each with a small light in it. */
function eyes(mesh: Mesh, at: Vec, size: number, color: Color = [24, 20, 30], glow = 0) {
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

function caesar() {
  const mesh = newMesh()
  const hide: Color = [96, 92, 140]
  const dark: Color = [56, 50, 88]
  const bone: Color = [222, 212, 218]
  sculpt(
    mesh,
    [
      // The coils that lie in the pit, the neck and the head hanging forward from it.
      { from: [2.3, -0.4, 0.2], to: [1.2, -1.9, 0.35], size: [0.5, 0.72], color: dark },
      { from: [1.2, -1.9, 0.35], to: [-0.7, -1.9, 0.6], size: [0.72, 0.85], color: hide },
      { from: [-0.7, -1.9, 0.6], to: [-0.3, -1.3, 2.0], size: [0.85, 0.66], color: hide },
      { from: [-0.3, -1.3, 2.0], to: [0, -0.35, 3.0], size: [0.66, 0.58], color: hide },
      { from: [0, -0.2, 3.0], to: [0, 0.75, 2.45], size: [0.78, 0.62], color: hide },
      { from: [0, 0.75, 2.45], to: [0, 1.85, 1.35], size: [0.58, 0.2], color: hide, flat: [0.85, 1, 1] },
      { from: [0, 0.35, 2.0], to: [0, 1.35, 1.05], size: [0.42, 0.16], color: [196, 176, 190], flat: [0.9, 1, 1] },
      ...pair({ from: [0.45, 0.2, 2.75], to: [0.35, 0.95, 2.15], size: [0.3, 0.2], color: bone }),
    ],
    { melt: 0.34, cell: 0.125 },
  )
  for (const side of [-1, 1]) {
    // Long pale horns, a second shorter pair, and the bone plates of the face.
    bent(
      mesh,
      [
        [side * 0.46, -0.05, 3.3],
        [side * 0.85, -0.55, 4.2],
        [side * 1.0, -0.6, 5.3],
        [side * 0.72, -0.2, 6.3],
      ],
      (share) => 0.27 * (1 - share) ** 0.8,
      { color: bone, paint: flat },
      6,
      12,
    )
    bent(
      mesh,
      [
        [side * 0.62, 0.1, 2.9],
        [side * 1.2, -0.25, 3.35],
        [side * 1.55, -0.55, 4.1],
      ],
      (share) => 0.2 * (1 - share) ** 0.8,
      { color: [202, 190, 202], paint: flat },
      5,
      8,
    )
    sheet(
      mesh,
      [
        [side * 0.12, 2.05, 1.28],
        [side * 0.42, 1.35, 2.0],
        [side * 0.58, 0.55, 2.75],
        [side * 0.55, -0.05, 3.45],
      ],
      (share) => 0.17 + 0.13 * Math.sin(Math.PI * share),
      [0, 0.6, -0.8],
      { color: bone, paint: flat },
      { steps: 8, cup: 0.3 },
    )
    spike(mesh, [side * 0.5, 0.35, 2.05], [side * 0.72, 1.1, 1.05], 0.17, { color: bone, paint: flat }, 5)
    bead(mesh, [side * 0.52, 0.78, 2.72], [0.15, 0.24, 0.13], { color: [255, 96, 236], glow: 1 }, 1)
    for (let tooth = 0; tooth < 3; tooth++)
      spike(
        mesh,
        [side * (0.3 - tooth * 0.06), 1.15 + tooth * 0.24, 1.6 - tooth * 0.2],
        [side * (0.3 - tooth * 0.06), 1.2 + tooth * 0.24, 1.32 - tooth * 0.2],
        0.055,
        { color: bone },
        4,
      )
  }
  for (let fin = 0; fin < 5; fin++)
    spike(
      mesh,
      [0, -0.35 - fin * 0.32, 3.55 - fin * 0.42],
      [0, -0.85 - fin * 0.42, 4.15 - fin * 0.5],
      0.2,
      { color: dark, paint: flat },
      4,
    )
  // A folded wing behind the head: dark bone with violet skin between.
  const joint: Vec = [1.5, -1.6, 2.7]
  bent(mesh, [[0.5, -1.6, 1.6], [1.0, -1.75, 2.4], joint], () => 0.14, { color: dark }, 6, 6)
  const tips: Vec[] = [
    [3.3, -1.7, 2.1],
    [3.0, -0.7, 1.1],
    [2.2, 0.1, 0.55],
    [1.1, -0.6, 0.6],
  ]
  for (const tip of tips) bent(mesh, [joint, tip], (share) => 0.12 * (1 - share * 0.8), { color: dark }, 5, 4)
  web(mesh, joint, tips, (share) => ({
    color: [96 + share * 90, 44 + share * 26, 120 + share * 40],
    glow: 0.12 + share * 0.2,
    paint: PAINT.LEAF,
  }))
  bead(mesh, [-0.2, -1.05, 1.1], [0.24, 0.2, 0.24], { color: [240, 90, 255], glow: 1 })
  return mesh
}

/** The dragon that walks on two legs, a blade in each hand. */
function dragon() {
  const mesh = newMesh()
  const pale: Color = [220, 222, 220]
  const grey: Color = [96, 112, 124]
  const bronze: Color = [178, 126, 66]
  sculpt(
    mesh,
    [
      { from: [0, -0.1, 1.45], to: [0, 0.2, 2.35], size: [0.4, 0.55], color: pale, flat: [1.1, 0.85, 1] },
      { from: [0, 0.3, 2.6], to: [0, 0.75, 3.05], size: [0.27, 0.2], color: grey },
      { from: [0, 0.8, 3.1], to: [0, 1.25, 2.9], size: [0.27, 0.12], color: pale },
      ...pair({ from: [0.32, -0.05, 1.4], to: [0.58, 0.4, 0.95], size: [0.34, 0.22], color: pale }),
      ...pair({ from: [0.58, 0.4, 0.95], to: [0.6, 0.0, 0.35], size: [0.2, 0.12], color: grey }),
      ...pair({ from: [0.6, 0.0, 0.3], to: [0.64, 0.45, 0.1], size: [0.14, 0.12], color: grey }),
      ...pair({ from: [0.5, 0.25, 2.5], to: [1.15, 0.45, 2.3], size: [0.25, 0.16], color: grey }),
      ...pair({ from: [1.15, 0.45, 2.3], to: [1.6, 0.95, 2.15], size: [0.17, 0.14], color: grey }),
      { from: [0, -0.35, 1.35], to: [-0.35, -1.15, 0.85], size: [0.34, 0.24], color: pale },
    ],
    { melt: 0.24, cell: 0.1 },
  )
  bent(
    mesh,
    [
      [-0.3, -1.0, 0.92],
      [-0.9, -1.75, 0.5],
      [-1.9, -1.9, 0.28],
      [-2.8, -1.4, 0.3],
      [-3.3, -0.7, 0.42],
    ],
    (share) => 0.25 * (1 - share) + 0.05,
    (share) => ({ color: share < 0.55 ? pale : grey }),
    9,
    22,
  )
  spike(mesh, [-3.25, -0.8, 0.4], [-3.35, 0.05, 0.62], 0.16, { color: bronze, paint: flat }, 4)
  for (const side of [-1, 1]) {
    sheet(
      mesh,
      [
        [side * 1.55, 0.85, 2.15],
        [side * 2.2, 1.2, 2.15],
        [side * 3.0, 1.45, 2.35],
        [side * 3.55, 1.5, 2.65],
      ],
      (share) => 0.3 * (1 - share) ** 0.6 * (0.6 + share),
      [0, 0.7, -0.7],
      (share) => ({
        color: share < 0.25 ? grey : [232 - share * 20, 150 + share * 40, 74],
        glow: share * 0.35,
        paint: flat,
      }),
      { steps: 8, thick: 0.05 },
    )
    // Plates over the shoulders and the pale crown of horns.
    sheet(
      mesh,
      [
        [side * 0.3, 0.35, 2.85],
        [side * 0.75, 0.3, 2.95],
        [side * 1.15, 0.2, 2.6],
      ],
      (share) => 0.34 * Math.sin(Math.PI * (0.15 + share * 0.7)),
      [0, 1, 0.1],
      (_, across) => ({
        color: across ? bronze : [238, 232, 218],
        paint: flat,
      }),
      { steps: 5, cup: 0.3 },
    )
    bent(
      mesh,
      [
        [side * 0.14, 0.7, 3.3],
        [side * 0.5, 0.35, 3.6],
        [side * 0.62, 0.55, 4.05],
      ],
      (share) => 0.09 * (1 - share) + 0.01,
      { color: [236, 230, 216], paint: flat },
      5,
      7,
    )
    spike(mesh, [side * 0.16, 0.68, 3.25], [side * 0.55, 0.0, 3.4], 0.09, { color: bronze, paint: flat }, 4)
    for (const toe of [-0.12, 0, 0.12])
      spike(mesh, [side * 0.64 + toe, 0.5, 0.1], [side * 0.66 + toe * 1.6, 0.8, 0.02], 0.06, { color: [52, 60, 70] }, 4)
  }
  eyes(mesh, [0.14, 1.06, 3.08], 0.05, [255, 190, 90], 1)
  sheet(
    mesh,
    [
      [0, 0.86, 2.4],
      [0, 0.72, 1.9],
      [0, 0.4, 1.45],
    ],
    (share) => 0.3 - share * 0.14,
    [1, 0, 0],
    {
      color: bronze,
      paint: flat,
    },
    { steps: 4, cup: 0.25 },
  )
  return mesh
}

/** A giant of piled stones with a burning or frozen heart. */
function giant(kind: "blue" | "red") {
  const mesh = newMesh()
  const random = dice(kind === "blue" ? 11 : 12)
  const rock: Color = kind === "blue" ? [122, 148, 134] : [104, 122, 112]
  const heart: Color = kind === "blue" ? [74, 176, 255] : [255, 74, 48]
  const gold: Color = [212, 160, 84]
  const boulder = (at: Vec, half: Vec, turn = 0, color = rock) =>
    stone(mesh, at, half, turn, { color, paint: flat }, random, { cuts: 14, deep: 0.26 })
  bead(mesh, [0, 0.12, 1.55], [0.62, 0.55, 0.68], { color: heart, glow: 0.75 }, 1)
  boulder([0, -0.25, 1.7], [0.78, 0.55, 0.75])
  boulder([0, -0.05, 0.98], [0.5, 0.42, 0.36])
  boulder([0, 0.55, 2.2], [0.34, 0.32, 0.3])
  eyes(mesh, [0.14, 0.86, 2.24], 0.06, heart, 1)
  for (const side of [-1, 1]) {
    boulder([side * 0.95, 0.02, 2.12], [0.56, 0.52, 0.5], side * 20)
    boulder([side * 1.3, 0.35, 1.42], [0.36, 0.36, 0.46], side * 12)
    bead(mesh, [side * 1.38, 0.5, 0.95], [0.27, 0.27, 0.24], { color: heart, glow: 0.7 }, 1)
    boulder([side * 1.42, 0.62, 0.55], [0.48, 0.48, 0.46], side * 30)
    boulder([side * 0.48, 0.12, 0.42], [0.35, 0.4, 0.44])
    // Gold bands over the shoulders and round the fists.
    sheet(
      mesh,
      [
        [side * 0.42, 0.6, 2.2],
        [side * 0.78, 0.5, 2.62],
        [side * 1.12, 0.02, 2.76],
        [side * 1.2, -0.45, 2.35],
      ],
      () => 0.2,
      [side * 0.8, 0.5, -0.4],
      { color: gold, paint: flat },
      { steps: 6, thick: 0.08 },
    )
    bent(
      mesh,
      [
        [side * 1.05, 0.95, 0.72],
        [side * 1.45, 1.12, 0.8],
        [side * 1.85, 0.8, 0.74],
      ],
      () => 0.1,
      { color: gold, paint: flat },
      4,
      5,
    )
  }
  if (kind === "blue")
    for (const [x, y, z, high, lean] of [
      [-0.85, -0.1, 2.5, 0.95, -0.35],
      [0.9, -0.15, 2.5, 0.8, 0.35],
      [-0.3, -0.45, 2.3, 0.75, -0.1],
      [0.35, -0.5, 2.2, 0.7, 0.15],
    ] as const)
      crystal(mesh, [x, y, z], high, 0.19, { color: [86, 190, 255], glow: 0.55, paint: flat }, [lean, -0.15])
  else
    for (let index = 0; index < 6; index++)
      spike(
        mesh,
        [(index - 2.5) * 0.22, -0.45, 2.1],
        [(index - 2.5) * 0.36, -0.75, 2.7 + (index % 2) * 0.25],
        0.14,
        { color: heart, glow: 0.6, paint: flat },
        5,
      )
  return mesh
}

/** The nest a giant sleeps in: a vine with a flower of crystal, or a wall of red crystals. */
function nest(kind: "blue" | "red") {
  const mesh = newMesh()
  const random = dice(31)
  if (kind === "blue") {
    bent(
      mesh,
      [
        [2.9, 2.6, -0.2],
        [2.7, 1.2, 0.75],
        [2.8, -0.8, 0.95],
        [1.5, -2.3, 1.2],
        [-0.4, -2.5, 0.5],
        [-1.5, -2.2, -0.3],
      ],
      (share) => 0.52 * Math.sin(Math.PI * (0.16 + share * 0.72)),
      { color: [122, 150, 76] },
      10,
      26,
    )
    for (let leaf = 0; leaf < 14; leaf++) {
      const turn = (leaf / 14) * 2 * Math.PI + (leaf % 2) * 0.2
      const wide = leaf < 7 ? 0.62 : 0.36
      sheet(
        mesh,
        [
          [2.35, -1.2, 0.9],
          [2.35 + Math.cos(turn) * wide, -1.2 + Math.sin(turn) * wide, 1.35 + (leaf > 6 ? 0.25 : 0)],
          [2.35 + Math.cos(turn) * wide * 0.8, -1.2 + Math.sin(turn) * wide * 0.8, 1.85 + (leaf > 6 ? 0.2 : 0)],
        ],
        (share) => 0.27 * Math.sin(Math.PI * (0.15 + share * 0.8)),
        [-Math.sin(turn), Math.cos(turn), 0],
        { color: [116, 168, 255], glow: 0.5 },
        { steps: 5, cup: 0.3 },
      )
    }
    return mesh
  }
  for (let index = 0; index < 13; index++) {
    const turn = (-150 + index * 10 + random() * 9) * (Math.PI / 180)
    const far = 2.4 + random() * 1.1
    const large = random() ** 1.6
    crystal(
      mesh,
      [Math.cos(turn) * far, Math.sin(turn) * far, 0],
      0.8 + large * 2.6,
      0.24 + large * 0.34,
      {
        color: [255, 96 + random() * 50, 70],
        glow: 0.55,
        paint: flat,
      },
      [Math.cos(turn) * 0.35, Math.sin(turn) * 0.35],
    )
  }
  return mesh
}

function monkey() {
  const mesh = newMesh()
  const fur: Color = [232, 128, 62]
  const red: Color = [196, 78, 62]
  sculpt(
    mesh,
    [
      { from: [0, 0, 0.6], to: [0, 0.05, 1.25], size: [0.42, 0.34], color: fur },
      { from: [0, 0.27, 0.7], to: [0, 0.32, 1.2], size: [0.24, 0.2], color: [118, 92, 176] },
      { from: [0, 0.18, 1.72], size: 0.32, color: fur },
      { from: [0, 0.42, 1.64], size: 0.19, color: [244, 196, 150] },
      ...pair({ from: [0.38, 0.1, 1.2], to: [0.72, 0.25, 0.75], size: [0.15, 0.12], color: fur }),
      { from: [0.72, 0.25, 0.75], to: [0.66, 0.4, 1.9], size: [0.12, 0.15], color: red },
      { from: [-0.72, 0.25, 0.75], to: [-0.55, 0.62, 0.4], size: [0.12, 0.13], color: red },
      ...pair({ from: [0.28, 0.1, 0.4], to: [0.58, 0.5, 0.3], size: [0.22, 0.17], color: red }),
      ...pair({ from: [0.58, 0.5, 0.3], to: [0.4, 0.78, 0.1], size: [0.16, 0.12], color: red }),
    ],
    { melt: 0.16, cell: 0.075 },
  )
  bent(
    mesh,
    [
      [0, -0.3, 0.45],
      [-0.3, -0.9, 0.35],
      [-0.6, -1.0, 0.95],
      [-0.35, -0.95, 1.3],
    ],
    (share) => 0.09 - share * 0.03,
    { color: fur },
    6,
    12,
  )
  eyes(mesh, [0.12, 0.52, 1.76], 0.055)
  for (const turn of [-0.7, 0.1, 0.9])
    sheet(
      mesh,
      [
        [0, 0.25, 2.02],
        [Math.sin(turn) * 0.42, 0.05 - Math.cos(turn) * 0.25, 2.12],
        [Math.sin(turn) * 0.72, -0.1 - Math.cos(turn) * 0.5, 1.72],
      ],
      (share) => 0.26 * Math.sin(Math.PI * (0.2 + share * 0.76)),
      [Math.cos(turn), Math.sin(turn), 0],
      { color: [158, 224, 52], paint: PAINT.LEAF },
      { steps: 6, cup: 0.25 },
    )
  return mesh
}

function rabbit() {
  const mesh = newMesh()
  const pink: Color = [228, 178, 232]
  const white: Color = [250, 244, 250]
  sculpt(
    mesh,
    [
      { from: [0, -0.45, 0.55], to: [0, 0.1, 0.62], size: [0.42, 0.34], color: pink },
      { from: [0, 0.42, 1.02], size: 0.38, color: pink },
      { from: [0, 0.66, 0.92], size: 0.24, color: white },
      { from: [0, 0.3, 0.6], size: 0.26, color: [150, 232, 230] },
      ...pair({ from: [0.2, 0.25, 0.4], to: [0.2, 0.48, 0.1], size: [0.14, 0.11], color: white }),
      ...pair({ from: [0.32, -0.5, 0.35], to: [0.34, -0.2, 0.1], size: [0.24, 0.13], color: pink }),
      { from: [0, -0.92, 0.7], size: 0.18, color: white },
    ],
    { melt: 0.15, cell: 0.07 },
  )
  for (const side of [-1, 1]) {
    const tilt = side > 0 ? 1 : 0.65
    sheet(
      mesh,
      [
        [side * 0.17, 0.32, 1.3],
        [side * 0.4, 0.1, 1.9 * tilt + 0.3],
        [side * 0.95, -0.2, 2.35 * tilt + 0.2],
        [side * 1.6, -0.3, 2.75 * tilt],
      ],
      (share) => 0.1 + 0.24 * Math.sin(Math.PI * share ** 1.3) * (1 - share * 0.4),
      "reader",
      (share) => ({
        color: [232 - share * 140, 180 + share * 52, 234],
      }),
      { steps: 12, cup: 0.4, thick: 0.05 },
    )
  }
  eyes(mesh, [0.2, 0.72, 1.06], 0.075)
  bead(mesh, [0, 0.9, 0.94], 0.04, { color: [226, 110, 130] }, 1)
  return mesh
}

function frog() {
  const mesh = newMesh()
  const green: Color = [104, 208, 62]
  spun(
    mesh,
    [0, 0, 0],
    [
      [0.62, 0],
      [0.42, 0.35],
      [0.36, 0.8],
      [0.44, 1.05],
    ],
    11,
    { color: [156, 104, 58], paint: flat },
    { wave: 0.07 },
  )
  spun(
    mesh,
    [0, 0, 1.05],
    [
      [0.6, 0],
      [0.7, 0.08],
      [0.68, 0.18],
      [0.01, 0.2],
    ],
    13,
    (share) => ({ color: share > 0.5 ? [240, 214, 160] : [196, 128, 66] }),
    { wave: 0.04 },
  )
  sculpt(
    mesh,
    [
      { from: [0, -0.2, 1.5], to: [0, 0.2, 1.62], size: [0.27, 0.28], color: green },
      { from: [0, 0.22, 1.48], size: 0.24, color: [218, 236, 140] },
      ...pair({ from: [0.17, 0.2, 1.88], size: 0.11, color: green }),
      ...pair({ from: [0.26, -0.2, 1.42], to: [0.4, 0.08, 1.33], size: [0.15, 0.08], color: green }),
      ...pair({ from: [0.2, 0.28, 1.42], to: [0.28, 0.44, 1.3], size: [0.07, 0.06], color: [70, 176, 210] }),
    ],
    { melt: 0.1, cell: 0.055 },
  )
  eyes(mesh, [0.19, 0.28, 1.92], 0.07, [252, 206, 44], 0.6)
  bent(
    mesh,
    [
      [-0.1, 0.02, 1.9],
      [0, -0.2, 1.82],
      [0.06, -0.42, 1.6],
    ],
    () => 0.04,
    { color: [214, 74, 40] },
    5,
    6,
  )
  bent(
    mesh,
    [
      [-0.45, -0.15, 1.2],
      [-0.5, -0.2, 1.7],
      [-0.62, -0.25, 2.0],
    ],
    () => 0.035,
    { color: [78, 84, 170] },
    5,
    6,
  )
  for (const side of [-1, 1])
    sheet(
      mesh,
      [
        [-0.6, -0.25, 1.95],
        [-0.6 + side * 0.22, -0.25, 2.18],
        [-0.6 + side * 0.44, -0.2, 2.1],
      ],
      (share) => 0.12 * Math.sin(Math.PI * (0.1 + share * 0.88)),
      [0, 1, 0],
      { color: [130, 160, 246], paint: PAINT.LEAF },
    )
  return mesh
}

function lizard() {
  const mesh = newMesh()
  const gold: Color = [246, 180, 74]
  const red: Color = [214, 78, 66]
  sculpt(
    mesh,
    [
      { from: [0, -0.8, 0.55], to: [0, 0.2, 0.68], size: [0.3, 0.38], color: gold },
      { from: [0, 0.35, 0.52], size: 0.32, color: [246, 226, 196] },
      { from: [0, 0.7, 1.0], size: 0.34, color: gold },
      { from: [0, 0.98, 0.88], size: 0.2, color: gold },
      ...pair({ from: [0.3, 0.2, 0.62], to: [0.68, 0.4, 0.38], size: [0.2, 0.15], color: gold }),
      ...pair({ from: [0.68, 0.4, 0.38], to: [0.76, 0.72, 0.1], size: [0.15, 0.14], color: red }),
      ...pair({ from: [0.25, -0.75, 0.55], to: [0.68, -0.7, 0.38], size: [0.2, 0.14], color: gold }),
      ...pair({ from: [0.68, -0.7, 0.38], to: [0.8, -0.42, 0.1], size: [0.14, 0.13], color: red }),
    ],
    { melt: 0.16, cell: 0.075 },
  )
  bent(
    mesh,
    [
      [0, -0.8, 0.6],
      [0.05, -1.5, 0.65],
      [-0.35, -2.0, 1.0],
      [-1.0, -2.1, 1.25],
      [-1.5, -1.9, 1.05],
    ],
    (share) => 0.23 * (1 - share) + 0.03,
    (share) => ({
      color: share < 0.4 ? red : [170 - share * 70, 90 + share * 60, 130 + share * 60],
    }),
    8,
    18,
  )
  for (const side of [-1, 1])
    sheet(
      mesh,
      [
        [side * 0.18, 0.62, 1.22],
        [side * 0.42, 0.45, 1.6],
        [side * 0.5, 0.42, 2.05],
      ],
      (share) => 0.2 * (1 - share) + 0.01,
      "reader",
      { color: [250, 206, 96], paint: flat },
      { cup: 0.3 },
    )
  for (let stripe = 0; stripe < 4; stripe++)
    bent(
      mesh,
      [
        [-0.32, -0.75 + stripe * 0.26, 0.72],
        [0, -0.75 + stripe * 0.26, 0.98 + stripe * 0.03],
        [0.32, -0.75 + stripe * 0.26, 0.72],
      ],
      (share) => 0.05 * Math.sin(Math.PI * share),
      { color: [104, 86, 176] },
      5,
      8,
    )
  bead(mesh, [0, 0.98, 1.17], 0.1, { color: [190, 226, 255], glow: 0.7 }, 1)
  eyes(mesh, [0.18, 1.0, 1.02], 0.05)
  return mesh
}

function crab() {
  const mesh = newMesh()
  const shell: Color = [44, 122, 150]
  const edge: Color = [226, 190, 74]
  const leg: Color = [92, 56, 128]
  sculpt(
    mesh,
    [
      { from: [0, -0.1, 0.72], size: 0.55, color: shell, flat: [1, 1, 0.8] },
      { from: [0, 0.4, 0.62], size: 0.28, color: leg },
      ...pair({ from: [0.4, 0.35, 0.5], to: [0.78, 0.75, 0.42], size: [0.13, 0.11], color: leg }),
      ...pair({ from: [0.78, 0.75, 0.42], to: [0.5, 1.08, 0.3], size: [0.17, 0.11], color: [126, 62, 150] }),
      ...pair({ from: [0.45, 0, 0.5], to: [0.95, 0.12, 0.12], size: [0.1, 0.06], color: leg }),
      ...pair({ from: [0.45, -0.3, 0.5], to: [0.95, -0.35, 0.12], size: [0.1, 0.06], color: leg }),
    ],
    { melt: 0.12, cell: 0.075 },
  )
  // Pointed plates of shell, each with a gold edge.
  for (const [x, y, z, tx, ty, tz, wide] of [
    [0, 0.2, 1.0, 0, -0.9, 2.1, 0.46],
    [0.36, 0.05, 0.95, 0.9, -0.8, 1.75, 0.34],
    [-0.36, 0.05, 0.95, -0.9, -0.8, 1.75, 0.34],
    [0.45, 0.1, 0.75, 1.2, -0.35, 1.1, 0.28],
    [-0.45, 0.1, 0.75, -1.2, -0.35, 1.1, 0.28],
  ] as const)
    sheet(
      mesh,
      [
        [x, y, z],
        [(x + tx) / 2, (y + ty) / 2, (z + tz) / 2 + 0.18],
        [tx, ty, tz],
      ],
      (share) => wide * Math.sin(Math.PI * (0.25 + share * 0.74)),
      [Math.abs(tx) > 1 ? 0.2 : 1, 0.6 * Math.sign(-tx), 0],
      (share, across) => ({
        color: across || share > 0.85 ? edge : [38 + share * 30, 120 + share * 40, 156 + share * 30],
        paint: flat,
      }),
      { steps: 7, cup: 0.32, thick: 0.05 },
    )
  eyes(mesh, [0.14, 0.64, 0.74], 0.055, [255, 214, 90], 1)
  return mesh
}

/** The shaggy one: layers of long scales over a small body. */
function shaggy() {
  const mesh = newMesh()
  const teal: Color = [86, 146, 144]
  sculpt(
    mesh,
    [
      { from: [0, 0, 0.55], to: [0, 0.05, 1.35], size: [0.5, 0.42], color: [66, 114, 122] },
      ...pair({ from: [0.35, 0.3, 0.7], to: [0.6, 0.7, 0.45], size: [0.18, 0.13], color: teal }),
      ...pair({ from: [0.25, 0.15, 0.25], to: [0.28, 0.42, 0.1], size: [0.19, 0.14], color: teal }),
    ],
    { melt: 0.14, cell: 0.085 },
  )
  for (let row = 0; row < 5; row++) {
    const count = 11 - row
    for (let index = 0; index < count; index++) {
      const turn = ((index + (row % 2) * 0.5) / count) * 2 * Math.PI
      if (row < 3 && Math.sin(turn) > 0.86) continue
      const far = 0.6 - Math.abs(row - 1.4) * 0.09
      const z = 0.62 + row * 0.27
      sheet(
        mesh,
        [
          [Math.cos(turn) * far * 0.72, Math.sin(turn) * far * 0.72, z + 0.2],
          [Math.cos(turn) * (far + 0.12), Math.sin(turn) * (far + 0.12), z - 0.08],
          [Math.cos(turn) * (far + 0.2), Math.sin(turn) * (far + 0.2), z - 0.42],
        ],
        (share) => 0.25 * (1 - share * 0.75),
        [-Math.sin(turn), Math.cos(turn), 0],
        (share) => ({
          color: [70 + row * 14 + share * 60, 130 + row * 12 + share * 50, 132 + row * 8 + share * 30],
          paint: flat,
        }),
        { steps: 4, cup: 0.2 },
      )
    }
  }
  for (const side of [-1, 1])
    sheet(
      mesh,
      [
        [side * 0.2, 0.3, 1.72],
        [side * 0.62, 0.35, 1.75],
        [side * 0.8, 0.45, 1.1],
      ],
      (share) => 0.15 * Math.sin(Math.PI * (0.2 + share * 0.75)),
      [0, 1, 0.2],
      { color: [214, 226, 190] },
      { cup: 0.3 },
    )
  eyes(mesh, [0.14, 0.48, 1.42], 0.05, [255, 222, 120], 1)
  return mesh
}

/** The bug of light that hovers with its glowing seed. */
function firefly() {
  const mesh = newMesh()
  bead(mesh, [0, 0, 0.95], [0.38, 0.38, 0.36], { color: [84, 158, 96] })
  bead(mesh, [0, 0.13, 0.92], [0.3, 0.3, 0.29], { color: [92, 226, 255], glow: 1 })
  sculpt(
    mesh,
    [
      { from: [0, -0.1, 1.3], to: [0, 0.2, 1.5], size: [0.17, 0.2], color: [234, 240, 246] },
      { from: [0, 0.3, 1.55], size: 0.14, color: [206, 220, 236] },
    ],
    { melt: 0.1, cell: 0.06 },
  )
  for (const side of [-1, 1]) {
    sheet(
      mesh,
      [
        [side * 0.06, -0.05, 1.5],
        [side * 0.55, -0.4, 1.95],
        [side * 0.95, -0.75, 2.3],
      ],
      (share) => 0.19 * Math.sin(Math.PI * (0.08 + share * 0.86)),
      "reader",
      { color: [96, 176, 236], glow: 0.35, paint: PAINT.LEAF },
    )
    sheet(
      mesh,
      [
        [side * 0.06, -0.05, 1.42],
        [side * 0.6, -0.3, 1.55],
        [side * 1.15, -0.5, 1.6],
      ],
      (share) => 0.17 * Math.sin(Math.PI * (0.08 + share * 0.86)),
      "reader",
      { color: [70, 142, 214], glow: 0.3, paint: PAINT.LEAF },
    )
  }
  eyes(mesh, [0.08, 0.42, 1.58], 0.045)
  return mesh
}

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

/** The lamp-like dragonfly over a rosette of leaves that shows the jungle. */
function spiritEye() {
  const mesh = newMesh()
  rosette(mesh, 0.55, [52, 118, 92], 9)
  spun(
    mesh,
    [0, 0, 0.1],
    [
      [0.05, 0],
      [0.035, 1.0],
    ],
    6,
    { color: [150, 196, 255], glow: 0.7 },
  )
  for (const side of [-1, 1])
    for (const [z, high] of [
      [1.15, 0.28],
      [1.05, -0.05],
    ] as const)
      sheet(
        mesh,
        [
          [0, 0, z],
          [side * 0.35, 0, z + high * 0.6],
          [side * 0.72, 0, z + high],
        ],
        (share) => 0.12 * Math.sin(Math.PI * (0.1 + share * 0.85)),
        [0, 0.5, 1],
        { color: [206, 230, 255], glow: 0.95 },
      )
  bead(mesh, [0, 0, 1.12], [0.09, 0.09, 0.2], { color: [235, 246, 255], glow: 1 }, 1)
  return mesh
}

/** A star of ice over its leaves: it gives health. */
function heal() {
  const mesh = newMesh()
  rosette(mesh, 0.62, [38, 132, 98], 10)
  for (let arm = 0; arm < 8; arm++) {
    const turn = (arm / 8) * 2 * Math.PI
    const reach = arm % 2 ? 0.36 : 0.56
    const tip: Vec = [Math.cos(turn) * reach, 0.05, 1.05 + Math.sin(turn) * reach]
    sheet(
      mesh,
      [[0, 0, 1.05], [tip[0] * 0.6, 0.03, 1.05 + Math.sin(turn) * reach * 0.6], tip],
      (share) => 0.085 * Math.sin(Math.PI * (0.12 + share * 0.86)),
      [-Math.sin(turn), 0, Math.cos(turn)],
      { color: [136, 244, 255], glow: 0.95, paint: flat },
      { steps: 4, cup: 0.4 },
    )
  }
  bead(mesh, [0, 0, 1.05], 0.12, { color: [226, 255, 255], glow: 1 }, 1)
  return mesh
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
  caesar,
  dragon,
  blueGiant: () => giant("blue"),
  redGiant: () => giant("red"),
  blueNest: () => nest("blue"),
  redNest: () => nest("red"),
  monkey,
  rabbit,
  frog,
  lizard,
  crab,
  shaggy,
  firefly,
  hatchling,
  spiritEye,
  heal,
  blueShield: () => soldier("shield", "blue"),
  blueGun: () => soldier("gun", "blue"),
  blueCart: () => soldier("cart", "blue"),
  redShield: () => soldier("shield", "red"),
  redGun: () => soldier("gun", "red"),
  redCart: () => soldier("cart", "red"),
}
