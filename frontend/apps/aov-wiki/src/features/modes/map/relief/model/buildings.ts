// The buildings of the model: towers, main buildings, altars and the gate. Each is built once, round its own foot, and
// set down wherever the map has one. They face the reader (y grows towards them) and measure in percent of the map.

import {
  ball,
  bent,
  dice,
  newMesh,
  PAINT,
  sheet,
  spike,
  spun,
  stone,
  vertex,
  type Color,
  type Look,
  type Mesh,
  type Vec,
} from "./mesh.ts"

const SILVER: Color = [204, 214, 228]
const STEEL: Color = [132, 150, 194]
const BLUE: Color = [58, 120, 226]
const LIGHT_BLUE: Color = [120, 205, 255]
const WARM_STONE: Color = [190, 166, 142]
const BROWN: Color = [122, 92, 80]
const FIRE: Color = [255, 92, 44]
const GOLD_FIRE: Color = [255, 178, 84]

const round = (turn: number, far: number, high: number): Vec => [
  Math.cos((turn * Math.PI) / 180) * far,
  Math.sin((turn * Math.PI) / 180) * far,
  high,
]

/** A ball of light or a smooth bead. */
export function bead(mesh: Mesh, at: Vec, size: number | Vec, look: Look, detail = 2) {
  const half = typeof size === "number" ? ([size, size, size] as const) : size
  const start = mesh.paints.length
  const { points, triangles } = ball(detail)
  for (const point of points)
    vertex(mesh, [at[0] + point[0] * half[0], at[1] + point[1] * half[1], at[2] + point[2] * half[2]], point, look)
  for (const corner of triangles) mesh.triangles.push(start + corner)
}

/** A pointed crystal standing on its foot. */
export function crystal(mesh: Mesh, at: Vec, high: number, wide: number, look: Look, lean: readonly [number, number]) {
  spun(
    mesh,
    at,
    [
      [wide * 0.55, 0],
      [wide, high * 0.42],
      [0.01, high],
    ],
    5,
    look,
    { lean, twist: 0.3 },
  )
}

/** A tower of the blue side: four silver petals round a thin column of light. */
function blueTower() {
  const mesh = newMesh()
  spun(
    mesh,
    [0, 0, 0],
    [
      [1.08, 0],
      [1.1, 0.1],
      [1.0, 0.16],
    ],
    40,
    { color: [176, 186, 208] },
  )
  spun(
    mesh,
    [0, 0, 0],
    [
      [0.98, 0.1],
      [0.9, 0.34],
      [0.66, 0.66],
      [0.6, 0.74],
      [0.5, 0.74],
      [0.42, 0.56],
    ],
    40,
    {
      color: STEEL,
    },
  )
  for (let index = 0; index < 7; index++) {
    const way = [0, 0.35, 0.7, 1].map((share) =>
      round((index * 360) / 7 + share * 95, 1.0 - share * 0.37, 0.14 + share * 0.56),
    )
    bent(mesh, way, (share) => 0.075 * Math.sin(Math.PI * (0.12 + share * 0.8)), { color: SILVER }, 6, 12)
  }
  bead(mesh, [0, 0, 0.58], [0.4, 0.4, 0.12], { color: LIGHT_BLUE, glow: 0.75 })
  spun(
    mesh,
    [0, 0, 0.6],
    [
      [0.07, 0],
      [0.1, 1.1],
      [0.17, 2.1],
      [0.2, 2.3],
    ],
    12,
    (share) => ({
      color: [70 + share * 50, 140 + share * 50, 255],
      glow: 0.72,
    }),
  )
  spun(
    mesh,
    [0, 0, 2.85],
    [
      [0.18, 0],
      [0.38, 0.22],
      [0.46, 0.36],
      [0.38, 0.4],
      [0.28, 0.26],
    ],
    24,
    { color: SILVER },
  )
  bead(mesh, [0, 0, 3.16], [0.3, 0.3, 0.12], { color: [150, 225, 255], glow: 1 })
  for (let index = 0; index < 4; index++) {
    const turn = 40 + index * 90
    const tall = index % 2 ? 1 : 0.93
    const way = [
      round(turn - 26, 0.36, 0.72),
      round(turn - 8, 1.0, 1.35 * tall),
      round(turn + 8, 1.3, 2.35 * tall),
      round(turn + 26, 1.08, 3.4 * tall),
      round(turn + 44, 0.42, 4.45 * tall),
    ]
    const wide = (share: number) => 0.6 * Math.sin(Math.PI * Math.min(1, 0.06 + share * 0.94)) ** 0.8 + 0.012
    const side = round(turn + 92, 1, 0)
    sheet(
      mesh,
      way,
      wide,
      side,
      (share, across) => ({
        color: across > 0.5 ? [186, 200, 228] : across < -0.5 ? [226, 232, 242] : [244, 247, 250],
        glow: share > 0.92 ? 0.35 : 0.14,
      }),
      { steps: 16, cup: 0.42, thick: 0.05 },
    )
    const inner = way.map((point): Vec => [point[0] * 0.93, point[1] * 0.93, point[2]])
    sheet(mesh, inner, (share) => wide(share) * 0.9, side, { color: BLUE, glow: 0.28 }, { steps: 16, cup: 0.42 })
    // A line of light down the back of each petal.
    const vein = way.map((point): Vec => [point[0] * 1.045, point[1] * 1.045, point[2]])
    bent(mesh, vein, (share) => 0.03 * Math.sin(Math.PI * share), { color: LIGHT_BLUE, glow: 0.9 }, 5, 14)
  }
  return mesh
}

