// The small monsters of the camps: each is sculpted once, standing on its own foot and facing the reader (y grows
// towards them). Sizes are in percent of the map; `cast.ts` says how large and how far turned each one stands.

import { bead } from "./masonry.ts"
import {
  along,
  bent,
  cross,
  newMesh,
  PAINT,
  sheet,
  spike,
  spun,
  sub,
  unit,
  vertex,
  type Color,
  type Look,
  type Mesh,
  type Vec,
} from "./mesh.ts"
import { eyes, pair, sculpt } from "./sculpt.ts"

const flat = PAINT.FACET

const blend = (from: Color, to: Color, share: number): Color => {
  const by = Math.min(1, Math.max(0, share))
  return [from[0] + (to[0] - from[0]) * by, from[1] + (to[1] - from[1]) * by, from[2] + (to[2] - from[2]) * by]
}

/** The same place on the other side of the body. */
const mirrored = (way: readonly Vec[], side: number): Vec[] => way.map(([x, y, z]) => [x * side, y, z])

/** A plate of shell with a pale rim: the rim is a slightly larger plate that looks out from under it. */
function plate(
  mesh: Mesh,
  way: readonly Vec[],
  wide: (share: number) => number,
  side: Vec,
  look: (share: number, across: number) => Look,
  rim: Color,
  { cup = -0.3, steps = 7, out = 0.05 } = {},
) {
  sheet(mesh, way, wide, side, look, { steps, cup, thick: 0.04 })
  const end = along(way, 1)
  const before = along(way, 0.9)
  const longer: Vec = [
    end[0] + (end[0] - before[0]) * 0.6,
    end[1] + (end[1] - before[1]) * 0.6,
    end[2] + (end[2] - before[2]) * 0.6,
  ]
  const below = [...way.slice(0, -1), longer].map(([x, y, z]): Vec => [x, y, z - 0.035])
  sheet(
    mesh,
    below,
    (share) => wide(share) + out * Math.min(1, share * 3),
    side,
    { color: rim, paint: flat },
    { steps, cup },
  )
}

/**
 * One scale of a shell laid over a body: `at` gives its place `across` (-1 to 1) and `down` from its root (0) to its
 * lip (1), which stands off the body and ends in a thick edge.
 */
function scute(
  mesh: Mesh,
  at: (across: number, down: number) => Vec,
  look: (across: number, down: number) => Look,
  { wide = 6, long = 5, thick = 0.05 } = {},
) {
  const start = mesh.paints.length
  const row = wide + 1
  const middle = at(0, 0.5)
  const facing = (across: number, down: number): Vec => {
    const [left, right] = [at(across - 0.04, down), at(across + 0.04, down)]
    const [root, lip] = [at(across, down - 0.04), at(across, down + 0.04)]
    return unit(cross(sub(right, left), sub(lip, root)))
  }
  for (let step = 0; step <= long; step++)
    for (let column = 0; column <= wide; column++) {
      const [across, down] = [(column / wide) * 2 - 1, step / long]
      vertex(mesh, at(across, down), facing(across, down), look(across, down))
    }
  const facesOut = facing(0, 0.5)
  const join = (a: number, b: number, c: number, d: number) => mesh.triangles.push(a, b, c, b, d, c)
  for (let step = 0; step < long; step++)
    for (let column = 0; column < wide; column++) {
      const a = start + step * row + column
      join(a, a + 1, a + row, a + row + 1)
    }
  // The edge of the lip looks away from the root.
  const away = unit(sub(at(0, 1), middle))
  const lip = mesh.paints.length
  for (let column = 0; column <= wide; column++) {
    const across = (column / wide) * 2 - 1
    const edge = at(across, 1)
    for (const deep of [0, thick])
      vertex(mesh, sub(edge, [facesOut[0] * deep, facesOut[1] * deep, facesOut[2] * deep]), away, {
        ...look(across, 1),
        ...(deep ? { color: blend(look(across, 1).color, [30, 50, 60], 0.45) } : {}),
      })
  }
  for (let column = 0; column < wide; column++) {
    const a = lip + column * 2
    join(a, a + 2, a + 1, a + 3)
  }
}

