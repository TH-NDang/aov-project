// The big monsters of the two pits in every form they take through a match. Each stands on its own foot in the middle of
// its pit; y grows towards the reader. Sizes are in percent of the map.

import { bead, crystal } from "./buildings.ts"
import { bent, carve, newMesh, PAINT, spike, web, type Color, type Look, type Mesh, type Vec } from "./mesh.ts"
import { eyes, pair, sculpt } from "./sculpt.ts"

const flat = PAINT.FACET
const darker = (color: Color, by = 0.72): Color => [color[0] * by, color[1] * by, color[2] * by]
const blend = (a: Color, b: Color, share: number): Color => [
  a[0] + (b[0] - a[0]) * share,
  a[1] + (b[1] - a[1]) * share,
  a[2] + (b[2] - a[2]) * share,
]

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
  /** The form of the later match: the blades fan out into feathers and a sun hangs over the shoulders. */
  radiant?: boolean
}

/**
 * The dragon: it stands on two legs, long and lean, a blade of fire on each arm, plates of bronze over the shoulders and
 * a tail that ends in a blade of its own. It leans forward, away from the reader who looks on from behind.
 */
function dragon({ skin, limb, plate, blade: fire, radiant }: DragonLook) {
  const mesh = newMesh()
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
    (share) => ({ color: radiant || share < 0.16 ? skin : limb }),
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
        color: share < 0.3 ? darker(limb, strip % 3 ? 0.7 : 1.1) : darker(fire, strip % 3 ? 0.82 : 1),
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
  if (radiant) {
    for (const side of [-1, 1]) {
      for (const [out, ahead, high, most] of [
        [4.6, 1.9, 3.3, 0.24],
        [4.1, 2.35, 2.55, 0.2],
        [3.3, 2.55, 2.05, 0.16],
      ] as const)
        blade(
          mesh,
          [
            [side * 1.45, 0.95, 2.3],
            [side * (1.45 + out) * 0.5, 0.95 + ahead * 0.35, 2.3 + (high - 2.3) * 0.3],
            [side * out, ahead, high],
          ],
          [0, 0.55, -0.83],
          most,
          (share) => ({ color: blend(darker(fire, 0.8), [255, 222, 130], share), glow: 0.3 + share * 0.3 }),
          { top: 0.45, thick: 0.07, steps: 12 },
        )
      // Two horns that curve forward round the head.
      blade(
        mesh,
        [
          [side * 0.16, 1.6, 3.1],
          [side * 0.72, 1.75, 3.35],
          [side * 0.85, 2.35, 3.35],
          [side * 0.5, 2.85, 3.3],
        ],
        [0, 0.2, 1],
        0.13,
        plate,
        { top: 0.35, steps: 10 },
      )
    }
    const sun: Vec = [0, 0.55, 4.15]
    bead(mesh, sun, 0.34, { color: [255, 190, 60], glow: 0.9 }, 2)
    crescent(mesh, sun, [1, 0, 0], [0, 0.3, 0.95], 0.72, 110, 250, plate)
    crescent(mesh, sun, [1, 0, 0], [0, 0.3, 0.95], 0.72, -70, 70, plate)
  }
  eyes(mesh, [0.13, 1.85, 2.98], 0.05, [255, 190, 90], 1)
  return mesh
}

const DRAGON: DragonLook = {
  skin: [166, 170, 186],
  limb: [66, 80, 100],
  plate: [150, 104, 60],
  blade: [240, 150, 70],
}

const LIGHT_DRAGON: DragonLook = {
  skin: [222, 214, 198],
  limb: [138, 122, 104],
  plate: [190, 142, 66],
  blade: [255, 184, 66],
  radiant: true,
}