/** A tower of the red side: a leaning stone spire with fire in its heart and at its tip. */
function redTower() {
  const mesh = newMesh()
  const random = dice(21)
  spun(
    mesh,
    [0, 0, 0],
    [
      [1.12, 0],
      [1.12, 0.14],
      [0.98, 0.24],
      [0.9, 0.24],
    ],
    9,
    { color: WARM_STONE, paint: PAINT.FACET },
  )
  spun(
    mesh,
    [0, 0, 0.2],
    [
      [0.9, 0],
      [0.62, 0.5],
      [0.4, 0.62],
    ],
    8,
    { color: BROWN, paint: PAINT.FACET },
    { wave: 0.08 },
  )
  // The burning heart.
  spun(
    mesh,
    [0, 0, 0.5],
    [
      [0.34, 0],
      [0.24, 1.3],
      [0.14, 2.4],
    ],
    7,
    { color: FIRE, glow: 0.8, paint: PAINT.FACET },
  )
  for (let index = 0; index < 5; index++) {
    const turn = index * 72 + 18
    const foot = round(turn, 0.72, 0.2)
    const waist = round(turn + 9, 0.42, 1.5)
    const top = round(turn + 22, 0.2 + random() * 0.1, 2.95 + random() * 0.5)
    bent(
      mesh,
      [foot, waist, top],
      (share) => 0.235 * (1 - share * 0.78),
      (share) => ({
        color: [212 - share * 30, 188 - share * 40, 162 - share * 40],
        paint: PAINT.FACET,
      }),
      5,
      7,
    )
    if (index % 2 === 0)
      spike(
        mesh,
        round(turn + 6, 0.5, 1.1),
        round(turn + 14, 1.0, 1.75),
        0.12,
        { color: WARM_STONE, paint: PAINT.FACET },
        5,
      )
  }
  for (let index = 0; index < 5; index++) {
    const turn = index * 72
    spike(
      mesh,
      round(turn, 0.16, 3.05),
      round(turn + 30, 0.42, 3.85 + (index % 2) * 0.2),
      0.12,
      (share) => ({
        color: share > 0.6 ? GOLD_FIRE : FIRE,
        glow: 0.85,
        paint: PAINT.FACET,
      }),
      5,
    )
  }
  crystal(mesh, [0, 0, 2.9], 1.6, 0.3, { color: [255, 122, 62], glow: 0.9, paint: PAINT.FACET }, [0, 0])
  return mesh
}

