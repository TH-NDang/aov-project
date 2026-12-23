// The buildings of the model: towers, main buildings, altars and the gate. Each is built once, round its own foot, and
// set down wherever the map has one. They face the reader (y grows towards them) and measure in percent of the map.

import {
  add,
  along,
  ball,
  bent,
  carve,
  cross,
  dice,
  newMesh,
  PAINT,
  scale,
  sheet,
  spike,
  spun,
  stone,
  sub,
  unit,
  vertex,
  type Color,
  type Look,
  type Mesh,
  type Vec,
} from "./mesh.ts"

const PETAL_EDGE: Color = [226, 236, 240]
const BASIN: Color = [96, 118, 158]
const BLUE: Color = [66, 134, 226]
const LIGHT_BLUE: Color = [118, 208, 255]
const BONE: Color = [206, 196, 188]
const BONE_SHADE: Color = [164, 150, 146]
const RUST: Color = [150, 98, 70]
const EMBER: Color = [255, 98, 52]
const LIGHT_EMBER: Color = [255, 170, 110]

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

/** A block with flat sides that narrows on its way: `side` is the direction across it, its size given at both ends. */
function beam(
  mesh: Mesh,
  from: Vec,
  to: Vec,
  side: Vec,
  [wideFrom, wideTo]: readonly [number, number],
  [deepFrom, deepTo]: readonly [number, number],
  look: Look | ((face: number) => Look),
) {
  const ahead = unit(sub(to, from))
  const face = unit(cross(ahead, side))
  const across = unit(cross(face, ahead))
  const corner = (at: Vec, wide: number, deep: number, u: number, v: number) =>
    add(at, add(scale(across, u * wide), scale(face, v * deep)))
  const ring = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const
  ring.forEach(([u, v], index) => {
    const [nextU, nextV] = ring[(index + 1) % 4]!
    const out = unit(add(scale(across, u + nextU), scale(face, v + nextV)))
    quad(
      mesh,
      [
        corner(from, wideFrom, deepFrom, u, v),
        corner(from, wideFrom, deepFrom, nextU, nextV),
        corner(to, wideTo, deepTo, nextU, nextV),
        corner(to, wideTo, deepTo, u, v),
      ],
      out,
      typeof look === "function" ? look(index) : look,
    )
  })
  quad(
    mesh,
    ring.map(([u, v]) => corner(to, wideTo, deepTo, u, v)),
    ahead,
    typeof look === "function" ? look(4) : look,
  )
}

function quad(mesh: Mesh, corners: readonly Vec[], normal: Vec, look: Look) {
  const [a, b, c, d] = corners.map((corner) => vertex(mesh, corner, normal, look)) as [number, number, number, number]
  mesh.triangles.push(a, b, c, a, c, d)
}

/** A flat plate of any outline round the foot, its rim a little narrower at the top. */
function plate(mesh: Mesh, outline: readonly Vec[], low: number, high: number, look: Look, rim = 0.94) {
  const count = outline.length
  const middle = vertex(mesh, [0, 0, high], [0, 0, 1], look)
  outline.forEach((corner, index) => {
    const next = outline[(index + 1) % count]!
    const lower = ([x, y]: Vec): Vec => [x, y, low]
    const upper = ([x, y]: Vec): Vec => [x * rim, y * rim, high]
    quad(mesh, [lower(corner), lower(next), upper(next), upper(corner)], unit(add(corner, next)), look)
    const a = vertex(mesh, upper(corner), [0, 0, 1], look)
    const b = vertex(mesh, upper(next), [0, 0, 1], look)
    mesh.triangles.push(a, b, middle)
  })
}

/** A gem with two points, hanging in the air. */
function gem(mesh: Mesh, at: Vec, wide: number, up: number, down: number, look: Look, twist = 0) {
  spun(
    mesh,
    [at[0], at[1], at[2] - down],
    [
      [0.01, 0],
      [wide, down],
      [0.01, down + up],
    ],
    4,
    look,
    { twist },
  )
}