/** A blade with a ridge along both faces: `most` is half its greatest width, reached at the share `top`. */
function blade(
  mesh: Mesh,
  way: readonly Vec[],
  side: Vec,
  most: number,
  look: Color | ((share: number) => Look),
  { top = 0.4, thick = 0.09, steps = 10 } = {},
) {
  carve(
    mesh,
    way,
    side,
    (share) => {
      const wide = 0.015 + swell(share, most, top)
      const ridge = 0.01 + thick * Math.sin(Math.PI * (0.12 + share * 0.86))
      return [
        [-wide, 0],
        [0, ridge],
        [wide, 0],
        [0, -ridge],
      ]
    },
    (share, strip) => {
      const base = typeof look === "function" ? look(share) : { color: look }
      return { ...base, color: darker(base.color, strip === 0 ? 1 : strip === 1 ? 0.82 : 0.6) }
    },
    steps,
  )
}

/** A bow in the plane of `right` and `up` round a middle, thick in its belly and pointed at both ends. */
function crescent(mesh: Mesh, middle: Vec, right: Vec, up: Vec, size: number, from: number, to: number, color: Color) {
  const points = Array.from({ length: 7 }, (_, index): Vec => {
    const turn = ((from + ((to - from) * index) / 6) * Math.PI) / 180
    const [far, high] = [Math.cos(turn) * size, Math.sin(turn) * size]
    return [
      middle[0] + right[0] * far + up[0] * high,
      middle[1] + right[1] * far + up[1] * high,
      middle[2] + right[2] * far + up[2] * high,
    ]
  })
  bent(mesh, points, (share) => 0.02 + size * 0.17 * Math.sin(Math.PI * share), { color, paint: flat }, 5, 16)
}

/**
 * The dark Caesar: a serpent that rises out of the pit in one bend, the mouth shut under a mask with two ragged horns, a
 * breastplate low on its body and a wing at each side.
 */
