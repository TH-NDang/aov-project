// The two giants of stone in the jungle and the nests they rest in, built like the small monsters in `beasts.ts`.

import { bead, crystal } from "./masonry.ts"
import {
  bent,
  carve,
  dice,
  mix,
  newMesh,
  PAINT,
  sheet,
  spike,
  stone,
  type Color,
  type Look,
  type Mesh,
  type Vec,
} from "./mesh.ts"
import { eyes } from "./sculpt.ts"

const flat = PAINT.FACET

/** A band of metal along a way: broad across `side`, with a darker groove down its middle. */
function band(mesh: Mesh, way: readonly Vec[], side: Vec | ((share: number) => Vec), wide: number, color: Color) {
  const dark: Color = [color[0] * 0.62, color[1] * 0.58, color[2] * 0.56]
  const pale: Color = [Math.min(255, color[0] * 1.14), Math.min(255, color[1] * 1.14), Math.min(255, color[2] * 1.14)]
  carve(
    mesh,
    way,
    side,
    () => [
      [-wide, -0.05],
      [-wide, 0.07],
      [-wide * 0.62, 0.12],
      [-wide * 0.5, 0.07],
      [wide * 0.5, 0.07],
      [wide * 0.62, 0.12],
      [wide, 0.07],
      [wide, -0.05],
    ],
    (_, strip) => ({ color: strip === 3 ? color : strip === 2 || strip === 4 ? dark : pale, paint: flat }),
    16,
  )
}

/** A ring round a limb that runs from `from` to `to`, wider or narrower at its far end. */
function cuff(mesh: Mesh, from: Vec, to: Vec, [near, far]: readonly [number, number], color: Color, sides = 7) {
  const lip = mix(from, to, 0.14)
  const end = mix(from, to, 0.86)
  bent(mesh, [from, mix(from, to, 0.5), to], (share) => near + (far - near) * share, { color, paint: flat }, sides, 3)
  bent(
    mesh,
    [from, lip],
    () => near * 1.09,
    { color: [color[0] * 1.12, color[1] * 1.12, color[2] * 1.1], paint: flat },
    sides,
    1,
  )
  bent(
    mesh,
    [end, to],
    () => far * 1.12,
    { color: [color[0] * 1.12, color[1] * 1.12, color[2] * 1.1], paint: flat },
    sides,
    1,
  )
}

const VIOLET: Color = [108, 64, 255]
const LILAC: Color = [186, 150, 255]

/** The violet fire of a giant late in the match: it winds round a fist in cracks and licks up from it in short flames. */
function fire(mesh: Mesh, [x, y, z]: Vec, wide: number, side: number) {
  for (const [start, tilt] of [
    [0, 0.55],
    [2.1, -0.4],
    [4.2, 0.2],
  ] as const) {
    const crack = Array.from({ length: 9 }, (_, step): Vec => {
      const turn = start + step * 0.5
      const up = Math.sin(step * 0.6 + start) * tilt
      const far = wide * 1.02 * Math.sqrt(1 - up * up * 0.8)
      return [x + Math.cos(turn) * far, y + Math.sin(turn) * far, z + up * wide]
    })
    bent(
      mesh,
      crack,
      (share) => wide * 0.13 * Math.sin(Math.PI * (0.08 + share * 0.88)),
      { color: VIOLET, glow: 1 },
      5,
      18,
    )
  }
  for (let tongue = 0; tongue < 7; tongue++) {
    const turn = tongue * 2.4
    const [out, forth] = [Math.cos(turn) * wide, Math.sin(turn) * wide]
    const high = wide * (1.25 + 0.45 * ((tongue * 0.618) % 1))
    spike(
      mesh,
      [x + out * 0.66, y + forth * 0.66, z + wide * 0.35],
      [x + out * 0.96 + side * 0.16, y + forth * 0.8, z + high],
      wide * 0.27,
      (share) => ({ color: share > 0.55 ? LILAC : VIOLET, glow: 0.9, paint: flat }),
      4,
    )
  }
}

/**
 * The one of ice: a heart of blue crystal under a yoke of bronze, its fists two balls of spikes. Late in the match they
 * burn violet.
 */