export function monkey() {
  const mesh = newMesh()
  const fur: Color = [228, 122, 64]
  const paw: Color = [178, 72, 58]
  const cape: Color = [112, 92, 178]
  const white: Color = [238, 234, 242]
  sculpt(
    mesh,
    [
      { from: [0, -0.35, 0.5], to: [0, -0.02, 1.28], size: [0.38, 0.32], color: fur },
      { from: [0, -0.52, 0.72], to: [0, -0.3, 1.5], size: [0.29, 0.3], color: cape },
      { from: [0, 0.18, 1.66], size: 0.33, color: fur },
      { from: [0, 0.42, 1.6], size: 0.2, color: [236, 178, 142] },
      { from: [0, 0.52, 1.48], size: 0.13, color: [236, 178, 142] },
      ...pair({ from: [0.23, 0.28, 1.6], to: [0.2, 0.34, 1.36], size: [0.13, 0.06], color: white }),
      ...pair({ from: [0.26, -0.3, 0.42], to: [0.52, 0.42, 0.84], size: [0.21, 0.15], color: fur }),
      ...pair({ from: [0.52, 0.42, 0.84], to: [0.44, 0.3, 0.14], size: [0.14, 0.1], color: [212, 104, 60] }),
      ...pair({ from: [0.44, 0.34, 0.09], to: [0.48, 0.74, 0.07], size: [0.11, 0.09], color: paw }),
      // One arm hangs over the knee to the ground, the other holds its chin.
      { from: [0.34, -0.02, 1.26], to: [0.74, 0.44, 0.98], size: [0.15, 0.12], color: fur },
      { from: [0.74, 0.44, 0.98], to: [0.72, 0.86, 0.22], size: [0.12, 0.1], color: [212, 104, 60] },
      { from: [0.72, 0.9, 0.12], size: 0.12, color: paw },
      { from: [-0.34, -0.02, 1.26], to: [-0.66, 0.4, 0.98], size: [0.15, 0.12], color: fur },
      { from: [-0.66, 0.4, 0.98], to: [-0.2, 0.64, 1.28], size: [0.12, 0.09], color: [212, 104, 60] },
      { from: [-0.14, 0.62, 1.34], size: 0.1, color: paw },
    ],
    { melt: 0.12, cell: 0.06 },
  )
  // The ringed tail stands up behind it and curls at its tip.
  bent(
    mesh,
    [
      [0, -0.6, 0.36],
      [0.2, -1.05, 0.42],
      [0.42, -1.25, 1.1],
      [0.5, -1.2, 1.85],
      [0.62, -1.08, 2.4],
      [0.98, -1.0, 2.5],
      [1.06, -1.0, 2.16],
      [0.86, -1.0, 2.08],
    ],
    (share) => 0.125 - share * 0.03,
    (share) => ({ color: Math.floor(share * 17) % 2 ? paw : fur }),
    8,
    34,
  )
  eyes(mesh, [0.1, 0.56, 1.68], 0.045)
  // A leaf of a banana tree for a hat: it lies over its head and hangs down behind one ear.
  sheet(
    mesh,
    [
      [0.16, 0.52, 1.86],
      [0.06, 0.26, 2.07],
      [-0.14, -0.06, 2.05],
      [-0.36, -0.34, 1.74],
      [-0.48, -0.5, 1.3],
      [-0.5, -0.56, 0.98],
    ],
    (share) => 0.33 * Math.sin(Math.PI * (0.14 + share * 0.85)) ** 0.8,
    [0.8, -0.55, 0],
    (share, across) => ({
      color: across ? blend([118, 200, 40], [176, 232, 80], share) : [208, 244, 120],
      paint: PAINT.LEAF,
    }),
    { steps: 12, cup: -0.42, thick: 0.03 },
  )
  for (let lock = 0; lock < 9; lock++) {
    const lean = ((lock % 3) - 1) * 0.5
    const down = Math.floor(lock / 3) * 0.3
    spike(
      mesh,
      [Math.sin(lean) * 0.26, -0.5 - down * 0.4 - Math.cos(lean) * 0.12, 1.5 - down],
      [Math.sin(lean) * 0.42, -0.72 - down * 0.35 - Math.cos(lean) * 0.12, 1.08 - down],
      0.13,
      { color: lock % 2 ? cape : [134, 112, 200] },
      5,
    )
  }
  return mesh
}