function darkCaesar() {
  const mesh = newMesh()
  const hide: Color = [134, 150, 194]
  const night: Color = [66, 62, 96]
  const bone: Color = [228, 222, 228]
  const pale: Color = [168, 188, 222]
  const light: Color = [255, 70, 214]
  sculpt(
    mesh,
    [
      { from: [0, 0, 0.2], to: [0, 1.4, 0.7], size: [0.9, 1.02], color: night },
      { from: [0, 1.4, 0.8], to: [0, 0.7, 2.1], size: [1.05, 0.98], color: night },
      { from: [0, 0.7, 2.1], to: [0, -1.0, 3.5], size: [0.98, 0.84], color: blend(night, hide, 0.6) },
      { from: [0, -1.0, 3.5], to: [0, -0.85, 4.55], size: [0.82, 0.76], color: hide },
      { from: [0, -0.7, 4.6], to: [0, 0.55, 4.05], size: [0.66, 0.34], color: hide },
      { from: [0, 0.55, 4.05], to: [0, 1.2, 3.55], size: [0.34, 0.13], color: darker(night, 0.9) },
    ],
    { melt: 0.45, cell: 0.15 },
  )
  // The jewel that runs down the brow.
  blade(
    mesh,
    [
      [0, 1.02, 3.98],
      [0, 0.35, 4.7],
      [0, -0.35, 5.24],
      [0, -1.2, 5.4],
    ],
    [1, 0, 0],
    0.3,
    () => ({ color: light, glow: 0.75 }),
    { top: 0.5, thick: 0.13, steps: 12 },
  )
  for (const side of [-1, 1]) {
    // Broad scales down the neck, one below the other.
    for (let row = 0; row < 5; row++) {
      const [y, z] = [-1.35 + row * 0.42, 4.3 - row * 0.55]
      blade(
        mesh,
        [
          [side * 0.2, y - 0.45, z + 0.2],
          [side * 0.86, y + 0.1, z],
          [side * 0.98, y + 0.95, z - 0.45],
          [side * 0.5, y + 1.55, z - 0.85],
        ],
        [side * 0.2, 0.4, 1],
        0.3,
        darker(blend(hide, night, row * 0.18), 0.94),
        { top: 0.45, thick: 0.06, steps: 8 },
      )
    }
    // The mask: from the tip of the nose over the eye and up into the horn, ragged along its outer edge.
    const horn: Vec = [side * 0.42, -0.5, 0.75]
    blade(
      mesh,
      [
        [side * 0.05, 1.4, 3.5],
        [side * 0.5, 0.5, 4.28],
        [side * 0.95, -0.4, 4.95],
        [side * 1.4, -1.25, 5.7],
        [side * 1.75, -1.9, 6.7],
        [side * 1.85, -2.25, 7.9],
      ],
      [side * 0.78, 0.25, -0.55],
      0.46,
      (share) => ({ color: darker(bone, share < 0.1 ? 0.75 : 1) }),
      { top: 0.38, thick: 0.17, steps: 20 },
    )
    for (const [from, to, wide] of [
      [[0.8, 0.0, 4.6], [1.85, -0.1, 3.3], 0.62],
      [[1.2, -0.75, 5.2], [2.5, -0.85, 4.3], 0.58],
      [[1.62, -1.6, 6.15], [2.75, -1.75, 5.45], 0.5],
    ] as const)
      blade(
        mesh,
        [
          [side * from[0], from[1], from[2]],
          [side * (from[0] * 0.45 + to[0] * 0.55), from[1] * 0.5 + to[1] * 0.5, from[2] * 0.42 + to[2] * 0.58],
          [side * to[0], to[1], to[2]],
        ],
        horn,
        wide,
        darker(bone, 0.95),
        { top: 0.12, thick: 0.06, steps: 7 },
      )
    bead(mesh, [side * 0.4, 0.77, 3.98], [0.12, 0.26, 0.1], { color: light, glow: 1 }, 1)
    // The breastplate: two pale bows across the chest, and an eye of light on each half.
    for (const [way, wide, shade] of [
      [
        [
          [0.02, 2.2, 1.62],
          [0.62, 1.95, 1.72],
          [1.12, 1.3, 1.95],
          [1.3, 0.35, 2.75],
        ],
        0.36,
        1,
      ],
      [
        [
          [0.02, 2.6, 0.75],
          [0.7, 2.25, 0.8],
          [1.2, 1.5, 1.05],
          [1.32, 0.5, 1.7],
        ],
        0.4,
        0.88,
      ],
    ] as const)
      blade(
        mesh,
        way.map(([x, y, z]): Vec => [side * x, y, z]),
        [side * -0.2, -0.5, 0.85],
        wide,
        darker(pale, shade),
        { top: 0.36, thick: 0.14, steps: 12 },
      )
    bead(mesh, [side * 0.48, 2.22, 1.24], [0.3, 0.22, 0.26], { color: light, glow: 0.8 }, 2)
    bead(mesh, [side * 0.48, 2.36, 1.32], [0.13, 0.12, 0.12], { color: [255, 226, 250], glow: 1 }, 1)
    // The wing: two dark bones with a skin between them that glows towards its edge.
    const joint: Vec = [side * 0.95, 0.2, 1.9]
    const tips: Vec[] = [
      [side * 2.1, -0.75, 3.7],
      [side * 4.2, -0.35, 2.7],
      [side * 4.3, 0.35, 0.8],
      [side * 2.0, 0.95, 0.35],
    ]
    web(
      mesh,
      joint,
      tips,
      (share) => ({ color: blend([58, 32, 66], [136, 40, 118], share * share), glow: share * 0.12 }),
      0.12,
    )
    bent(mesh, [joint, tips[0]!, tips[1]!], (share) => 0.27 - share * 0.1, { color: [60, 52, 62] }, 6, 12)
    blade(mesh, [tips[1]!, [side * 4.6, 0.05, 1.7], tips[2]!], [side * 0.7, 0.4, 0.4], 0.34, [60, 52, 62], { steps: 6 })
    spike(mesh, tips[0]!, [side * 2.0, -1.3, 4.5], 0.2, { color: [60, 52, 62], paint: flat }, 4)
  }
  return mesh
}

/**
 * Caesar the tyrant: a dark body in ribs of pale jade, a mask with gilded spirals and horns as long as the body, and
 * ribbons of night that stand out behind it like wings.
 */