/** A tower of the blue side: broad petals that wind up round a column of light, on a blue basin. */
function blueTower() {
  const mesh = newMesh()
  spun(
    mesh,
    [0, 0, 0],
    [
      [1.16, 0],
      [1.18, 0.1],
      [1.1, 0.18],
      [1.0, 0.2],
      [0.92, 0.42],
      [0.66, 0.62],
      [0.52, 0.6],
      [0.4, 0.42],
    ],
    40,
    (share) => ({ color: share < 0.35 ? [122, 138, 164] : BASIN, glow: 0.06 }),
  )
  for (let index = 0; index < 6; index++) {
    const way = [0, 0.35, 0.7, 1].map((share) =>
      round(index * 60 + share * 120, 1.06 - share * 0.5, 0.2 + share * 0.46),
    )
    sheet(
      mesh,
      way,
      (share) => 0.2 * Math.sin(Math.PI * (0.1 + share * 0.8)) + 0.02,
      [0, 0, 1],
      (_, across) => ({ color: across > 0 ? [186, 206, 232] : [122, 152, 214], glow: 0.1 }),
      { steps: 10, cup: 0.35, thick: 0.05 },
    )
  }
  bead(mesh, [0, 0, 0.52], [0.42, 0.42, 0.14], { color: LIGHT_BLUE, glow: 0.8 })
  spun(
    mesh,
    [0, 0, 0.55],
    [
      [0.13, 0],
      [0.12, 1.4],
      [0.2, 2.6],
      [0.26, 2.95],
    ],
    12,
    (share) => ({ color: [78 + share * 50, 158 + share * 50, 255], glow: 0.8 }),
  )
  // The cup that holds the light, open to the top.
  spun(
    mesh,
    [0, 0, 3.3],
    [
      [0.2, 0],
      [0.44, 0.24],
      [0.56, 0.46],
      [0.47, 0.52],
      [0.34, 0.32],
    ],
    24,
    { color: PETAL_EDGE, glow: 0.1 },
  )
  bead(mesh, [0, 0, 3.72], [0.36, 0.36, 0.12], { color: [140, 224, 255], glow: 1 })
  for (let index = 0; index < 4; index++) {
    const turn = 25 + index * 90
    const tall = [1, 0.93, 1.05, 0.96][index]!
    const way = [
      round(turn - 40, 0.42, 0.6),
      round(turn - 16, 1.0, 1.35 * tall),
      round(turn + 6, 1.32, 2.5 * tall),
      round(turn + 28, 1.16, 3.7 * tall),
      round(turn + 50, 0.5, 4.75 * tall),
    ]
    const wide = (share: number) => 0.66 * Math.sin(Math.PI * Math.min(1, 0.07 + share * 0.93)) ** 0.8 + 0.012
    const side = round(turn + 92, 1, 0)
    carve(
      mesh,
      way,
      scale(side, -1),
      (share) => {
        const half = wide(share)
        const thick = 0.03 + half * 0.14
        return [
          [-half, -thick],
          [-half * 0.5, thick * 0.8],
          [half * 0.35, thick * 1.4],
          [half, -thick],
          [0, -thick * 0.4],
        ]
      },
      (share, strip) => {
        // Paler towards the light at the top, a blue breath from the basin at the foot.
        const tone = [138, 178, 204, 92, 80][strip]! * (0.86 + share * 0.16)
        return { color: [tone, tone * 1.03, tone * 1.05 + (1 - share) * 14], glow: 0.05 }
      },
      18,
    )
    const inner = way.map((point): Vec => [point[0] * 0.93, point[1] * 0.93, point[2]])
    sheet(mesh, inner, (share) => wide(share) * 0.92, side, { color: BLUE, glow: 0.42 }, { steps: 18, cup: 0.42 })
    for (const [away, size, light] of [
      [-0.45, 0.05, false],
      [0.3, 0.028, true],
    ] as const) {
      const vein = way.map((point): Vec => {
        const [x, y] = [point[0] * 1.05, point[1] * 1.05]
        return [x + side[0] * away * 0.5, y + side[1] * away * 0.5, point[2]]
      })
      bent(
        mesh,
        vein,
        (share) => size * Math.sin(Math.PI * share),
        light ? { color: LIGHT_BLUE, glow: 0.9 } : { color: [176, 170, 150] },
        5,
        14,
      )
    }
  }
  return mesh
}