export function rabbit() {
  const mesh = newMesh()
  const fur: Color = [188, 142, 218]
  const pink: Color = [222, 150, 230]
  const white: Color = [252, 246, 250]
  const paw: Color = [232, 218, 200]
  const teal: Color = [96, 218, 212]
  const cyan: Color = [92, 222, 252]
  sculpt(
    mesh,
    [
      { from: [0, -0.5, 0.5], to: [0, 0.08, 0.68], size: [0.44, 0.34], color: fur },
      { from: [0, 0.2, 0.86], size: 0.3, color: teal },
      { from: [0, 0.42, 1.22], size: 0.4, color: pink },
      { from: [0, 0.66, 1.1], size: 0.27, color: white },
      ...pair({ from: [0.2, 0.56, 1.1], size: 0.22, color: white }),
      { from: [0, 0.6, 1.36], to: [0, 0.4, 1.56], size: [0.13, 0.08], color: white },
      ...pair({ from: [0.17, 0.24, 0.5], to: [0.17, 0.44, 0.16], size: [0.14, 0.11], color: fur }),
      ...pair({ from: [0.17, 0.52, 0.09], size: 0.12, color: paw }),
      ...pair({ from: [0.28, -0.45, 0.42], to: [0.36, -0.12, 0.16], size: [0.28, 0.14], color: fur }),
      ...pair({ from: [0.38, 0.02, 0.08], size: 0.12, color: paw }),
      { from: [0, -0.98, 0.66], size: 0.17, color: [240, 246, 176] },
    ],
    { melt: 0.12, cell: 0.06 },
  )
  // A ruff of leaves round its neck.
  for (let leaf = 0; leaf < 11; leaf++) {
    const turn = (leaf / 11) * 2 * Math.PI
    const [c, s] = [Math.cos(turn), Math.sin(turn)]
    sheet(
      mesh,
      [
        [c * 0.24, 0.24 + s * 0.22, 0.94],
        [c * 0.42, 0.26 + s * 0.38, 0.82],
        [c * 0.5, 0.28 + s * 0.46, 0.58],
      ],
      (share) => 0.14 * Math.sin(Math.PI * (0.25 + share * 0.74)),
      [-s, c, 0],
      (share) => ({ color: blend(teal, [150, 240, 226], share) }),
      { steps: 4, cup: -0.2 },
    )
  }
  for (let tuft = 0; tuft < 7; tuft++) {
    const turn = (tuft / 7) * 2 * Math.PI
    spike(
      mesh,
      [Math.cos(turn) * 0.06, -0.98, 0.66 + Math.sin(turn) * 0.06],
      [Math.cos(turn) * 0.2, -1.24, 0.72 + Math.sin(turn) * 0.2],
      0.08,
      { color: [244, 248, 190] },
      5,
    )
  }
  // Two ears longer than itself, feathered towards their tips: one stands up, the other lies out to its side.
  const ears: { way: Vec[]; out: number }[] = [
    {
      way: [
        [0.17, 0.34, 1.5],
        [0.34, 0.16, 2.1],
        [0.26, -0.06, 2.75],
        [-0.12, -0.2, 3.35],
        [-0.46, -0.24, 3.62],
      ],
      out: 1,
    },
    {
      way: [
        [-0.2, 0.3, 1.46],
        [-0.72, 0.1, 1.66],
        [-1.3, -0.12, 1.92],
        [-1.7, -0.24, 2.36],
        [-1.86, -0.28, 2.76],
      ],
      out: -1,
    },
  ]
  for (const { way, out } of ears) {
    const color = (share: number) => blend(blend(pink, [236, 190, 238], share * 2), cyan, (share - 0.42) * 2.4)
    sheet(
      mesh,
      way,
      (share) => 0.09 + 0.21 * Math.sin(Math.PI * Math.min(1, share * 1.02) ** 1.25) * (1 - share * 0.35),
      "reader",
      (share, across) => ({ color: across ? color(share) : blend(color(share), white, 0.45) }),
      { steps: 14, cup: 0.35, thick: 0.05 },
    )
    for (let feather = 0; feather < 9; feather++) {
      const share = 0.4 + feather * 0.065
      const at = along(way, share)
      const ahead = along(way, Math.min(1, share + 0.16))
      const side = feather % 2 ? 1 : -1
      const reach = 0.3 - feather * 0.012
      const way2: Vec[] = [
        at,
        [ahead[0] + side * out * reach * 0.6, ahead[1], ahead[2] + side * reach * 0.35],
        [
          ahead[0] + (ahead[0] - at[0]) * 0.7 + side * out * reach * 0.8,
          ahead[1] - 0.04,
          ahead[2] + (ahead[2] - at[2]) * 0.7 + side * reach * 0.45,
        ],
      ]
      sheet(
        mesh,
        way2,
        (along) => 0.085 * Math.sin(Math.PI * (0.2 + along * 0.79)),
        "reader",
        (along) => ({ color: blend(color(share), cyan, along * 0.7) }),
        { steps: 4 },
      )
    }
    const [root, next] = [along(way, 0.02), along(way, 0.2)]
    sheet(
      mesh,
      [root, along(way, 0.1), next].map(([x, y, z]): Vec => [x, y + 0.07, z - 0.02]),
      (share) => 0.08 * Math.sin(Math.PI * (0.2 + share * 0.78)),
      "reader",
      { color: [238, 96, 122] },
      { steps: 4 },
    )
  }
  for (const side of [-1, 1]) {
    bead(mesh, [side * 0.235, 0.735, 1.17], [0.095, 0.07, 0.11], { color: [46, 34, 52] })
    bead(mesh, [side * 0.255, 0.8, 1.21], 0.03, { color: white, glow: 1 }, 1)
  }
  bead(mesh, [0, 0.93, 1.1], [0.045, 0.035, 0.03], { color: [226, 104, 128] }, 1)
  return mesh
}