function tyrantCaesar() {
  const mesh = newMesh()
  const night: Color = [54, 52, 70]
  const jade: Color = [186, 206, 194]
  const gold: Color = [214, 176, 72]
  const light: Color = [206, 96, 255]
  sculpt(
    mesh,
    [
      { from: [0, -0.4, 0.2], to: [0, -0.3, 1.8], size: [0.95, 0.98], color: night },
      { from: [0, -0.3, 1.8], to: [0, -0.35, 3.2], size: [0.95, 0.78], color: darker(night, 1.1) },
      { from: [0, -0.2, 3.5], to: [0, 0.75, 3.95], size: [0.72, 0.62], color: night },
      { from: [0, 0.8, 3.9], to: [0, 1.75, 3.25], size: [0.5, 0.16], color: darker(night, 1.3) },
    ],
    { melt: 0.4, cell: 0.14 },
  )
  // Ribs of jade that close over the chest.
  for (const [z, far] of [
    [3.2, 0.95],
    [2.4, 1.16],
    [1.5, 1.2],
  ] as const)
    for (const side of [-1, 1])
      blade(
        mesh,
        [
          [side * far, -0.6, z + 0.35],
          [side * far, 0.25, z + 0.1],
          [side * 0.55, 0.85, z - 0.18],
          [side * 0.06, 1.0, z - 0.5],
        ],
        [side * -0.1, 0.25, 1],
        0.36,
        darker(jade, 0.7 + z * 0.09),
        { top: 0.45, thick: 0.12, steps: 10 },
      )
  bead(mesh, [0, 1.02, 1.42], 0.3, { color: light, glow: 0.85 }, 2)
  crescent(mesh, [0, 1.12, 1.42], [1, 0, 0], [0, 0.15, 1], 0.52, 160, 380, gold)
  for (const side of [-1, 1]) {
    blade(
      mesh,
      [
        [side * 0.05, 2.1, 3.1],
        [side * 0.52, 1.25, 3.95],
        [side * 1.02, 0.35, 4.55],
        [side * 1.6, -0.55, 5.05],
        [side * 2.3, -1.35, 5.75],
        [side * 3.0, -2.0, 6.9],
      ],
      [side * 0.72, 0.3, -0.62],
      0.6,
      (share) => ({ color: darker(jade, share < 0.1 ? 0.8 : 1.04) }),
      { top: 0.36, thick: 0.18, steps: 20 },
    )
    // Points of the mask, two up and two down, and the spiral on its cheek.
    for (const [x, y, z, high] of [
      [0.6, 0.95, 4.2, 1.25],
      [1.25, -0.05, 4.9, 1.75],
      [1.15, 0.65, 4.2, -1.5],
      [1.95, -0.75, 5.1, -1.35],
    ] as const)
      blade(
        mesh,
        [
          [side * x, y, z],
          [side * (x + 0.16), y - 0.15, z + high * 0.5],
          [side * (x + (high > 0 ? 0.05 : 0.6)), y - 0.35, z + high],
        ],
        [side * 0.6, -0.62, 0.3],
        0.42,
        darker(jade, 0.94),
        { top: 0.14, thick: 0.07, steps: 6 },
      )
    const across: Vec = [side * 0.62, -0.72, 0.3]
    const up: Vec = [side * -0.5, -0.1, 0.86]
    crescent(mesh, [side * 1.12, 0.52, 4.62], across, up, 0.36, -40, 270, gold)
    crescent(mesh, [side * 1.1, 0.55, 4.64], across, up, 0.16, 60, 330, gold)
    bead(mesh, [side * 0.4, 1.5, 3.55], [0.1, 0.22, 0.09], { color: light, glow: 1 }, 1)
    // The ribbons: night outside with a violet heart, three high and two low.
    for (const [out, back, high, most] of [
      [0.8, -2.0, 7.4, 0.46],
      [3.2, -2.6, 5.2, 0.6],
      [4.2, -1.9, 3.5, 0.6],
      [3.9, -0.4, 1.3, 0.5],
    ] as const) {
      const root: Vec = [side * 0.6, -0.8, Math.min(3.3, 1.2 + high * 0.35)]
      const middle: Vec = [side * (0.5 + out * 0.52), -0.9 + back * 0.4, root[2] + (high - root[2]) * 0.42]
      const tip: Vec = [side * out, back, high]
      const edge: Vec = high > 6 ? [1, 0, 0] : [0, 0.5, 0.85]
      blade(mesh, [root, middle, tip], edge, most, darker(night, 0.85), { top: 0.55, thick: 0.08, steps: 12 })
      const lift = (at: Vec, share: number): Vec => [
        root[0] + (at[0] - root[0]) * share,
        root[1] + (at[1] - root[1]) * share + 0.07,
        root[2] + (at[2] - root[2]) * share + 0.05,
      ]
      blade(
        mesh,
        [lift(middle, 0.55), lift(middle, 1.05), lift(tip, 0.86)],
        edge,
        most * 0.5,
        (share) => ({ color: blend(light, [255, 150, 226], share), glow: 0.5 }),
        { top: 0.5, thick: 0.08, steps: 8 },
      )
    }
    // A hand of light on each side.
    bent(
      mesh,
      [
        [side * 0.85, 0.3, 2.0],
        [side * 1.5, 0.9, 1.5],
        [side * 1.45, 1.55, 1.15],
      ],
      (share) => 0.24 - share * 0.02,
      { color: [112, 62, 138], glow: 0.15 },
      6,
      8,
    )
    for (const finger of [-0.3, 0, 0.3])
      spike(
        mesh,
        [side * 1.45 + finger * 0.5, 1.5, 1.15],
        [side * 1.4 + finger * 1.9, 2.45, 0.7 + Math.abs(finger) * 0.7],
        0.22,
        { color: [228, 112, 208], glow: 0.4, paint: flat },
        4,
      )
  }
  return mesh
}