export function blueGolem(late = false) {
  const mesh = newMesh()
  const random = dice(11)
  const rock: Color = [128, 152, 144]
  const bronze: Color = [188, 138, 98]
  const ice: Color = [40, 150, 232]
  const pale: Color = [120, 214, 255]
  const boulder = (at: Vec, half: Vec, turn = 0, color = rock, cuts = 14) =>
    stone(mesh, at, half, turn, { color, paint: flat }, random, { cuts, deep: 0.24 })
  stone(mesh, [0, 0.16, 1.72], [0.6, 0.56, 0.62], 10, { color: ice, glow: 0.3, paint: flat }, random, {
    cuts: 26,
    deep: 0.12,
  })
  boulder([0, -0.3, 1.5], [0.7, 0.46, 0.66])
  boulder([0, -0.12, 0.92], [0.56, 0.44, 0.4])
  // Its head pokes out low in front, a mask of stone with a crest.
  boulder([0, 0.78, 1.78], [0.27, 0.3, 0.27], 0, [146, 170, 158])
  boulder([0, 0.96, 1.6], [0.17, 0.16, 0.13], 0, [116, 140, 134])
  spike(mesh, [0, 0.8, 1.96], [0, 0.52, 2.32], 0.12, { color: [146, 170, 158], paint: flat }, 5)
  eyes(mesh, [0.12, 1.02, 1.8], 0.055, pale, 1)
  band(
    mesh,
    [
      [-0.62, 0.86, 1.22],
      [-0.86, 0.46, 1.72],
      [-0.82, -0.14, 2.2],
      [-0.42, -0.52, 2.46],
      [0, -0.62, 2.54],
      [0.42, -0.52, 2.46],
      [0.82, -0.14, 2.2],
      [0.86, 0.46, 1.72],
      [0.62, 0.86, 1.22],
    ],
    (share) => [Math.cos(share * Math.PI) * 0.35, 0.8, 0.55],
    0.26,
    bronze,
  )
  spike(mesh, [0, -0.64, 2.52], [0, -0.86, 3.14], 0.24, { color: ice, glow: 0.35, paint: flat }, 5)
  const claw = late ? ([88, 66, 226] as Color) : ice
  const tip = late ? LILAC : pale
  for (const side of [-1, 1]) {
    cuff(mesh, [side * 0.78, -0.2, 2.14], [side * 0.98, -0.32, 2.36], [0.28, 0.22], bronze, 6)
    spike(mesh, [side * 0.95, -0.3, 2.32], [side * 1.4, -0.56, 2.86], 0.24, { color: ice, glow: 0.35, paint: flat }, 5)
    spike(mesh, [side * 0.66, 0.86, 1.24], [side * 0.62, 1.08, 1.14], 0.12, { color: pale, glow: 0.7, paint: flat }, 5)
    boulder([side * 0.96, 0.04, 1.5], [0.4, 0.4, 0.42], side * 20)
    boulder([side * 1.08, 0.32, 1.02], [0.36, 0.36, 0.34], side * 34, [118, 142, 136])
    // A cuff of bronze with a point on it holds each fist.
    cuff(mesh, [side * 1.08, 0.4, 0.94], [side * 1.12, 0.62, 0.5], [0.36, 0.43], bronze)
    spike(mesh, [side * 1.14, 0.84, 0.56], [side * 1.12, 0.78, 0.98], 0.16, { color: [160, 112, 78], paint: flat }, 4)
    const fist: Vec = [side * 1.14, 0.74, 0.4]
    if (late) fire(mesh, fist, 0.52, side)
    stone(mesh, fist, [0.45, 0.46, 0.4], side * 30, { color: claw, glow: 0.25, paint: flat }, random, {
      cuts: 18,
      deep: 0.2,
    })
    for (const [x, y, z] of [
      [0.62, 0.22, 0.3],
      [0.14, 0.72, 0.2],
      [-0.46, 0.5, 0.26],
      [0.5, 0.52, -0.16],
      [-0.2, 0.62, -0.2],
      [0.68, -0.22, -0.06],
    ] as const)
      spike(
        mesh,
        [fist[0] + side * x * 0.5, fist[1] + y * 0.5, fist[2] + z * 0.5],
        [fist[0] + side * x * 1.1, fist[1] + y * 1.1, fist[2] + z * 1.2],
        0.17,
        (share) => ({ color: share > 0.6 ? tip : claw, glow: 0.4, paint: flat }),
        5,
      )
    boulder([side * 0.42, -0.42, 0.42], [0.32, 0.36, 0.44], side * 10, [108, 132, 128])
  }
  return mesh
}

/**
 * The one of fire: a red chest in a yoke of gold, arms of piled stone with embers between them. Late in the match violet
 * fire runs over its fists.
 */