/** A plinth of the red side: a square with steps cut into its corners. */
const stepped = (size: number, turn = 0): Vec[] =>
  Array.from({ length: 16 }, (_, index) =>
    round(index * 22.5 + turn, size * [1, 0.86, 0.98, 0.86][index % 4]! * (index % 8 < 4 ? 1 : 0.985), 0),
  )

/** A tower of the red side: four slabs of pale stone leaning to one point, a gem of fire over it. */
function redTower() {
  const mesh = newMesh()
  plate(mesh, stepped(1.42, 11), 0, 0.16, { color: [190, 150, 132], paint: PAINT.FACET })
  plate(mesh, stepped(1.24, 11), 0.16, 0.34, { color: [176, 162, 164], paint: PAINT.FACET })
  // The core shows as a rusty groove between the slabs.
  spun(
    mesh,
    [0, 0, 0.3],
    [
      [0.6, 0],
      [0.36, 1.6],
      [0.17, 3.7],
      [0.2, 3.95],
    ],
    8,
    (share) => ({ color: [RUST[0] - share * 20, RUST[1] - share * 14, RUST[2] - share * 8], paint: PAINT.FACET }),
  )
  for (let index = 0; index < 4; index++) {
    const turn = index * 90 + 34
    const across = round(turn + 90, 1, 0)
    beam(mesh, round(turn, 0.8, 0.3), round(turn, 0.2, 4.15), across, [0.32, 0.13], [0.17, 0.1], (face) => ({
      color: face === 1 || face === 4 ? [222, 212, 202] : face % 2 ? BONE : BONE_SHADE,
      paint: PAINT.FACET,
    }))
    // A buttress at each foot.
    beam(mesh, round(turn, 1.02, 0.3), round(turn, 0.72, 1.0), across, [0.24, 0.14], [0.16, 0.08], {
      color: [196, 182, 176],
      paint: PAINT.FACET,
    })
    beam(
      mesh,
      round(turn + 45, 0.86, 0.32),
      round(turn + 45, 0.52, 1.1),
      round(turn + 135, 1, 0),
      [0.2, 0.1],
      [0.1, 0.06],
      {
        color: RUST,
        paint: PAINT.FACET,
      },
    )
  }
  // The clasp under the gem, and its light.
  plate(
    mesh,
    Array.from({ length: 8 }, (_, index) => round(index * 45, index % 2 ? 0.42 : 0.34, 0)),
    4.0,
    4.3,
    { color: [168, 108, 78], paint: PAINT.FACET },
    0.7,
  )
  for (let index = 0; index < 4; index++) {
    const turn = index * 90 + 34
    spike(
      mesh,
      round(turn, 0.3, 4.15),
      round(turn, 0.62, 4.75),
      0.12,
      { color: [255, 132, 74], glow: 0.7, paint: PAINT.FACET },
      4,
    )
  }
  gem(mesh, [0, 0, 4.9], 0.46, 0.5, 0.42, { color: [255, 138, 84], glow: 0.85, paint: PAINT.FACET }, 0.6)
  gem(mesh, [0, 0, 4.9], 0.24, 0.62, 0.3, { color: [255, 226, 170], glow: 1, paint: PAINT.FACET }, 0.6)
  return mesh
}