/** The blue main building: silver bands woven round a well of light, and the orb floating over it. */
function blueBase() {
  const mesh = newMesh()
  // A six-pointed plinth with channels of light.
  const plinth = (outer: number, inner: number, high: number, look: Look) => {
    const start = mesh.paints.length
    for (const level of [0, 1])
      for (let index = 0; index < 12; index++) {
        const at = round(index * 30 + 15, index % 2 ? inner : outer, level ? high : 0)
        vertex(mesh, at, level ? [0, 0, 1] : [at[0], at[1], 0], look)
      }
    const middle = vertex(mesh, [0, 0, high], [0, 0, 1], look)
    for (let index = 0; index < 12; index++) {
      const next = (index + 1) % 12
      mesh.triangles.push(start + index, start + next, start + 12 + index)
      mesh.triangles.push(start + next, start + 12 + next, start + 12 + index)
      mesh.triangles.push(start + 12 + index, start + 12 + next, middle)
    }
  }
  plinth(3.75, 3.0, 0.22, { color: [198, 196, 182], paint: PAINT.FACET })
  plinth(3.35, 2.68, 0.3, { color: [70, 142, 232], glow: 0.55, paint: PAINT.FACET })
  plinth(3.0, 2.35, 0.42, { color: [176, 186, 204], paint: PAINT.FACET })
  bead(mesh, [0, 0, 0.5], [1.5, 1.5, 0.3], { color: [60, 130, 240], glow: 0.7 })
  for (let index = 0; index < 6; index++) {
    const turn = index * 60
    const way = [
      round(turn, 2.45, 0.35),
      round(turn + 30, 2.35, 1.1),
      round(turn + 62, 1.95, 1.85),
      round(turn + 98, 1.45, 2.05),
      round(turn + 130, 1.15, 1.55),
      round(turn + 150, 1.25, 0.7),
    ]
    sheet(
      mesh,
      way,
      (share) => 0.36 * Math.sin(Math.PI * (0.1 + share * 0.82)) + 0.03,
      [0, 0, 1],
      (share, across) => ({
        color: across < 0 ? [240, 243, 247] : across > 0 ? [170, 184, 212] : [222, 229, 240],
        glow: 0.16 + (share > 0.9 ? 0.1 : 0),
      }),
      { steps: 22, cup: 0.3, thick: 0.08 },
    )
  }
  for (let index = 0; index < 6; index++) {
    const turn = index * 60 + 34
    const way = [
      round(turn, 2.3, 0.4),
      round(turn + 4, 2.55, 1.2),
      round(turn + 10, 2.3, 2.1),
      round(turn + 18, 1.85, 2.75),
    ]
    sheet(
      mesh,
      way,
      (share) => 0.4 * (1 - share) ** 0.7 * (0.55 + share),
      round(turn + 90, 1, 0),
      (_, across) => ({
        color: across > 0.5 ? [176, 188, 212] : [240, 242, 244],
        glow: 0.14,
      }),
      { steps: 9, cup: 0.35, thick: 0.05 },
    )
  }
  bead(mesh, [0, 0, 3.55], 0.66, { color: [92, 186, 255], glow: 0.9 }, 3)
  for (let index = 0; index < 4; index++) {
    const turn = index * 90 + 20
    const way = [
      round(turn - 50, 0.3, 2.86),
      round(turn - 10, 0.8, 3.2),
      round(turn + 30, 0.84, 3.8),
      round(turn + 70, 0.36, 4.35),
    ]
    sheet(
      mesh,
      way,
      (share) => 0.24 * Math.sin(Math.PI * (0.08 + share * 0.86)),
      round(turn + 95, 1, 0),
      {
        color: [232, 236, 242],
      },
      { steps: 10, cup: 0.4, thick: 0.03 },
    )
  }
  return mesh
}

/** The red main building: a burning mountain of cracked stone inside a ring of fangs. */
function redBase() {
  const mesh = newMesh()
  const random = dice(5)
  spun(
    mesh,
    [0, 0, 0],
    [
      [3.5, 0],
      [3.45, 0.2],
      [3.1, 0.34],
      [2.7, 0.34],
    ],
    11,
    { color: [204, 184, 160], paint: PAINT.FACET },
    {
      wave: 0.05,
    },
  )
  spun(
    mesh,
    [0, 0, 0.16],
    [
      [2.85, 0],
      [2.6, 0.22],
    ],
    22,
    { color: FIRE, glow: 0.8 },
  )
  spun(
    mesh,
    [0, 0, 0.2],
    [
      [2.3, 0],
      [1.75, 0.75],
      [1.05, 1.75],
      [0.62, 2.35],
    ],
    9,
    { color: [168, 132, 112], paint: PAINT.FACET },
    {
      wave: 0.09,
    },
  )
  for (let index = 0; index < 7; index++) {
    const turn = index * 51.4 + random() * 10
    const foot = round(turn, 2.3 + random() * 0.2, 0.2)
    const bend = round(turn + 4, 1.75, 1.5 + random() * 0.3)
    const tip = round(turn + 14, 0.95 + random() * 0.25, 2.7 + random() * 0.7)
    bent(
      mesh,
      [foot, bend, tip],
      (share) => 0.62 * (1 - share) ** 0.8,
      (share) => ({
        color: [218 - share * 40, 194 - share * 56, 168 - share * 60],
        paint: PAINT.FACET,
      }),
      5,
      8,
    )
    const crack = round(turn + 25, 2.1, 0.4)
    bent(
      mesh,
      [crack, round(turn + 25, 1.5, 1.2), round(turn + 26, 0.9, 2.05)],
      () => 0.12,
      {
        color: GOLD_FIRE,
        glow: 0.95,
      },
      5,
      6,
    )
  }
  for (let index = 0; index < 7; index++) {
    const turn = index * 51
    spike(
      mesh,
      round(turn, 0.45, 2.3),
      round(turn + 24, 0.75, 3.5 + random() * 0.6),
      0.24,
      (share) => ({
        color: share > 0.55 ? GOLD_FIRE : FIRE,
        glow: 0.9,
        paint: PAINT.FACET,
      }),
      5,
    )
  }
  crystal(mesh, [0, 0, 2.2], 2.6, 0.55, { color: [255, 110, 56], glow: 0.92, paint: PAINT.FACET }, [0.1, 0])
  return mesh
}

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
