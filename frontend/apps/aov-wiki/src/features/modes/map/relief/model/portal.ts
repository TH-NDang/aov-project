// The gate of teleports in the corner of the map and the winged cub that guards it. Both are shaped by this code after
// the game's encyclopedia, in percent of the map, and face the reader (y grows towards them).

import { bead, crystal, round } from "./masonry.ts"
import { add, carve, dice, newMesh, PAINT, scale, sheet, spike, unit, type Color, type Mesh, type Vec } from "./mesh.ts"
import { eyes, pair, sculpt } from "./sculpt.ts"

const blend = (from: Color, to: Color, share: number): Color => {
  const by = Math.min(1, Math.max(0, share))
  return [from[0] + (to[0] - from[0]) * by, from[1] + (to[1] - from[1]) * by, from[2] + (to[2] - from[2]) * by]
}

/** A point of the ring round the light, `turn` in full circles from its lowest point; `far` 1 is the ring itself. */
const ringed = (turn: number, far: number, deep = 0): Vec => {
  const angle = (turn - 0.25) * 2 * Math.PI
  return [Math.cos(angle) * 1.72 * far, deep, 2.36 + Math.sin(angle) * 2.02 * far]
}

/** Leans what is built back from the reader, so the eye over the map looks into it. */
function lean({ points, normals }: Mesh, degrees: number) {
  const c = Math.cos((degrees * Math.PI) / 180)
  const s = Math.sin((degrees * Math.PI) / 180)
  for (const list of [points, normals])
    for (let at = 0; at < list.length; at += 3) {
      const [y, z] = [list[at + 1]!, list[at + 2]!]
      list[at + 1] = y * c - z * s
      list[at + 2] = y * s + z * c
    }
}

/** One of the two arms of stone that make the ring: cut in flat slabs, with ribs of blue over a part of it. */
function arm(
  mesh: Mesh,
  way: readonly Vec[],
  thick: (share: number) => number,
  ribs: readonly [from: number, to: number],
  steps: number,
) {
  carve(
    mesh,
    way,
    [0, 1, 0],
    (share) => {
      const high = thick(share)
      return [
        [0.3, high],
        [0.52, high * 0.2],
        [0.36, -high],
        [-0.4, -high],
        [-0.46, high],
      ]
    },
    (share, strip) => {
      const within = share >= ribs[0] && share <= ribs[1]
      const step = Math.round(share * steps)
      const stone: Color = strip === 1 || strip === 2 ? [118, 124, 178] : [164, 172, 204]
      const color: Color = within && strip < 2 ? (step % 2 ? [44, 112, 158] : [92, 176, 204]) : stone
      const tone = within ? 1 : 0.94 + ((step * 37) % 5) * 0.025
      return { color: [color[0] * tone, color[1] * tone, color[2] * tone], paint: PAINT.FACET }
    },
    steps,
  )
}

/** Two arms of stone in a ring, taller than wide, with violet light turning in it and crystals round its foot. */
export function gate() {
  const mesh = newMesh()
  const random = dice(77)
  const part = (from: number, to: number, far: readonly [number, number], deep: readonly [number, number]) =>
    Array.from({ length: 12 }, (_, step) => {
      const share = step / 11
      return ringed(
        from + (to - from) * share,
        far[0] + (far[1] - far[0]) * share,
        deep[0] + (deep[1] - deep[0]) * share,
      )
    })
  // The left arm comes up from the foot, bends over the top and ends in front of the right one.
  arm(mesh, part(1.1, 0.42, [0.98, 0.96], [0.34, 0.26]), (share) => 0.6 - 0.1 * Math.cos(share * 6), [0.02, 0.2], 26)
  arm(mesh, part(0.5, -0.03, [1.12, 1.06], [-0.22, -0.1]), (share) => 0.42 + 0.12 * share, [0, 0.12], 20)
  // Streaks of light turn inwards to the bright middle.
  for (let streak = 0; streak < 13; streak++) {
    const start = streak / 13 + random() * 0.05
    const deep = (random() - 0.5) * 0.2
    sheet(
      mesh,
      [0, 1, 2, 3, 4].map((step) => ringed(start + step * 0.085, 0.84 - step * 0.135, deep + step * 0.03)),
      (share) => 0.3 * Math.sin(Math.PI * (0.14 + share * 0.8)),
      unit(add(ringed(start, 1), scale(ringed(start, 0), -1))),
      (share) => ({ color: blend([66, 20, 172], [236, 100, 236], share * 0.85 + (streak % 3) * 0.12), glow: 0.6 }),
      { steps: 8 },
    )
  }
  bead(mesh, [0, -0.1, 2.36], [1.42, 0.04, 1.68], { color: [62, 24, 150], glow: 0.55 })
  bead(mesh, [0.05, 0.02, 2.3], [0.62, 0.08, 0.84], { color: [206, 84, 224], glow: 0.7 })
  // A bright crystal hangs in the middle.
  crystal(mesh, [0.05, 0.22, 1.72], 1.24, 0.3, { color: [255, 206, 250], glow: 0.95, paint: PAINT.FACET }, [0, 0])
  lean(mesh, 24)
  // The ring stands in a nest of long crystals that lie out to both sides.
  for (let index = 0; index < 15; index++) {
    const turn = index * 24 + random() * 14
    const side = Math.cos((turn * Math.PI) / 180)
    const pink = index % 4 === 0
    crystal(
      mesh,
      round(turn, 0.75 + random() * 0.75, -0.15),
      0.75 + random() * 0.85,
      0.28 + random() * 0.12,
      { color: pink ? [196, 92, 232] : [98, 44, 200], glow: pink ? 0.55 : 0.32, paint: PAINT.FACET },
      [side * 0.95, Math.sin((turn * Math.PI) / 180) * 0.7],
    )
  }
  return mesh
}