export function frog() {
  const mesh = newMesh()
  const bark: Color = [168, 112, 62]
  const green: Color = [96, 204, 58]
  // The stump it sits on: two thick roots under a pale cut.
  sculpt(
    mesh,
    [
      { from: [0, 0, 0.35], to: [0, 0, 1.05], size: [0.36, 0.44], color: bark },
      { from: [0.16, 0.24, 0.6], to: [0.24, 0.42, 0.04], size: [0.24, 0.26], color: [186, 126, 70] },
      { from: [-0.24, 0.12, 0.6], to: [-0.4, 0.2, 0.04], size: [0.2, 0.22], color: [150, 98, 56] },
      { from: [0.1, -0.25, 0.6], to: [0.16, -0.46, 0.04], size: [0.2, 0.2], color: [142, 92, 54] },
    ],
    { melt: 0.12, cell: 0.075 },
  )
  spun(
    mesh,
    [0, 0, 1.06],
    [
      [0.46, 0],
      [0.62, 0.04],
      [0.64, 0.13],
      [0.6, 0.16],
      [0.01, 0.17],
    ],
    15,
    (share) => ({ color: share > 0.6 ? [250, 232, 190] : [222, 176, 118] }),
    { wave: 0.02 },
  )
  // Shelves of orange fungus on its side.
  for (const [x, y, z, wide] of [
    [0.44, 0.22, 0.88, 0.3],
    [0.5, 0.05, 0.72, 0.22],
    [-0.3, 0.42, 0.9, 0.16],
  ] as const) {
    bead(mesh, [x, y, z], [wide, wide, 0.06], { color: [240, 138, 66] })
    bead(mesh, [x, y, z + 0.035], [wide * 0.74, wide * 0.74, 0.045], { color: [250, 176, 104] })
  }
  sculpt(
    mesh,
    [
      { from: [0.02, -0.26, 1.42], to: [0, 0.14, 1.56], size: [0.25, 0.28], color: green },
      { from: [0, 0.3, 1.5], size: 0.24, color: green },
      { from: [0, 0.34, 1.4], size: 0.2, color: [226, 240, 150] },
      ...pair({ from: [0.17, 0.24, 1.72], size: 0.12, color: [128, 214, 60] }),
      ...pair({ from: [0.24, -0.24, 1.38], to: [0.42, 0.02, 1.34], size: [0.17, 0.09], color: green }),
      ...pair({ from: [0.42, 0.02, 1.34], to: [0.38, 0.18, 1.26], size: [0.08, 0.07], color: [62, 178, 214] }),
      ...pair({ from: [0.2, 0.26, 1.42], to: [0.28, 0.46, 1.27], size: [0.08, 0.07], color: [62, 178, 214] }),
    ],
    { melt: 0.09, cell: 0.05 },
  )
  // Orange stripes run down both sides of its back.
  for (const side of [-1, 1])
    bent(
      mesh,
      [
        [side * 0.1, 0.12, 1.82],
        [side * 0.17, -0.12, 1.75],
        [side * 0.17, -0.36, 1.57],
        [side * 0.08, -0.5, 1.4],
      ],
      (share) => 0.05 * Math.sin(Math.PI * (0.2 + share * 0.7)),
      { color: [232, 98, 44] },
      5,
      8,
    )
  for (const side of [-1, 1]) {
    bead(mesh, [side * 0.2, 0.32, 1.74], 0.085, { color: [255, 196, 46], glow: 0.3 })
    bead(mesh, [side * 0.225, 0.395, 1.745], [0.04, 0.025, 0.05], { color: [140, 40, 24] }, 1)
  }
  // Parasols of pale blue petals and dark leaves behind it.
  for (const [x, y, high, wide] of [
    [-0.42, -0.24, 2.12, 0.36],
    [-0.56, 0.06, 1.72, 0.26],
  ] as const) {
    bent(
      mesh,
      [
        [x * 0.8, y, 1.2],
        [x * 0.92, y - 0.03, (1.2 + high) / 2],
        [x, y, high],
      ],
      () => 0.045,
      { color: [84, 78, 168] },
      6,
      6,
    )
    for (let petal = 0; petal < 6; petal++) {
      const turn = (petal / 6) * 2 * Math.PI
      sheet(
        mesh,
        [
          [x, y, high + 0.03],
          [x + Math.cos(turn) * wide * 0.6, y + Math.sin(turn) * wide * 0.6, high],
          [x + Math.cos(turn) * wide, y + Math.sin(turn) * wide, high - wide * 0.42],
        ],
        (share) => wide * 0.42 * Math.sin(Math.PI * (0.12 + share * 0.8)),
        [-Math.sin(turn), Math.cos(turn), 0],
        (share) => ({ color: blend([206, 216, 252], [104, 170, 240], share) }),
        { steps: 4, cup: -0.2 },
      )
    }
  }
  for (const turn of [-2.2, -1.6, -0.9])
    sheet(
      mesh,
      [
        [-0.3, -0.3, 1.22],
        [-0.3 + Math.cos(turn) * 0.26, -0.3 + Math.sin(turn) * 0.26, 1.5],
        [-0.3 + Math.cos(turn) * 0.46, -0.3 + Math.sin(turn) * 0.46, 1.62],
      ],
      (share) => 0.15 * Math.sin(Math.PI * (0.12 + share * 0.87)),
      [-Math.sin(turn), Math.cos(turn), 0],
      { color: [34, 138, 78], paint: PAINT.LEAF },
      { steps: 4, cup: 0.2 },
    )
  return mesh
}

