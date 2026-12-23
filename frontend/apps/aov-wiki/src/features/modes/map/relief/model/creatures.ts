// The creatures of the model: each is sculpted once, standing on its own foot and facing the reader (y grows towards
// them), about as large as in the game. Sizes are in percent of the map.

import { bead, crystal } from "./buildings.ts"
import {
  bent,
  carve,
  dice,
  newMesh,
  PAINT,
  sheet,
  spike,
  spun,
  stone,
  web,
  type Color,
  type Mesh,
  type Vec,
} from "./mesh.ts"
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

/** The width of a plate that swells from a point and runs out into another, `top` as its share of the way. */
const swell = (share: number, most: number, top: number) =>
  most * (share < top ? Math.sin(((share / top) * Math.PI) / 2) : Math.cos((((share - top) / (1 - top)) * Math.PI) / 2))

/** The colours that tell the forms of Caesar apart. */
interface CaesarLook {
  hide: Color
  bone: Color
  steel: Color
  light: Color
}

/**
 * Caesar: a huge skull rearing out of its pit with the mouth wide open. Two plates of bone start at the tip of the beak,
 * widen over the eyes and run back into long horns; below hangs the jaw with a blade of steel along each side.
 */
function caesar({ hide, bone, steel, light }: CaesarLook) {
  const mesh = newMesh()
  const darker = (color: Color, by = 0.72): Color => [color[0] * by, color[1] * by, color[2] * by]
  sculpt(
    mesh,
    [
      { from: [0, -1.25, 4.55], to: [0, -0.1, 4.35], size: [0.98, 0.72], color: hide, flat: [0.95, 1, 0.9] },
      { from: [0, -0.1, 4.3], to: [0, 1.7, 3.62], size: [0.66, 0.16], color: hide, flat: [0.9, 1, 0.9] },
      { from: [0, -1.5, 4.0], to: [0, -1.2, 2.6], size: [0.6, 0.42], color: darker(hide, 0.6) },
      { from: [0, -1.2, 2.6], to: [0, -0.6, 1.2], size: [0.42, 0.34], color: [92, 52, 96] },
      { from: [0, -0.9, 0.9], to: [0, 0.35, 0.35], size: [0.5, 0.26], color: darker(steel, 0.6), flat: [1.1, 1, 0.8] },
    ],
    { melt: 0.3, cell: 0.13 },
  )
  // The hide lies in long pleats from the brow over the dome.
  for (const lean of [-0.9, -0.45, 0, 0.45, 0.9])
    carve(
      mesh,
      [
        [lean * 0.2, 1.55, 3.72],
        [lean * 0.55, 0.4, 4.62],
        [lean * 0.86, -0.7, 5.32],
        [lean * 0.95, -1.7, 5.3],
        [lean * 0.7, -2.35, 4.5],
      ],
      [1, 0, lean * 0.8],
      (share) => {
        const wide = swell(share, 0.3, 0.55)
        return [
          [-wide, -0.14],
          [-wide * 0.35, 0.09],
          [wide, -0.02],
          [wide, -0.14],
        ]
      },
      (_, strip) => ({ color: strip === 0 ? darker(hide, 0.82) : hide }),
      12,
    )
  carve(
    mesh,
    [
      [0, -1.5, 5.2],
      [0, -2.05, 5.75],
      [0, -2.6, 6.5],
    ],
    [0, 1, 0.6],
    (share) => {
      const wide = 0.36 * (1 - share)
      return [
        [-wide, 0],
        [0, 0.1 * (1 - share)],
        [wide, 0],
        [0, -0.1 * (1 - share)],
      ]
    },
    { color: darker(hide, 0.7) },
    6,
  )
  crystal(mesh, [0, 0.3, 4.72], 0.8, 0.25, { color: light, glow: 0.95, paint: flat }, [0, -0.5])
  for (const side of [-1, 1]) {
    // The plate from the beak over the eye, on into the horn: broad and flat, with one ridge along it.
    carve(
      mesh,
      [
        [side * 0.04, 2.55, 3.25],
        [side * 0.42, 1.4, 3.8],
        [side * 0.92, 0.25, 4.28],
        [side * 1.36, -0.85, 4.68],
        [side * 1.86, -1.75, 5.05],
        [side * 2.46, -2.5, 5.6],
        [side * 2.92, -3.05, 6.4],
      ],
      [side * 0.72, 0.3, -0.62],
      (share) => {
        const wide = 0.02 + swell(share, 0.58, 0.36) * (1 - 0.35 * Math.max(0, share - 0.5))
        const thick = 0.02 + swell(share, 0.24, 0.4)
        return [
          [-wide * 0.85, 0],
          [-wide * 0.1, thick],
          [wide * 0.55, thick * 0.75],
          [wide, -thick * 0.3],
          [0, -thick],
        ]
      },
      (share, strip) => {
        const age = share > 0.7 ? 1.06 : 1 - Math.max(0, 0.12 - share) * 1.2
        return { color: strip === 0 ? darker(bone, 0.9 * age) : strip > 2 ? darker(bone, 0.66) : darker(bone, age) }
      },
      26,
    )
    // A lip of bone over the brow, and the cheek that hangs from it to a point.
    carve(
      mesh,
      [
        [side * 0.72, 0.85, 4.28],
        [side * 1.12, -0.1, 4.62],
        [side * 1.42, -0.95, 4.86],
      ],
      [side * 0.72, 0.3, -0.62],
      (share) => {
        const wide = swell(share, 0.14, 0.5) + 0.01
        return [
          [-wide, 0],
          [0, 0.12],
          [wide * 1.8, 0],
        ]
      },
      { color: darker(bone, 1.07) },
      7,
    )
    carve(
      mesh,
      [
        [side * 0.85, 0.35, 3.95],
        [side * 1.0, -0.25, 3.3],
        [side * 0.92, -0.62, 2.45],
      ],
      [0, 1, 0.2],
      (share) => {
        const wide = 0.62 * (1 - share) + 0.01
        return [
          [-wide, 0],
          [0, 0.08],
          [wide, 0],
          [0, -0.08],
        ]
      },
      (_, strip) => ({ color: darker(bone, strip === 1 ? 0.95 : 0.78) }),
      7,
    )
    bead(mesh, [side * 0.55, 1.05, 3.3], [0.12, 0.26, 0.11], { color: light, glow: 1 }, 1)
    // The jaw: bone from the hinge down to the chin, the blade of steel outside it and a second one under it.
    carve(
      mesh,
      [
        [side * 0.72, -1.25, 3.1],
        [side * 0.72, -0.95, 2.0],
        [side * 0.52, -0.2, 0.95],
        [side * 0.08, 0.75, 0.2],
      ],
      [0, 0.8, 0.6],
      (share) => {
        const wide = 0.16 + swell(share, 0.34, 0.6)
        return [
          [-wide, 0],
          [0, 0.2],
          [wide, 0.05],
          [wide, -0.1],
          [-wide * 0.6, -0.2],
        ]
      },
      (_, strip) => ({ color: darker(bone, strip === 0 ? 0.92 : strip === 1 ? 0.82 : 0.6) }),
      14,
    )
    for (const [low, long] of [
      [0, 1],
      [-0.42, 0.72],
    ] as const)
      carve(
        mesh,
        [
          [side * 0.3, 0.5, 0.62 + low * 0.5],
          [side * 0.85, -0.2, 1.05 + low],
          [side * (0.7 + 0.55 * long), -0.3 - 0.7 * long, 1.5 + low],
          [side * (0.8 + 0.95 * long), -0.6 - 1.4 * long, 2.15 + low],
        ],
        [side * 0.4, 0.3, -0.85],
        (share) => {
          const wide = 0.02 + swell(share, 0.27, 0.4)
          return [
            [-wide, 0],
            [0, 0.1],
            [wide, 0],
            [0, -0.07],
          ]
        },
        (share, strip) => ({ color: darker(steel, strip === 0 ? 1.15 + share * 0.2 : strip === 1 ? 0.85 : 0.55) }),
        12,
      )
    bead(mesh, [side * 0.82, -0.25, 1.35], 0.13, { color: light, glow: 0.95 }, 1)
    for (let tooth = 0; tooth < 5; tooth++)
      spike(
        mesh,
        [side * (0.5 - tooth * 0.08), 0.5 + tooth * 0.4, 3.35 - tooth * 0.03],
        [side * (0.46 - tooth * 0.08), 0.55 + tooth * 0.4, 2.8 + tooth * 0.05],
        0.08,
        { color: darker(bone, 1.1) },
        4,
      )
  }
  bead(mesh, [0, 0.5, 0.62], [0.2, 0.16, 0.2], { color: [255, 60, 130], glow: 1 }, 1)
  return mesh
}