/** The cub of the gate: white fur under a blue hood with two points, a red band, and long feathers of light for wings. */
export function cub() {
  const mesh = newMesh()
  const fur: Color = [246, 242, 240]
  const warm: Color = [214, 192, 172]
  const paw: Color = [92, 116, 206]
  const hood: Color = [92, 176, 238]
  sculpt(
    mesh,
    [
      { from: [0, -0.5, 0.92], to: [0, 0.06, 1.04], size: [0.31, 0.37], color: fur },
      { from: [0, 0.18, 0.74], to: [0, 0.02, 0.78], size: [0.24, 0.22], color: warm },
      { from: [0, 0.24, 0.98], to: [0, 0.36, 1.2], size: [0.36, 0.3], color: fur },
      { from: [0, 0.5, 1.46], size: 0.35, color: fur, flat: [1.08, 0.95, 0.95] },
      { from: [0, 0.4, 1.64], to: [0, 0.2, 1.74], size: [0.3, 0.2], color: hood },
      { from: [0, 0.74, 1.3], to: [0, 0.88, 1.24], size: [0.17, 0.12], color: [54, 132, 226] },
      ...pair({ from: [0.19, 0.24, 0.8], to: [0.23, 0.34, 0.42], size: [0.17, 0.13], color: paw }),
      ...pair({ from: [0.23, 0.36, 0.34], to: [0.23, 0.46, 0.12], size: [0.12, 0.14], color: paw }),
      ...pair({ from: [0.21, -0.46, 0.8], to: [0.26, -0.52, 0.42], size: [0.2, 0.13], color: paw }),
      ...pair({ from: [0.26, -0.52, 0.34], to: [0.26, -0.4, 0.12], size: [0.12, 0.14], color: paw }),
    ],
    { melt: 0.1, cell: 0.06 },
  )
  // Long tufts of white fur hang from the cheeks and the chest, those of the shoulders turn blue at their tips.
  for (const side of [-1, 1]) {
    for (const [from, to, wide, tip] of [
      [[0.22, 0.52, 1.44], [0.56, 0.3, 1.08], 0.15, fur],
      [[0.16, 0.56, 1.24], [0.34, 0.56, 0.82], 0.14, fur],
      [[0.06, 0.6, 1.14], [0.09, 0.64, 0.68], 0.13, fur],
      [[0.22, 0.02, 1.2], [0.62, -0.3, 1.24], 0.17, paw],
      [[0.2, -0.2, 1.1], [0.52, -0.56, 1.02], 0.15, paw],
    ] as const)
      spike(
        mesh,
        [from[0] * side, from[1], from[2]],
        [to[0] * side, to[1], to[2]],
        wide,
        (share) => ({ color: blend(fur, tip, share * 1.5) }),
        6,
      )
    // The two points of the hood.
    spike(mesh, [side * 0.17, 0.34, 1.68], [side * 0.36, 0.14, 2.3], 0.17, (share) => ({
      color: blend(hood, [58, 118, 226], share),
      paint: PAINT.FACET,
    }))
    // The red band over the eyes.
    sheet(
      mesh,
      [
        [0, 0.85, 1.58],
        [side * 0.24, 0.72, 1.62],
        [side * 0.39, 0.44, 1.6],
        [side * 0.36, 0.14, 1.52],
      ],
      () => 0.07,
      [0, 0.2, 1],
      { color: [216, 44, 84] },
      { steps: 7 },
    )
    // A strap of gold over the chest.
    sheet(
      mesh,
      [
        [0, 0.6, 0.86],
        [side * 0.28, 0.42, 0.98],
        [side * 0.4, 0.1, 1.12],
      ],
      () => 0.06,
      [0, 0.4, 1],
      { color: [222, 172, 84], paint: PAINT.FACET },
      { steps: 5 },
    )
    for (const [way, wide] of [
      [
        [
          [0.14, -0.08, 1.24],
          [0.6, -0.4, 1.9],
          [0.96, -0.68, 2.56],
          [1.1, -0.9, 3.2],
        ],
        0.34,
      ],
      [
        [
          [0.16, -0.16, 1.14],
          [0.72, -0.5, 1.4],
          [1.24, -0.78, 1.6],
          [1.7, -0.98, 1.62],
        ],
        0.3,
      ],
      [
        [
          [0.16, -0.24, 1.02],
          [0.56, -0.54, 0.94],
          [0.92, -0.74, 0.7],
        ],
        0.2,
      ],
    ] as const)
      sheet(
        mesh,
        way.map(([x, y, z]): Vec => [x * side, y, z]),
        (share) => wide * Math.sin(Math.PI * (0.12 + share * 0.86)),
        "reader",
        (share, across) => ({
          color: across ? blend([70, 226, 226], [150, 255, 236], share) : blend([84, 140, 226], [64, 206, 226], share),
          glow: 0.35,
          paint: PAINT.LEAF,
        }),
        { steps: 9, cup: 0.12 },
      )
  }
  eyes(mesh, [0.15, 0.79, 1.44], 0.05)
  return mesh
}