export function lizard() {
  const mesh = newMesh()
  const gold: Color = [248, 168, 66]
  const red: Color = [210, 70, 74]
  const blue: Color = [66, 152, 218]
  const cream: Color = [246, 240, 230]
  sculpt(
    mesh,
    [
      { from: [0, -0.95, 0.46], to: [0, 0.12, 0.6], size: [0.28, 0.38], color: gold },
      { from: [0, 0.42, 0.52], size: 0.33, color: cream },
      { from: [0, 0.4, 0.72], size: 0.32, color: gold },
      { from: [0, 0.78, 0.94], size: 0.36, color: [252, 190, 78], flat: [1.05, 1, 0.8] },
      { from: [0, 1.1, 0.84], size: 0.22, color: [252, 190, 78], flat: [1.1, 1, 0.75] },
      { from: [0, 1.0, 0.7], size: 0.2, color: cream, flat: [1.1, 1, 0.7] },
      { from: [0, 0.48, 1.06], size: 0.2, color: red },
      ...pair({ from: [0.3, 0.18, 0.6], to: [0.84, 0.36, 0.54], size: [0.21, 0.16], color: gold }),
      ...pair({ from: [0.84, 0.36, 0.54], to: [1.0, 0.7, 0.16], size: [0.16, 0.13], color: red }),
      ...pair({ from: [1.0, 0.78, 0.09], to: [1.06, 0.92, 0.07], size: [0.14, 0.12], color: red }),
      ...pair({ from: [0.22, -0.88, 0.46], to: [0.76, -0.84, 0.48], size: [0.2, 0.15], color: [232, 122, 70] }),
      ...pair({ from: [0.76, -0.84, 0.48], to: [0.98, -0.56, 0.14], size: [0.15, 0.12], color: red }),
      ...pair({ from: [1.0, -0.5, 0.09], to: [1.06, -0.38, 0.07], size: [0.13, 0.11], color: red }),
    ],
    { melt: 0.13, cell: 0.065 },
  )
  bent(
    mesh,
    [
      [0, -0.8, 0.48],
      [0.02, -1.45, 0.42],
      [0.06, -2.05, 0.34],
      [-0.1, -2.5, 0.42],
      [-0.72, -2.72, 0.6],
      [-1.4, -2.62, 0.5],
    ],
    (share) => 0.25 * (1 - share) ** 0.8 + 0.015,
    (share) => ({ color: blend(red, blue, (share - 0.45) * 5) }),
    9,
    22,
  )
  bent(
    mesh,
    [
      [0, -0.9, 0.73],
      [0.02, -1.45, 0.62],
      [0.06, -2.0, 0.48],
      [-0.06, -2.4, 0.5],
    ],
    (share) => 0.075 * (1 - share * 0.7),
    { color: blue },
    6,
    10,
  )
  // Blue arrows over its back point to its head.
  for (let arrow = 0; arrow < 5; arrow++) {
    const y = -0.86 + arrow * 0.24
    const share = arrow / 4
    const [wide, top] = [0.26 + share * 0.1, 0.745 + share * 0.225]
    bent(
      mesh,
      [
        [-wide, y - 0.2, top - 0.2],
        [-wide * 0.55, y - 0.06, top - 0.035],
        [0, y + 0.12, top + 0.012],
        [wide * 0.55, y - 0.06, top - 0.035],
        [wide, y - 0.2, top - 0.2],
      ],
      (at) => 0.05 * Math.sin(Math.PI * (0.1 + at * 0.8)),
      { color: blue },
      5,
      12,
    )
  }
  for (const side of [-1, 1]) {
    // The crest: a tall ear on each side and a row of points between them.
    plate(
      mesh,
      mirrored(
        [
          [0.24, 0.86, 1.12],
          [0.42, 0.58, 1.42],
          [0.66, 0.36, 2.0],
        ],
        side,
      ),
      (share) => 0.25 * (1 - share) + 0.01,
      [side * 0.75, 0.55, -0.3],
      (share) => ({ color: blend([255, 206, 84], [255, 236, 150], share), paint: flat }),
      [232, 128, 52],
      { cup: 0.2, out: 0.03 },
    )
    spike(mesh, [side * 0.12, 0.62, 1.16], [side * 0.18, 0.3, 1.56], 0.12, { color: [255, 226, 140], paint: flat }, 5)
    for (const [x, y] of [
      [1.05, 0.92],
      [1.05, -0.38],
    ] as const)
      for (const lean of [-0.14, 0, 0.14])
        spike(mesh, [side * (x + lean * 0.7), y + 0.04, 0.09], [side * (x + lean * 1.5), y + 0.26, 0.02], 0.055, {
          color: cream,
        })
    for (const [x, y, z] of [
      [0.62, 0.42, 0.72],
      [0.9, 0.56, 0.52],
      [0.98, 0.76, 0.3],
    ] as const)
      bead(mesh, [side * x, y, z], 0.055, { color: [120, 84, 176] }, 1)
  }
  spike(mesh, [0, 0.96, 1.13], [0, 0.66, 1.3], 0.11, { color: [120, 208, 246], glow: 0.35, paint: flat }, 4)
  for (const side of [-1, 1]) {
    bead(mesh, [side * 0.235, 1.03, 0.98], [0.07, 0.06, 0.05], { color: [116, 214, 246], glow: 0.7 }, 1)
    bead(mesh, [side * 0.245, 1.08, 0.98], [0.025, 0.025, 0.045], { color: [28, 34, 60] }, 1)
  }
  return mesh
}