/**
 * The dragon tyrant: it crouches on the claws of its wings with the head low, a ridge of magenta crystals on its back and
 * blades of steel standing up from each wing.
 */
function tyrantDragon() {
  const mesh = newMesh()
  const night: Color = [66, 84, 126]
  const steel: Color = [92, 158, 180]
  const light: Color = [255, 74, 206]
  sculpt(
    mesh,
    [
      { from: [0, -1.7, 1.9], to: [0, 0.3, 1.75], size: [0.62, 0.86], color: night },
      { from: [0, 0.3, 1.75], to: [0, 1.7, 1.45], size: [0.78, 0.46], color: night },
      { from: [0, 1.75, 1.5], to: [0, 2.35, 1.35], size: [0.5, 0.42], color: steel },
      { from: [0, 2.35, 1.3], to: [0, 3.15, 0.85], size: [0.36, 0.13], color: steel },
      ...pair({ from: [0.6, 0.1, 1.9], to: [1.75, -0.1, 2.95], size: [0.42, 0.24], color: night }),
      ...pair({ from: [1.75, -0.1, 2.95], to: [1.95, 1.15, 0.4], size: [0.24, 0.15], color: darker(night, 0.85) }),
      ...pair({ from: [0.5, -1.5, 1.6], to: [0.95, -1.1, 0.3], size: [0.42, 0.18], color: darker(night, 0.85) }),
    ],
    { melt: 0.28, cell: 0.13 },
  )
  bent(
    mesh,
    [
      [0, -1.7, 1.9],
      [0.25, -2.9, 1.7],
      [0.8, -4.0, 2.1],
      [1.1, -4.9, 3.1],
    ],
    (share) => 0.52 * (1 - share) + 0.06,
    { color: night },
    8,
    20,
  )
  // Rings of plates down the tail.
  for (let row = 0; row < 7; row++) {
    const share = row / 7
    const at: Vec = [0.95 * share ** 1.4, -1.9 - share * 2.6, 2.32 - share * 0.35 + share ** 3 * 0.8]
    blade(
      mesh,
      [at, [at[0], at[1] - 0.28, at[2] + 0.3 - share * 0.1], [at[0] + 0.05, at[1] - 0.72, at[2] + 0.5 - share * 0.1]],
      [1, 0, 0],
      0.36 * (1 - share * 0.6),
      darker(steel, 0.78),
      { top: 0.25, steps: 5 },
    )
  }
  for (const [x, y, high, wide, lean, back] of [
    [0, -0.35, 2.7, 0.42, 0.05, -0.35],
    [-0.42, 0.05, 2.0, 0.36, -0.4, -0.2],
    [0.44, -0.15, 2.15, 0.36, 0.42, -0.3],
    [-0.36, -0.75, 1.8, 0.33, -0.4, -0.5],
    [0.34, -0.95, 1.65, 0.32, 0.36, -0.55],
    [0.05, -1.35, 1.5, 0.3, 0, -0.6],
    [0.1, 0.5, 1.5, 0.3, 0.1, 0.15],
    [-0.6, -0.3, 1.2, 0.24, -0.6, -0.1],
    [0.66, 0.2, 1.15, 0.24, 0.6, 0],
  ] as const)
    crystal(mesh, [x, y, 2.15], high, wide, { color: light, glow: 0.34, paint: flat }, [lean, back])
  for (const side of [-1, 1]) {
    const elbow: Vec = [side * 1.75, -0.1, 2.95]
    const tips: Vec[] = [
      [side * 1.7, 0.1, 7.2],
      [side * 2.9, -1.3, 7.0],
      [side * 4.3, -2.4, 5.8],
      [side * 5.1, -2.8, 3.9],
    ]
    web(
      mesh,
      elbow,
      tips.map((tip): Vec => [
        elbow[0] + (tip[0] - elbow[0]) * 0.7,
        elbow[1] + (tip[1] - elbow[1]) * 0.7,
        elbow[2] + (tip[2] - elbow[2]) * 0.7,
      ]),
      (share) => ({ color: blend([132, 40, 128], light, share), glow: 0.16 + share * 0.24 }),
      0.15,
    )
    for (const tip of tips)
      blade(
        mesh,
        [elbow, [(elbow[0] + tip[0]) / 2 + side * 0.12, (elbow[1] + tip[1]) / 2 + 0.12, (elbow[2] + tip[2]) / 2], tip],
        [side * 0.8, 0.2, 0.3],
        0.24,
        (share) => ({ color: blend(darker(night, 0.9), steel, Math.min(1, share * 1.5)) }),
        { top: 0.72, thick: 0.1, steps: 10 },
      )
    // Horns that sweep back over the neck, and blades along the jaw.
    blade(
      mesh,
      [
        [side * 0.28, 2.3, 1.62],
        [side * 0.85, 1.55, 2.0],
        [side * 1.5, 0.95, 1.95],
        [side * 2.15, 0.75, 2.35],
      ],
      [side * 0.3, 0.7, 0.6],
      0.2,
      (share) => ({ color: blend(steel, light, share * 1.3), glow: share * 0.3 }),
      { top: 0.3, steps: 10 },
    )
    blade(
      mesh,
      [
        [side * 0.1, 3.35, 0.7],
        [side * 0.68, 2.55, 0.8],
        [side * 1.5, 1.95, 1.2],
      ],
      [side * 0.5, 0.4, 0.7],
      0.32,
      light,
      { top: 0.35, steps: 7 },
    )
    for (const toe of [-0.22, 0, 0.22])
      spike(
        mesh,
        [side * 1.95 + toe, 1.2, 0.35],
        [side * 2.0 + toe * 1.9, 1.85, 0.03],
        0.13,
        { color: [196, 92, 226], glow: 0.2, paint: flat },
        4,
      )
  }
  // A crest of steel over the brow.
  for (const [x, lift] of [
    [0, 0.95],
    [-0.3, 0.7],
    [0.3, 0.7],
  ] as const)
    blade(
      mesh,
      [
        [x * 0.6, 2.85, 1.2],
        [x, 2.2, 1.85],
        [x * 1.9, 1.45, 1.7 + lift],
      ],
      [1, 0, 0],
      0.24,
      darker(steel, x ? 0.9 : 1.08),
      { top: 0.4, thick: 0.12, steps: 7 },
    )
  eyes(mesh, [0.24, 2.6, 1.45], 0.08, [255, 150, 240], 1)
  return mesh
}