/** The blue main building: a flower of stone lying open in a pointed pool, and the orb that floats at its edge. */
function blueBase() {
  const mesh = newMesh()
  const pool = (size: number): Vec[] =>
    Array.from({ length: 36 }, (_, index) => {
      const share = Math.abs(((index / 6) % 1) - 0.5) * 2
      return round(index * 10 + 12, size * (0.86 + 0.16 * share ** 2.2), 0)
    })
  plate(mesh, pool(3.75), 0, 0.2, { color: [186, 184, 170], paint: PAINT.FACET }, 0.97)
  plate(mesh, pool(3.5), 0.2, 0.3, { color: [138, 134, 122], paint: PAINT.FACET }, 0.98)
  plate(mesh, pool(3.34), 0.3, 0.33, { color: [104, 190, 244], glow: 0.62 }, 0.99)
  spun(
    mesh,
    [0, 0, 0.3],
    [
      [2.62, 0],
      [2.2, 0.3],
      [1.1, 0.12],
      [0.05, 0.08],
    ],
    30,
    (share) => ({ color: [96 - share * 50, 128 - share * 20, 158 + share * 60], glow: share * 0.75 }),
  )
  // Leaves of stone that wind up over the rim of a bowl and into it, each folded along its middle.
  const bowl: Vec[] = [
    [2.85, 0, 0.3],
    [2.78, 0, 0.95],
    [2.35, 0, 1.45],
    [1.55, 0, 1.6],
    [0.95, 0, 1.15],
  ]
  const leaves = 13
  const shapes = [
    { end: 1, rise: 0.05, wide: 17 },
    { end: 0.8, rise: 0.75, wide: 15 },
    { end: 0.66, rise: 0.3, wide: 16 },
    { end: 0.9, rise: 0.5, wide: 14 },
  ]
  const slate = (tone: number): Look => ({ color: [tone, tone + 3, tone - 2], glow: 0.05 })
  for (let index = 0; index < leaves; index++) {
    const { end, rise, wide } = shapes[index % shapes.length]!
    const turnAt = (share: number) => (index * 360) / leaves + share * 118
    const way = [0, 0.2, 0.4, 0.6, 0.8, 1].map((share) => {
      const [far, , high] = along(bowl, share * end)
      return round(turnAt(share), far * 1.04, high + rise * share ** 3)
    })
    carve(
      mesh,
      way,
      (share) => round(turnAt(share) - 90, 1, 0),
      (share) => {
        const half = (wide / 57.3) * 1.75 * Math.sin(Math.PI * (0.12 + share * 0.88)) ** 0.8 + 0.01
        return [
          [-half, -0.04],
          [-half * 0.45, 0.07],
          [half * 0.55, 0.16],
          [half, 0.05],
          [half * 0.5, -0.08],
        ]
      },
      (_, strip) => slate([104, 142, 186, 62, 50][strip]! * (1 - (index % 3) * 0.07)),
      18,
    )
  }
  for (let index = 0; index < 4; index++)
    spike(
      mesh,
      round(index * 90 + 20, 0.4, 0.4),
      round(index * 90 + 20, 0.16, 1.0),
      0.2,
      { color: [92, 126, 176], glow: 0.2 },
      6,
    )
  // The orb, in the arms of three crescents.
  const orb: Vec = [-0.75, -1.35, 3.0]
  bead(mesh, orb, 0.62, { color: [76, 206, 255], glow: 0.95 }, 3)
  for (let index = 0; index < 3; index++) {
    const turn = index * 120 + 30
    const way = [-70, -25, 25, 75].map((bend): Vec => {
      const [x, y] = round(turn + bend * 0.7, 0.86 * Math.cos((bend * Math.PI) / 220), 0)
      return [orb[0] + x, orb[1] + y, orb[2] + Math.sin((bend * Math.PI) / 180) * 0.92]
    })
    sheet(
      mesh,
      way,
      (share) => 0.34 * Math.sin(Math.PI * (0.06 + share * 0.9)),
      round(turn + 92, 1, 0),
      (_, across) => ({ color: across > 0.5 ? [150, 178, 226] : [232, 238, 246], glow: 0.16 }),
      { steps: 10, cup: 0.45, thick: 0.04 },
    )
  }
  return mesh
}