export function crab() {
  const mesh = newMesh()
  const shell: Color = [58, 150, 176]
  const pale: Color = [126, 214, 222]
  const deep: Color = [34, 72, 110]
  const gold: Color = [214, 196, 96]
  const dark: Color = [54, 52, 92]
  const claw: Color = [74, 60, 122]
  sculpt(
    mesh,
    [
      { from: [0, -0.55, 0.56], to: [0, 0.2, 0.52], size: [0.36, 0.42], color: dark },
      { from: [0, 0.58, 0.5], size: 0.26, color: dark },
      ...pair({ from: [0.3, 0.5, 0.5], to: [0.76, 0.86, 0.58], size: [0.14, 0.12], color: dark }),
      ...pair({ from: [0.76, 0.86, 0.58], to: [0.58, 1.3, 0.34], size: [0.23, 0.12], color: claw }),
    ],
    { melt: 0.1, cell: 0.065 },
  )
  // The helmet of its shell, and wings of shell that rise behind it.
  bead(mesh, [0, 0.16, 0.74], [0.62, 0.6, 0.46], { color: shell }, 3)
  bead(mesh, [0, 0.12, 0.8], [0.5, 0.5, 0.45], { color: [84, 178, 198] }, 3)
  bent(
    mesh,
    Array.from({ length: 9 }, (_, step): Vec => {
      const turn = Math.PI * (step / 8)
      return [Math.cos(turn) * 0.64, 0.16 + Math.sin(turn) * 0.62, 0.72 - Math.sin(turn) * 0.06]
    }),
    () => 0.04,
    { color: gold },
    5,
    20,
  )
  // Three wing cases a side lie over each other from its flank to the middle of its back, their tips swept up.
  for (const side of [-1, 1]) {
    for (const [lean, half, long, rise] of [
      [1.42, 0.5, 1.2, 0.02],
      [0.92, 0.5, 1.45, 0.16],
      [0.36, 0.42, 1.5, 0.34],
    ] as const)
      scute(
        mesh,
        (across, down) => {
          const run = Math.max(0, down) * (1 - 0.3 * Math.abs(across) ** 1.7)
          const open = lean + across * half * (1 - 0.35 * down ** 3)
          const by = 0.5 + 0.2 * Math.sin(Math.PI * (0.25 + run * 0.6)) + run * 0.1 - across * across * 0.04
          return [
            side * Math.sin(open) * by * 1.12,
            0.36 - run * long,
            0.66 + Math.cos(open) * by * 0.98 + run ** 2.2 * rise + (1.42 - lean) * 0.05,
          ]
        },
        (across, down) => {
          const edge = Math.max(Math.abs(across) - 0.86, (down - 0.93) * 2, 0) > 0
          const body = blend(deep, shell, 0.25 + down * 0.9 - Math.abs(across) * 0.25)
          return { color: edge ? gold : blend(body, pale, (1 - Math.abs(across)) * 0.35 * (1.5 - lean) * down) }
        },
        { wide: 12, long: 8, thick: 0.07 },
      )
    // Pincers, three thin legs and a long feeler swept back over its shell.
    spike(
      mesh,
      mirrored([[0.56, 1.2, 0.36]], side)[0]!,
      [side * 0.28, 1.56, 0.26],
      0.12,
      { color: claw, paint: flat },
      5,
    )
    spike(
      mesh,
      mirrored([[0.74, 1.12, 0.4]], side)[0]!,
      [side * 0.54, 1.66, 0.22],
      0.09,
      { color: [104, 74, 150], paint: flat },
      5,
    )
    bead(mesh, [side * 0.84, 0.88, 0.68], [0.17, 0.2, 0.14], { color: shell }, 1)
    for (const [y, far] of [
      [0.24, 0.3],
      [-0.12, 0],
      [-0.5, -0.4],
    ] as const)
      bent(
        mesh,
        [
          [side * 0.34, y, 0.5],
          [side * 0.86, y + far * 0.4, 0.6],
          [side * 1.12, y + far, 0.02],
        ],
        (share) => 0.1 - share * 0.05,
        { color: dark, paint: flat },
        5,
        8,
      )
    bent(
      mesh,
      mirrored(
        [
          [0.16, 0.7, 0.7],
          [0.4, 0.66, 1.2],
          [0.76, 0.24, 1.72],
          [0.98, -0.3, 2.0],
        ],
        side,
      ),
      (share) => 0.025 + 0.06 * Math.sin(Math.PI * share),
      (share) => ({ color: share > 0.5 ? [206, 164, 92] : shell, paint: flat }),
      4,
      12,
    )
  }
  eyes(mesh, [0.13, 0.8, 0.56], 0.055, [255, 196, 70], 1)
  return mesh
}