const CAESAR: CaesarLook = { hide: [86, 92, 126], bone: [190, 172, 162], steel: [84, 112, 130], light: [255, 74, 220] }

/** The colours that tell the forms of the dragon apart. */
interface DragonLook {
  skin: Color
  limb: Color
  plate: Color
  blade: Color
}

/**
 * The dragon: it stands on two legs, long and lean, a blade of fire on each arm, plates of bronze over the shoulders and
 * a tail that ends in a blade of its own. It leans forward, away from the reader who looks on from behind.
 */
function dragon({ skin, limb, plate, blade }: DragonLook) {
  const mesh = newMesh()
  const darker = (color: Color, by = 0.72): Color => [color[0] * by, color[1] * by, color[2] * by]
  sculpt(
    mesh,
    [
      { from: [0, -0.35, 1.5], to: [0, 0.35, 2.3], size: [0.36, 0.52], color: skin, flat: [1.12, 0.8, 1] },
      { from: [0, 0.35, 2.3], to: [0, 0.8, 2.75], size: [0.5, 0.3], color: skin, flat: [1.2, 0.8, 1] },
      { from: [0, 0.8, 2.75], to: [0, 1.45, 3.0], size: [0.2, 0.15], color: limb },
      { from: [0, 1.5, 3.02], to: [0, 2.0, 2.8], size: [0.22, 0.09], color: skin },
      ...pair({ from: [0.26, -0.4, 1.45], to: [0.6, 0.15, 0.95], size: [0.32, 0.22], color: skin }),
      ...pair({ from: [0.6, 0.15, 0.95], to: [0.58, -0.35, 0.4], size: [0.17, 0.1], color: limb }),
      ...pair({ from: [0.58, -0.35, 0.36], to: [0.62, 0.1, 0.12], size: [0.12, 0.12], color: limb }),
      ...pair({ from: [0.5, 0.6, 2.6], to: [1.2, 0.7, 2.3], size: [0.24, 0.15], color: limb }),
      ...pair({ from: [1.2, 0.7, 2.3], to: [1.7, 1.15, 2.2], size: [0.16, 0.15], color: limb }),
      { from: [0, -0.4, 1.45], to: [0.12, -1.3, 0.85], size: [0.33, 0.24], color: skin },
    ],
    { melt: 0.22, cell: 0.09 },
  )
  bent(
    mesh,
    [
      [0.1, -1.15, 0.95],
      [0.35, -1.95, 0.5],
      [0.7, -2.75, 0.75],
      [0.95, -3.5, 1.45],
      [0.85, -4.2, 2.1],
    ],
    (share) => 0.27 * (1 - share) + 0.07,
    (share) => ({ color: share < 0.16 ? skin : limb }),
    10,
    24,
  )
  for (const at of [
    [0.94, -3.45, 1.4],
    [0.9, -3.95, 1.88],
  ] as const)
    bead(mesh, at, 0.17, { color: plate }, 1)
  carve(
    mesh,
    [
      [0.86, -4.1, 2.04],
      [0.5, -4.8, 2.2],
      [-0.2, -5.6, 1.95],
    ],
    [0.4, 0, 0.9],
    (share) => {
      const wide = 0.02 + swell(share, 0.25, 0.35)
      return [
        [-wide, 0],
        [0, 0.09],
        [wide, 0],
        [0, -0.09],
      ]
    },
    (_, strip) => ({ color: strip % 3 ? [118, 142, 164] : [158, 182, 202] }),
    8,
  )
  for (const side of [-1, 1]) {
    // The blade on the arm: a sheath of dark steel, then fire growing brighter to the tip.
    carve(
      mesh,
      [
        [side * 1.35, 0.85, 2.3],
        [side * 1.9, 1.3, 2.3],
        [side * 2.6, 1.6, 2.4],
        [side * 3.3, 1.75, 2.7],
      ],
      [0, 0.55, -0.83],
      (share) => {
        const wide = 0.01 + 0.27 * Math.min(1, share / 0.2) * (1 - share) ** 0.6
        return [
          [-wide * 0.7, 0],
          [0, 0.1],
          [wide, 0],
          [0, -0.1],
        ]
      },
      (share, strip) => ({
        color: share < 0.3 ? darker(limb, strip % 3 ? 0.7 : 1.1) : darker(blade, strip % 3 ? 0.82 : 1),
        glow: share < 0.3 ? 0 : 0.25 + share * 0.3,
      }),
      14,
    )
    // Three plates over each shoulder, bronze outside and pale within.
    for (const [far, high, color] of [
      [0, 0, plate],
      [0.3, -0.12, skin],
      [0.55, -0.22, plate],
    ] as const)
      carve(
        mesh,
        [
          [side * (0.22 + far * 0.6), 0.1 - far * 0.3, 2.95 + high],
          [side * (0.75 + far * 0.55), 0.3, 3.12 + high],
          [side * (1.15 + far * 0.4), 0.75, 2.82 + high],
        ],
        [side * 0.3, -0.9, 0.1],
        (share) => {
          const wide = 0.02 + swell(share, 0.3, 0.45)
          return [
            [-wide, -0.05],
            [0, 0.1],
            [wide, -0.03],
            [0, -0.06],
          ]
        },
        (_, strip) => ({ color: darker(color, strip === 0 ? 1.05 : strip === 1 ? 0.8 : 0.6) }),
        8,
      )
    // The pale crest that sweeps back from the head.
    carve(
      mesh,
      [
        [side * 0.1, 1.75, 3.08],
        [side * 0.32, 1.35, 3.4],
        [side * 0.5, 0.95, 3.45],
        [side * 0.85, 0.7, 3.7],
      ],
      [side * 0.8, 0.2, -0.4],
      (share) => {
        const wide = 0.02 + swell(share, 0.15, 0.4)
        return [
          [-wide, 0],
          [0, 0.07],
          [wide, 0],
        ]
      },
      { color: [226, 224, 226] },
      8,
    )
    for (const toe of [-0.14, 0, 0.14])
      spike(
        mesh,
        [side * 0.62 + toe, 0.08, 0.12],
        [side * 0.64 + toe * 1.8, 0.48, 0.02],
        0.075,
        { color: darker(limb, 0.75), paint: flat },
        4,
      )
  }
  // Scales down the middle of the back: a collar of bronze round a pale stone, then smaller ones.
  carve(
    mesh,
    [
      [0, 0.72, 3.12],
      [0, 0.2, 2.92],
      [0, -0.3, 2.42],
    ],
    [1, 0, 0],
    (share) => {
      const wide = 0.03 + swell(share, 0.32, 0.35)
      return [
        [-wide, -0.06],
        [0, 0.09],
        [wide, -0.06],
      ]
    },
    (_, strip) => ({ color: darker(plate, strip ? 0.75 : 0.95) }),
    8,
  )
  bead(mesh, [0, 0.4, 3.06], [0.17, 0.17, 0.11], { color: [222, 150, 112] }, 1)
  for (const [y, z] of [
    [-0.42, 2.12],
    [-0.58, 1.8],
  ] as const)
    crystal(mesh, [0, y, z], 0.2, 0.12, { color: darker(plate, 0.7), paint: flat }, [0, 0])
  for (let row = 0; row < 5; row++)
    for (const side of [-1, 1])
      carve(
        mesh,
        [
          [side * 0.1, 0.05 - row * 0.17, 2.72 - row * 0.29],
          [side * 0.36, 0.12 - row * 0.17, 2.6 - row * 0.29],
          [side * 0.58, 0.28 - row * 0.15, 2.42 - row * 0.26],
        ],
        [0, -0.4, -0.9],
        (share) => {
          const wide = 0.02 + swell(share, 0.15, 0.4)
          return [
            [-wide, 0],
            [wide, 0.07],
            [wide, 0],
          ]
        },
        (_, strip) => ({ color: darker(skin, strip ? 0.62 : 0.97) }),
        5,
      )
  eyes(mesh, [0.13, 1.85, 2.98], 0.05, [255, 190, 90], 1)
  return mesh
}