/** The red main building: a crown of stone blades round a core of glowing blocks, broken gems hanging over it. */
function redBase() {
  const mesh = newMesh()
  const random = dice(5)
  const stepsOf = (size: number): Vec[] =>
    Array.from({ length: 32 }, (_, index) => round(index * 11.25 + 4, size * [1, 1, 0.9, 0.9][index % 4]!, 0))
  plate(mesh, stepsOf(3.62), 0, 0.2, { color: [188, 172, 158], paint: PAINT.FACET }, 0.97)
  plate(mesh, stepsOf(3.36), 0.2, 0.26, { color: [118, 104, 98], paint: PAINT.FACET }, 0.98)
  plate(mesh, stepsOf(3.2), 0.26, 0.42, { color: [206, 194, 182], paint: PAINT.FACET }, 0.97)
  spun(
    mesh,
    [0, 0, 0.3],
    [
      [2.7, 0],
      [1.75, 1.5],
      [1.5, 1.45],
      [1.35, 0.5],
    ],
    18,
    (share) => ({
      color: share < 0.5 ? [156, 96, 64] : [226, 84, 44],
      glow: share < 0.5 ? 0.12 : 0.5,
      paint: PAINT.FACET,
    }),
  )
  const blades = 15
  for (let index = 0; index < blades; index++) {
    const turn = (index * 360) / blades + 6
    const tall = 1.75 + [0.1, 0.34, 0, 0.5, 0.18][index % 5]! + random() * 0.12
    beam(
      mesh,
      round(turn, 2.78, 0.36),
      round(turn, 1.52, tall),
      round(turn + 90, 1, 0),
      [0.47, 0.25],
      [0.17, 0.09],
      (face) => ({
        color: face === 1 || face === 4 ? [230, 220, 208] : face % 2 ? [210, 200, 192] : [168, 152, 146],
        paint: PAINT.FACET,
      }),
    )
    // A ridge down the back of each blade.
    beam(
      mesh,
      round(turn, 2.96, 0.38),
      round(turn, 1.66, tall - 0.12),
      round(turn + 90, 1, 0),
      [0.13, 0.05],
      [0.08, 0.05],
      {
        color: index % 4 ? [178, 164, 158] : [196, 118, 82],
        paint: PAINT.FACET,
      },
    )
  }
  for (const turn of [150, 205, 330])
    beam(
      mesh,
      round(turn, 1.95, 1.1),
      round(turn + 4, 1.36, 2.95),
      round(turn + 90, 1, 0),
      [0.36, 0.05],
      [0.12, 0.04],
      {
        color: [214, 202, 192],
        paint: PAINT.FACET,
      },
    )
  // The glowing blocks inside.
  for (let index = 0; index < 7; index++) {
    const turn = index * 51.4
    const far = index ? 0.78 : 0
    const high = index ? 1.35 + random() * 0.6 : 2.25
    beam(
      mesh,
      round(turn, far, 0.5),
      round(turn, far, high),
      round(turn + 90, 1, 0),
      [0.42, 0.36],
      [0.42, 0.36],
      (face) => ({
        color: face === 4 ? LIGHT_EMBER : face % 2 ? EMBER : [232, 70, 40],
        glow: 0.7,
        paint: PAINT.FACET,
      }),
    )
  }
  gem(mesh, [-0.15, -0.1, 4.35], 0.72, 0.62, 0.78, { color: [255, 116, 84], glow: 0.62, paint: PAINT.FACET }, 0.4)
  gem(mesh, [0.95, -0.25, 4.05], 0.46, 0.34, 0.5, { color: [255, 142, 112], glow: 0.55, paint: PAINT.FACET }, 0.9)
  gem(mesh, [-0.6, 0.2, 5.05], 0.42, 0.44, 0.34, { color: [255, 168, 140], glow: 0.6, paint: PAINT.FACET }, 0.2)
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