/** The plated one: a low body under rows of broad plates, spiked scales over its neck and a tusk along each side. */
export function plated() {
  const mesh = newMesh()
  const mint: Color = [136, 206, 178]
  const deep: Color = [70, 124, 126]
  const shade: Color = [34, 84, 98]
  const cream: Color = [240, 232, 168]
  const slate: Color = [92, 92, 148]
  const claw: Color = [226, 198, 160]
  sculpt(
    mesh,
    [
      { from: [0, -0.62, 0.62], to: [0, 0.34, 0.78], size: [0.42, 0.44], color: deep },
      { from: [0, 0.6, 0.72], to: [0, 1.0, 0.56], size: [0.27, 0.2], color: [66, 118, 130] },
      { from: [0, 1.12, 0.48], size: 0.16, color: [52, 96, 118] },
      ...pair({ from: [0.38, 0.4, 0.72], to: [0.66, 0.6, 0.48], size: [0.22, 0.16], color: slate }),
      ...pair({ from: [0.66, 0.6, 0.48], to: [0.66, 0.92, 0.14], size: [0.16, 0.15], color: [82, 150, 160] }),
      ...pair({ from: [0.36, -0.5, 0.5], to: [0.54, -0.36, 0.12], size: [0.22, 0.15], color: [82, 130, 146] }),
    ],
    { melt: 0.12, cell: 0.075 },
  )
  // Broad scales lie over each other from its shoulders to its tail, each ending in a pale pointed lip.
  const hump = (y: number) => 0.4 + 0.46 * Math.sqrt(Math.max(0, 1 - ((y + 0.12) / 1.12) ** 2))
  const over = (lean: number, y: number, off: number): Vec => {
    const by = hump(y) + off
    return [Math.sin(lean) * by, y, 0.6 + Math.cos(lean) * by * (1.02 + y * 0.1)]
  }
  for (let row = 0; row < 5; row++) {
    const back = -0.92 + row * 0.33
    const count = row % 2 ? 3 : 4
    const half = 1.85 / count
    for (let part = 0; part < count; part++) {
      const middle = (part - (count - 1) / 2) * half * 1.62
      scute(
        mesh,
        (across, down) => {
          const drop = down * (1 - 0.42 * Math.abs(across) ** 1.6)
          return over(middle + across * half, back + 0.34 - drop * 0.68, -0.02 + drop * 0.19 - across * across * 0.05)
        },
        (across, down) => {
          const lip = Math.max(0, down * (1 + Math.abs(across) * 0.12) - 0.74) / 0.26
          const body = blend(shade, mint, down * 1.25 - 0.12 - Math.abs(across) * 0.14)
          return { color: blend(body, cream, lip * 0.85) }
        },
      )
    }
  }
  for (const side of [-1, 1]) {
    const tusk = (way: Vec[], thick: number) =>
      bent(
        mesh,
        mirrored(way, side),
        (share) => thick * Math.sin(Math.PI * (0.32 + share * 0.67)) ** 0.8,
        (share) => ({ color: blend(mint, cream, share * 2 - 0.6), paint: PAINT.SMOOTH }),
        7,
        14,
      )
    tusk(
      [
        [0.42, 0.62, 0.78],
        [0.82, 0.42, 0.7],
        [1.12, -0.06, 0.78],
        [1.3, -0.52, 1.12],
      ],
      0.17,
    )
    tusk(
      [
        [0.2, 0.62, 1.16],
        [0.42, 0.42, 1.44],
        [0.62, 0.12, 1.84],
      ],
      0.11,
    )
    bead(mesh, [side * 0.2, 1.13, 0.55], [0.045, 0.05, 0.035], { color: [255, 226, 90], glow: 1 }, 1)
    for (const [x, y, reach] of [
      [0.66, 0.98, 0.3],
      [0.54, -0.28, 0.2],
    ] as const)
      for (const lean of [-0.13, 0, 0.13])
        spike(
          mesh,
          [side * (x + lean * 0.8), y, 0.15],
          [side * (x + lean * 1.5), y + reach, 0.0],
          0.075,
          { color: claw },
          6,
        )
  }
  // A helmet of two plates from its nose to its neck, over a yellow eye on each side.
  for (const [root, tip, wide] of [
    [1.34, 0.86, 0.24],
    [1.06, 0.46, 0.36],
  ] as const)
    scute(
      mesh,
      (across, down) => [
        across * wide * (0.45 + down * 0.75 - down ** 6 * 0.5),
        root + (tip - root) * (down - Math.abs(across) * 0.12),
        0.95 - (root - 0.56) * 0.36 + down * 0.3 - across * across * (0.12 + down * 0.12),
      ],
      (across, down) => ({
        color: blend(blend(shade, mint, 0.4 + down), cream, down * 1.6 - 0.8 + Math.abs(across) * 0.3),
      }),
      { wide: 6, long: 4 },
    )
  // A flat tail like a spade.
  sheet(
    mesh,
    [
      [0, -0.86, 0.42],
      [0, -1.2, 0.26],
      [0, -1.56, 0.2],
    ],
    (share) => 0.24 * Math.sin(Math.PI * (0.3 + share * 0.69)),
    [1, 0, 0],
    { color: [88, 128, 156], paint: flat },
    { steps: 5, cup: -0.2, thick: 0.05 },
  )
  return mesh
}