const DRAGON: DragonLook = {
  skin: [166, 170, 186],
  limb: [66, 80, 100],
  plate: [150, 104, 60],
  blade: [240, 150, 70],
}

/** A giant of piled stones with a burning or frozen heart. */
function giant(kind: "blue" | "red") {
  const mesh = newMesh()
  const random = dice(kind === "blue" ? 11 : 12)
  const rock: Color = kind === "blue" ? [126, 150, 146] : [118, 132, 120]
  const heart: Color = kind === "blue" ? [74, 176, 255] : [255, 74, 48]
  const gold: Color = kind === "blue" ? [206, 160, 116] : [226, 176, 88]
  const boulder = (at: Vec, half: Vec, turn = 0, color = rock) =>
    stone(mesh, at, half, turn, { color, paint: flat }, random, { cuts: 14, deep: 0.26 })
  bead(mesh, [0, 0.12, 1.55], [0.62, 0.55, 0.68], { color: heart, glow: 0.75 }, 1)
  boulder([0, -0.25, 1.7], [0.78, 0.55, 0.75])
  boulder([0, -0.05, 0.98], [0.5, 0.42, 0.36])
  boulder([0, 0.55, 2.2], [0.34, 0.32, 0.3])
  eyes(mesh, [0.14, 0.86, 2.24], 0.06, heart, 1)
  for (const side of [-1, 1]) {
    boulder([side * 0.95, 0.02, 2.12], [0.56, 0.52, 0.5], side * 20)
    boulder([side * 1.32, 0.35, 1.46], [0.44, 0.42, 0.52], side * 12)
    bead(mesh, [side * 1.4, 0.5, 1.0], [0.34, 0.34, 0.26], { color: heart, glow: 0.7 }, 1)
    // The fists: ice on the blue one, cracked black rock with fire in it on the red one.
    if (kind === "blue") {
      stone(
        mesh,
        [side * 1.46, 0.64, 0.52],
        [0.52, 0.52, 0.5],
        side * 30,
        { color: [74, 142, 214], glow: 0.25, paint: flat },
        random,
        { cuts: 14, deep: 0.26 },
      )
      for (const [x, y, lean] of [
        [0.3, 0.3, 0.5],
        [-0.1, 0.45, 0.1],
        [0.42, -0.1, 0.6],
      ] as const)
        crystal(mesh, [side * (1.46 + x), 0.64 + y, 0.5], 0.5, 0.15, { color: heart, glow: 0.45, paint: flat }, [
          side * lean,
          0.3,
        ])
    } else {
      bead(mesh, [side * 1.46, 0.64, 0.5], [0.52, 0.52, 0.5], { color: heart, glow: 0.75 }, 1)
      for (const [z, half] of [
        [0.2, 0.17],
        [0.52, 0.1],
        [0.82, 0.13],
      ] as const)
        boulder([side * 1.46, 0.64, z], [0.58, 0.58, half], side * 30, [62, 62, 60])
    }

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
        [side * 0.98, 0.72, 1.12],
        [side * 1.42, 0.98, 1.18],
        [side * 1.88, 0.6, 1.14],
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
  const shell: Color = [64, 142, 160]
  const pale: Color = [150, 214, 214]
  const gold: Color = [214, 178, 104]
  const leg: Color = [58, 60, 84]
  sculpt(
    mesh,
    [
      // Two humps of shell, one behind the other, over dark legs.
      { from: [-0.18, -0.25, 0.85], size: 0.56, color: shell, flat: [1.05, 1, 0.78] },
      { from: [0.32, 0.18, 0.72], size: 0.44, color: shell, flat: [1, 1, 0.8] },
      { from: [0.1, 0.5, 0.45], size: 0.26, color: leg },
      ...pair({ from: [0.4, 0.4, 0.5], to: [0.82, 0.85, 0.32], size: [0.15, 0.13], color: leg }),
      ...pair({ from: [0.82, 0.85, 0.32], to: [0.5, 1.15, 0.2], size: [0.19, 0.12], color: [70, 118, 140] }),
      ...pair({ from: [0.45, 0, 0.5], to: [0.98, 0.15, 0.1], size: [0.11, 0.06], color: leg }),
      ...pair({ from: [0.45, -0.35, 0.5], to: [0.98, -0.45, 0.1], size: [0.11, 0.06], color: leg }),
    ],
    { melt: 0.12, cell: 0.075 },
  )
  // Ribs of pale shell over both humps, and a horn of gold on each.
  for (const [x, y, z, far] of [
    [-0.18, -0.25, 0.88, 0.58],
    [0.32, 0.18, 0.74, 0.46],
  ] as const) {
    for (const lean of [-0.6, 0, 0.6])
      bent(
        mesh,
        [-1, -0.5, 0, 0.5, 1].map((share): Vec => [
          x + lean * far * 0.9,
          y + share * far * Math.cos(lean),
          z + Math.cos((share * Math.PI) / 2) * far * 0.8 * Math.cos(lean),
        ]),
        (share) => 0.075 * Math.sin(Math.PI * (0.1 + share * 0.8)),
        { color: lean ? pale : gold },
        5,
        10,
      )
    spike(
      mesh,
      [x - far * 0.2, y + far * 0.4, z + far * 0.6],
      [x - far * 0.9, y + far * 0.9, z + far * 1.1],
      0.12,
      { color: gold, paint: flat },
      5,
    )
  }
  eyes(mesh, [0.14, 0.72, 0.6], 0.06, [255, 214, 90], 1)
  return mesh
}

/** The plated one: a low dark body under rows of pale plates, with a long plate swept back along each side. */
function plated() {
  const mesh = newMesh()
  const slate: Color = [58, 78, 104]
  const cream: Color = [236, 226, 178]
  sculpt(
    mesh,
    [
      { from: [0, -0.62, 0.72], to: [0, 0.42, 0.72], size: [0.44, 0.42], color: slate },
      { from: [0, 0.5, 0.66], to: [0, 1.02, 0.44], size: [0.27, 0.15], color: [84, 150, 144] },
      ...pair({ from: [0.34, 0.34, 0.55], to: [0.5, 0.52, 0.12], size: [0.2, 0.15], color: [64, 112, 124] }),
      ...pair({ from: [0.32, -0.5, 0.55], to: [0.46, -0.44, 0.12], size: [0.2, 0.15], color: [64, 112, 124] }),
    ],
    { melt: 0.14, cell: 0.085 },
  )
  // Each row lies over the next one behind it, its tips lifted off the back.
  for (let row = 4; row >= 0; row--) {
    const y = 0.5 - row * 0.27
    const far = 0.5 + Math.sin(((row + 1) / 6) * Math.PI) * 0.14
    for (const lean of row % 2 ? [-1.25, -0.42, 0.42, 1.25] : [-1.5, -0.8, 0, 0.8, 1.5]) {
      const out = (by: number, back: number): Vec => [Math.sin(lean) * by, back, 0.74 + Math.cos(lean) * by]
      sheet(
        mesh,
        [out(far * 0.86, y + 0.12), out(far + 0.12, y - 0.14), out(far + 0.2, y - 0.46)],
        (share) => 0.27 * (1 - share ** 3 * 0.8),
        [Math.cos(lean), 0, -Math.sin(lean)],
        (share) => ({
          color: [96 + share ** 2 * 130, 184 + share ** 2 * 34, 166 + share ** 2 * 6],
          paint: flat,
        }),
        { steps: 4, cup: -0.22 },
      )
    }
  }
  for (const side of [-1, 1]) {
    sheet(
      mesh,
      [
        [side * 0.36, 0.62, 0.62],
        [side * 0.74, 0.3, 0.74],
        [side * 0.82, -0.3, 0.8],
        [side * 0.98, -0.86, 1.06],
      ],
      (share) => 0.19 * Math.sin(Math.PI * (0.24 + share * 0.7)),
      [side * -0.4, 0, 1],
      (share) => ({ color: share > 0.68 ? cream : [104, 190, 170], paint: flat }),
      { steps: 6, cup: 0.25 },
    )
    spike(mesh, [side * 0.16, 0.86, 0.6], [side * 0.44, 1.2, 0.78], 0.09, { color: cream })
    for (const [x, y] of [
      [0.5, 0.52],
      [0.46, -0.44],
    ] as const)
      for (const step of [-0.1, 0.04, 0.18])
        spike(mesh, [side * (x + step * 0.6), y + 0.06, 0.12], [side * (x + step), y + 0.3, 0.02], 0.055, {
          color: cream,
        })
  }
  eyes(mesh, [0.15, 0.98, 0.56], 0.045, [255, 222, 120], 1)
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

/** A ring of light with a spark in its middle, floating over a rosette of leaves. */
function lightOverLeaves(leaves: Color, light: Color) {
  const mesh = newMesh()
  rosette(mesh, 0.72, leaves, 11)
  rosette(mesh, 0.44, [leaves[0] * 1.5, leaves[1] * 1.35, leaves[2] * 1.4], 7)
  const [middle, wide] = [1.12, 0.42]
  const ring = Array.from({ length: 25 }, (_, step): Vec => {
    const turn = (step / 24) * 2 * Math.PI
    return [Math.cos(turn) * wide, -Math.sin(turn) * wide * 0.6, middle + Math.sin(turn) * wide * 0.8]
  })
  bent(mesh, ring, () => 0.045, { color: light, glow: 1 }, 6, 48)
  crystal(mesh, [0, 0, middle - 0.18], 0.36, 0.11, { color: [230, 250, 255], glow: 1, paint: flat }, [0, 0])
  return mesh
}

/** It shows the jungle around to whoever takes it. */
const spiritEye = () => lightOverLeaves([44, 112, 92], [120, 236, 190])
/** It gives health. */
const heal = () => lightOverLeaves([34, 116, 112], [110, 196, 255])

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
  caesar: () => caesar(CAESAR),
  dragon: () => dragon(DRAGON),
  blueGiant: () => giant("blue"),
  redGiant: () => giant("red"),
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
  spiritEye,
  heal,
  blueShield: () => soldier("shield", "blue"),
  blueGun: () => soldier("gun", "blue"),
  blueCart: () => soldier("cart", "blue"),
  redShield: () => soldier("shield", "red"),
  redGun: () => soldier("gun", "red"),
  redCart: () => soldier("cart", "red"),
}