/** King Kong: a blue ape on his fists under a mane like fire, with steel on the shoulders and light in the cuffs. */
function kong() {
  const mesh = newMesh()
  const skin: Color = [92, 126, 178]
  const mane: Color = [206, 100, 48]
  const steel: Color = [176, 184, 210]
  const hide: Color = [120, 72, 58]
  const light: Color = [196, 84, 255]
  sculpt(
    mesh,
    [
      { from: [0, -1.5, 1.8], to: [0, 0.2, 2.9], size: [0.92, 1.25], color: skin },
      { from: [0, 0.4, 2.9], to: [0, 1.6, 3.1], size: [0.95, 0.6], color: skin },
      { from: [0, 1.85, 3.3], size: 0.68, color: skin },
      { from: [0, 2.1, 2.9], to: [0, 2.5, 2.78], size: [0.46, 0.36], color: darker(skin, 1.12) },
      ...pair({ from: [0.95, 0.35, 3.0], to: [1.75, 0.65, 2.55], size: [0.85, 0.66], color: skin }),
      ...pair({ from: [1.85, 0.75, 2.4], to: [1.95, 1.45, 1.15], size: [0.56, 0.52], color: skin }),
      ...pair({ from: [1.95, 1.7, 0.75], to: [1.85, 2.1, 0.45], size: [0.6, 0.5], color: darker(skin, 0.9) }),
      ...pair({ from: [0.65, -1.4, 1.5], to: [1.2, -0.65, 0.85], size: [0.66, 0.46], color: darker(skin, 0.85) }),
      ...pair({ from: [1.2, -0.65, 0.8], to: [1.2, -0.2, 0.22], size: [0.36, 0.3], color: darker(skin, 0.85) }),
    ],
    { melt: 0.3, cell: 0.14 },
  )
  // The brow, the nose, the fangs and the ears.
  bent(
    mesh,
    [
      [-0.56, 2.28, 3.62],
      [0, 2.56, 3.44],
      [0.56, 2.28, 3.62],
    ],
    () => 0.13,
    { color: darker(skin, 0.8) },
    6,
    8,
  )
  bead(mesh, [0, 2.6, 3.12], [0.18, 0.14, 0.13], { color: darker(skin, 0.75) }, 1)
  eyes(mesh, [0.26, 2.46, 3.36], 0.11, [214, 120, 255], 1)
  // The mane: a mass of its own with long locks laid over it, row behind row from the brow to the hips.
  sculpt(
    mesh,
    [
      { from: [0, 1.0, 3.55], to: [0, -0.6, 3.85], size: [0.62, 1.2], color: darker(mane, 0.72) },
      { from: [0, -0.6, 3.85], to: [0, -2.0, 3.0], size: [1.2, 0.7], color: darker(mane, 0.72) },
    ],
    { melt: 0.3, cell: 0.2 },
  )
  for (let row = 0; row < 7; row++) {
    const count = [3, 4, 5, 6, 6, 5, 4][row]!
    const y = 1.45 - row * 0.5
    const top = 3.95 + Math.sin(((row + 1) / 8) * Math.PI) * 0.95 - row * 0.05
    const wide = 0.48 + Math.sin(((row + 1) / 8) * Math.PI) * 0.95
    for (let index = 0; index < count; index++) {
      const lean = (index / (count - 1)) * 2 - 1
      const root: Vec = [lean * wide, y, top - lean * lean * 1.05]
      const long = 1.25 + row * 0.12 - Math.abs(lean) * 0.2 + ((index * 7 + row * 3) % 4) * 0.1
      blade(
        mesh,
        [
          root,
          [root[0] * 1.2, y - long * 0.5, root[2] + 0.3 - Math.abs(lean) * 0.12],
          [root[0] * 1.34, y - long, root[2] + 0.24 - Math.abs(lean) * 0.3],
          [root[0] * 1.42, y - long * 1.35, root[2] + 0.62 - Math.abs(lean) * 0.35],
        ],
        [1, 0, -lean * 0.9],
        0.42,
        (share) => ({ color: blend(darker(mane, 0.74), [242, 150, 84], share * 1.05) }),
        { top: 0.35, thick: 0.17, steps: 8 },
      )
    }
  }
  for (const side of [-1, 1]) {
    spike(mesh, [side * 0.24, 2.74, 2.68], [side * 0.3, 2.95, 3.12], 0.09, { color: [246, 238, 220] }, 4)
    blade(
      mesh,
      [
        [side * 0.62, 1.85, 3.3],
        [side * 1.0, 1.7, 3.45],
        [side * 1.35, 1.45, 3.75],
      ],
      [0, 0.6, 0.8],
      0.17,
      skin,
      { top: 0.3, steps: 5 },
    )
    // Hair down the cheeks and under the chin.
    for (const [x, y, long] of [
      [0.6, 2.05, 1.05],
      [0.36, 2.35, 1.25],
      [0.12, 2.5, 1.5],
    ] as const)
      blade(
        mesh,
        [
          [side * x, y, 2.8],
          [side * x * 1.05, y + 0.22, 2.8 - long * 0.5],
          [side * x * 0.6, y + 0.12, 2.8 - long],
        ],
        [1, 0, 0],
        0.2,
        (share) => ({ color: blend(darker(mane, 0.8), [232, 134, 74], share) }),
        { top: 0.35, thick: 0.12, steps: 5 },
      )
    // The shoulder: two plates of steel over a third that glows.
    blade(
      mesh,
      [
        [side * 1.15, 0.2, 4.0],
        [side * 2.05, 0.35, 3.5],
        [side * 2.75, 0.45, 2.5],
        [side * 2.95, 0.4, 1.35],
      ],
      [0, 1, 0.15],
      0.78,
      (share) => ({ color: darker(steel, 1.06 - share * 0.16) }),
      { top: 0.42, thick: 0.17, steps: 12 },
    )
    blade(
      mesh,
      [
        [side * 1.75, 0.4, 3.82],
        [side * 2.45, 0.55, 3.3],
        [side * 2.98, 0.62, 2.35],
      ],
      [0, 1, 0.15],
      0.3,
      () => ({ color: light, glow: 0.7 }),
      { top: 0.45, thick: 0.16, steps: 8 },
    )
    blade(
      mesh,
      [
        [side * 1.0, 0.85, 3.65],
        [side * 1.75, 1.3, 3.2],
        [side * 2.35, 1.55, 2.4],
      ],
      [side * -0.3, 0.8, 0.5],
      0.42,
      darker(steel, 0.92),
      { top: 0.4, thick: 0.13, steps: 8 },
    )
    // The cuff: leather, a band of light and a rim of steel above the fist.
    const cuff = (share: number): Vec => [side * (1.92 + share * 0.04), 0.98 + share * 0.66, 1.85 - share * 0.95]
    for (const [at, thick, look] of [
      [0.05, 0.16, { color: hide }],
      [0.32, 0.15, { color: steel, paint: flat }],
      [0.58, 0.17, { color: light, glow: 0.7 }],
      [0.86, 0.17, { color: steel, paint: flat }],
    ] as const) {
      const middle = cuff(at)
      const ring = Array.from({ length: 9 }, (_, index): Vec => {
        const turn = (index / 8) * 2 * Math.PI
        return [middle[0] + Math.cos(turn) * 0.58, middle[1] + Math.sin(turn) * 0.5, middle[2] + Math.sin(turn) * 0.34]
      })
      bent(mesh, ring, () => thick, look, 6, 16)
    }
    for (const finger of [-0.36, -0.12, 0.12, 0.36])
      bead(mesh, [side * 1.85 + finger, 2.5, 0.42], [0.15, 0.2, 0.2], { color: darker(skin, 0.82) }, 1)
  }
  return mesh
}

export const GIANTS = {
  caesar: () => caesar(CAESAR),
  darkCaesar,
  tyrantCaesar,
  dragon: () => dragon(DRAGON),
  lightDragon: () => dragon(LIGHT_DRAGON),
  tyrantDragon,
  kong,
}