/** The bug of light: under blue wings it carries a mossy seed that glows from inside. */
export function firefly() {
  const mesh = newMesh()
  const white: Color = [232, 236, 250]
  bead(mesh, [0, 0, 0.92], [0.4, 0.4, 0.4], { color: [92, 168, 72] })
  bead(mesh, [0, 0.12, 0.9], [0.34, 0.34, 0.34], { color: [84, 226, 250], glow: 1 })
  for (const turn of [0.35, 1.2, 2.0, 2.8])
    sheet(
      mesh,
      [
        [Math.cos(turn) * 0.1, Math.sin(turn) * 0.12, 1.34],
        [Math.cos(turn) * 0.4, Math.sin(turn) * 0.42, 1.08],
        [Math.cos(turn) * 0.36, Math.sin(turn) * 0.38, 0.72],
      ],
      (share) => 0.15 * Math.sin(Math.PI * (0.2 + share * 0.78)),
      [-Math.sin(turn), Math.cos(turn), 0],
      { color: [112, 186, 78], paint: PAINT.LEAF },
      { steps: 4, cup: -0.2 },
    )
  sculpt(
    mesh,
    [
      { from: [0, -0.2, 1.42], to: [0, 0.14, 1.5], size: [0.14, 0.18], color: [120, 130, 190] },
      { from: [0, 0.3, 1.58], to: [0, 0.56, 1.52], size: [0.2, 0.08], color: white },
      ...pair({ from: [0.12, 0.1, 1.4], to: [0.24, 0.26, 1.18], size: [0.05, 0.04], color: [120, 130, 190] }),
    ],
    { melt: 0.08, cell: 0.05 },
  )
  // A hood that runs out to a point in front and behind.
  spike(mesh, [0, 0.5, 1.56], [0, 0.94, 1.52], 0.1, { color: white, paint: flat }, 6)
  spike(mesh, [0, 0.22, 1.7], [0, -0.28, 1.98], 0.13, { color: white, paint: flat }, 6)
  for (const side of [-1, 1])
    for (const [way, wide] of [
      [
        [
          [0.05, -0.05, 1.54],
          [0.34, -0.4, 2.1],
          [0.62, -0.72, 2.72],
        ],
        0.17,
      ],
      [
        [
          [0.05, -0.1, 1.5],
          [0.5, -0.46, 1.8],
          [0.96, -0.78, 2.1],
        ],
        0.15,
      ],
      [
        [
          [0.05, -0.12, 1.44],
          [0.44, -0.44, 1.46],
          [0.8, -0.7, 1.42],
        ],
        0.12,
      ],
    ] as const)
      sheet(
        mesh,
        mirrored(way, side),
        (share) => wide * Math.sin(Math.PI * (0.1 + share * 0.86)),
        "reader",
        (share, across) => ({
          color: across ? blend([44, 112, 204], [84, 176, 240], share) : [120, 196, 246],
          glow: 0.12,
          paint: PAINT.LEAF,
        }),
        { steps: 6, cup: 0.1 },
      )
  eyes(mesh, [0.09, 0.5, 1.6], 0.04)
  return mesh
}