export function redGolem(late = false) {
  const mesh = newMesh()
  const random = dice(12)
  const rock: Color = [104, 126, 118]
  const dark: Color = [78, 96, 92]
  const gold: Color = [226, 182, 108]
  const ember: Color = [216, 58, 44]
  const boulder = (at: Vec, half: Vec, turn = 0, color = rock, cuts = 14) =>
    stone(mesh, at, half, turn, { color, paint: flat }, random, { cuts, deep: 0.22 })
  stone(mesh, [0, 0.22, 1.72], [0.66, 0.56, 0.62], 0, { color: ember, glow: 0.22, paint: flat }, random, {
    cuts: 28,
    deep: 0.12,
  })
  boulder([0, -0.4, 1.56], [0.8, 0.56, 0.66], 0, dark, 18)
  boulder([0, -0.62, 1.02], [0.6, 0.46, 0.42], 0, dark)
  // A small head low before the chest: a brow over two embers and a heavy jaw.
  boulder([0, 0.86, 1.6], [0.31, 0.27, 0.22], 0, [136, 158, 146])
  boulder([0, 0.98, 1.34], [0.26, 0.2, 0.17], 0, [118, 140, 130])
  for (const side of [-1, 1])
    spike(mesh, [side * 0.22, 0.9, 1.7], [side * 0.4, 0.72, 1.98], 0.11, { color: [136, 158, 146], paint: flat }, 4)
  eyes(mesh, [0.13, 1.07, 1.52], 0.055, [255, 92, 52], 1)
  band(
    mesh,
    [
      [-0.78, 0.62, 1.82],
      [-0.62, 0.2, 2.24],
      [-0.34, -0.12, 2.42],
      [0, -0.22, 2.46],
      [0.34, -0.12, 2.42],
      [0.62, 0.2, 2.24],
      [0.78, 0.62, 1.82],
    ],
    [0, 0.86, 0.5],
    0.24,
    gold,
  )
  band(
    mesh,
    [
      [0, 0.02, 2.46],
      [0, -0.5, 2.34],
      [0, -0.92, 1.96],
    ],
    [1, 0, 0],
    0.22,
    gold,
  )
  for (const side of [-1, 1]) {
    boulder([side * 0.98, -0.02, 1.98], [0.52, 0.52, 0.5], side * 24)
    // The broad gold ring stands across the upper arm.
    cuff(mesh, [side * 1.06, 0.02, 2.02], [side * 1.38, 0.12, 1.84], [0.6, 0.56], gold, 8)
    boulder([side * 1.5, 0.16, 1.66], [0.42, 0.44, 0.44], side * 30)
    const joint: Look = late ? { color: VIOLET, glow: 0.8, paint: flat } : { color: ember, glow: 0.5, paint: flat }
    bead(mesh, [side * 1.62, 0.32, 1.3], [0.34, 0.34, 0.2], joint, 1)
    if (late) fire(mesh, [side * 1.72, 0.56, 0.62], 0.56, side)
    boulder([side * 1.68, 0.42, 1.08], [0.46, 0.46, 0.26], side * 16)
    bead(mesh, [side * 1.72, 0.58, 0.6], [0.46, 0.46, 0.46], { color: ember, glow: 0.5, paint: flat }, 1)
    // Shells of rock lie round the glowing fist and leave it bare in front.
    for (const [y, z, wide, high] of [
      [0.44, 0.78, 0.55, 0.13],
      [0.46, 0.5, 0.54, 0.09],
      [0.5, 0.2, 0.5, 0.17],
    ] as const)
      boulder([side * 1.74, y, z], [wide, wide * 0.94, high], side * 24, dark)
    for (const lean of [-0.24, 0.08, 0.36]) boulder([side * 1.72 + lean, 0.96, 0.34], [0.15, 0.2, 0.17], 0, rock, 10)
    // Its hind legs end in blunt points of stone.
    boulder([side * 0.62, -0.78, 0.86], [0.4, 0.42, 0.42], side * 18)
    stone(mesh, [side * 0.7, -0.88, 0.36], [0.3, 0.32, 0.42], side * 10, { color: dark, paint: flat }, random, {
      cuts: 12,
      deep: 0.3,
    })
  }
  return mesh
}

/** The nest a giant sleeps in: a vine with a flower of crystal, or a wall of red crystals. */
export function nest(kind: "blue" | "red") {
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
