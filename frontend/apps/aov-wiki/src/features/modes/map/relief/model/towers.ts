// The defence towers of both sides, drawn after the ones in the game: each stands on its own foot, faces the reader and
// measures in percent of the map.

import { bead, beam, crystal, face, plate, quad, round } from "./masonry.ts"
import {
  along,
  bent,
  carve,
  cross,
  mix,
  newMesh,
  PAINT,
  sheet,
  spun,
  sub,
  unit,
  type Color,
  type Look,
  type Vec,
} from "./mesh.ts"

const flat = PAINT.FACET

/** Which ways the three cloaks of stone of a red tower point, and the grooves between them. */
const RIDGES = [0, 120, 240] as const
const GROOVES = [60, 180, 300] as const

/** The foot of a red tower: three broad lobes with a notch on each side. */
const lobed = (size: number): Vec[] =>
  GROOVES.flatMap((turn) =>
    (
      [
        [-60, 1.2],
        [-31, 1.26],
        [-24, 1.22],
        [-15, 1.5],
        [15, 1.5],
        [24, 1.22],
        [31, 1.26],
      ] as const
    ).map(([away, far]) => round(turn + away, far * size, 0)),
  )

/** A tower of the red side: three cloaks of pale stone hemmed with bronze, a cap of fire and a gem that floats over it. */
export function redTower() {
  const mesh = newMesh()
  const stone: Color = [226, 214, 214]
  const shade: Color = [184, 170, 184]
  const slate: Color = [168, 168, 200]
  const bronze: Color = [178, 118, 78]
  const dark: Color = [70, 48, 42]
  const fire: Look = { color: [255, 112, 62], glow: 0.85, paint: flat }
  plate(mesh, lobed(1.04), 0, 0.2, { color: [196, 140, 104], paint: flat }, 0.97)
  plate(mesh, lobed(0.93), 0.2, 0.24, { color: slate, paint: flat }, 0.99)
  plate(mesh, lobed(0.78), 0.24, 0.4, { color: [204, 200, 222], paint: flat }, 0.95)
  // The core shows as a dark groove between the cloaks.
  spun(
    mesh,
    [0, 0, 0.3],
    [
      [0.62, 0],
      [0.46, 0.9],
      [0.3, 3.0],
    ],
    12,
    { color: dark, paint: flat },
  )
  for (const turn of RIDGES) {
    const half = 0.13
    const across = round(turn + 90, 1, 0)
    const ridge = (side: number, far: number, high: number): Vec => {
      const [x, y] = round(turn, far, 0)
      return [x + across[0] * side, y + across[1] * side, high]
    }
    const foot = [ridge(-half, 1.26, 0.36), ridge(half, 1.26, 0.36)] as const
    const top = [ridge(-half * 0.8, 0.5, 3.36), ridge(half * 0.8, 0.5, 3.36)] as const
    face(mesh, [foot[0], foot[1], top[1], top[0]], { color: [250, 242, 238], paint: flat })
    for (const side of [-1, 1] as const) {
      const index = side < 0 ? 0 : 1
      const low = round(turn + side * 50, 0.66, 1.16)
      const neck = round(turn + side * 53, 0.56, 1.42)
      const high = round(turn + side * 46, 0.4, 3.2)
      // A fold runs down the middle of each side of the cloak.
      const foldLow = mix(foot[index], low, 0.42)
      const foldHigh = mix(top[index], high, 0.45)
      const raised: Vec = [foldLow[0] * 1.05, foldLow[1] * 1.05, foldLow[2]]
      face(mesh, [foot[index], raised, foldHigh, top[index]], { color: stone, paint: flat })
      face(mesh, [raised, low, high, foldHigh], { color: shade, paint: flat })
      // Bronze along the groove and under the hem.
      const hem = (from: Vec, to: Vec, wide: number) =>
        beam(
          mesh,
          from,
          to,
          unit(cross(sub(to, from), round(turn + side * 40, 1, 0.3))),
          [wide, wide],
          [0.045, 0.045],
          {
            color: bronze,
            paint: flat,
          },
        )
      hem(high, neck, 0.06)
      hem(neck, low, 0.07)
      hem(low, [foot[index][0], foot[index][1], foot[index][2] + 0.04], 0.06)
      // The inside of the cloak stands over the groove.
      const inside = round(turn + side * 58, 0.3, 1.2)
      const insideHigh = round(turn + side * 56, 0.24, 3.1)
      face(mesh, [low, inside, insideHigh, high], { color: [104, 74, 60], paint: flat })
    }
  }
  for (const turn of GROOVES) {
    const across = round(turn + 90, 1, 0)
    // A bronze box at the foot of the groove, and a ramp of white stone down each lobe with a rib on each side.
    beam(mesh, round(turn, 0.52, 0.5), round(turn, 0.5, 1.2), across, [0.22, 0.17], [0.13, 0.12], {
      color: [150, 98, 58],
      paint: flat,
    })
    beam(mesh, round(turn, 1.24, 0.3), round(turn, 0.62, 0.92), across, [0.16, 0.13], [0.12, 0.1], (side) => ({
      color: side % 2 ? [160, 154, 184] : [240, 236, 246],
      paint: flat,
    }))
    beam(mesh, round(turn, 1.42, 0.24), round(turn, 1.24, 0.4), across, [0.11, 0.13], [0.07, 0.07], {
      color: [226, 222, 240],
      paint: flat,
    })
    for (const away of [-27, 27])
      beam(
        mesh,
        round(turn + away, 1.06, 0.36),
        round(turn + away * 0.8, 0.62, 0.86),
        across,
        [0.06, 0.05],
        [0.07, 0.06],
        {
          color: slate,
          paint: flat,
        },
      )
    // The pointed shield over the groove.
    const point = round(turn, 0.42, 2.62)
    const shield = (far: number, by: number, high: number): Vec => {
      const [x, y] = round(turn, far, 0)
      return [x + across[0] * by, y + across[1] * by, high]
    }
    const out = round(turn, 1, 0.2)
    face(
      mesh,
      [shield(0.4, -0.36, 3.3), shield(0.4, 0.36, 3.3), point, point],
      { color: [206, 134, 92], paint: flat },
      out,
    )
    face(
      mesh,
      [
        shield(0.44, -0.26, 3.26),
        shield(0.44, 0.26, 3.26),
        [point[0] * 1.08, point[1] * 1.08, 2.8],
        [point[0] * 1.08, point[1] * 1.08, 2.8],
      ],
      { color: [250, 236, 226], paint: flat },
      out,
    )
    face(
      mesh,
      [
        shield(0.465, -0.13, 3.18),
        shield(0.465, 0.13, 3.18),
        [point[0] * 1.12, point[1] * 1.12, 2.96],
        [point[0] * 1.12, point[1] * 1.12, 2.96],
      ],
      { color: [255, 140, 96], glow: 0.5, paint: flat },
      out,
    )
  }
  // The cap: a dark frame with a claw at each corner round a triangle of fire.
  const triangle = (size: number, turn = 0): Vec[] => RIDGES.map((ridge) => round(ridge + turn, size, 0))
  plate(mesh, triangle(0.72), 3.3, 3.48, { color: [104, 92, 104], paint: flat }, 0.9)
  plate(mesh, triangle(0.5), 3.48, 3.51, { color: [255, 232, 214], glow: 0.3, paint: flat }, 0.96)
  plate(mesh, triangle(0.34), 3.51, 3.53, fire, 0.96)
  for (const turn of RIDGES)
    beam(mesh, round(turn, 0.52, 3.32), round(turn, 0.66, 3.62), round(turn + 90, 1, 0), [0.13, 0.1], [0.1, 0.07], {
      color: [84, 74, 88],
      paint: flat,
    })
  // The gem: a triangle that points down at the cap.
  const [tip, brim] = [3.86, 4.42]
  const corners = triangle(0.52, 14).map(([x, y]): Vec => [x, y, brim])
  corners.forEach((corner, index) => {
    const next = corners[(index + 1) % 3]!
    face(mesh, [corner, next, [0, 0, tip], [0, 0, tip]], {
      ...fire,
      color: index === 1 ? [255, 176, 120] : [255, 120, 78],
    })
  })
  const lid = (size: number, high: number, look: Look) =>
    quad(
      mesh,
      [...triangle(size, 14), triangle(size, 14)[2]!].map(([x, y]): Vec => [x, y, high]),
      [0, 0, 1],
      look,
    )
  lid(0.52, brim, { color: [255, 150, 104], glow: 0.8 })
  lid(0.36, brim + 0.015, { color: [255, 236, 190], glow: 1 })
  return mesh
}

/** A tower of the blue side: three winged leaves of stone sweep up round a funnel of light, over a wound basin. */
export function blueTower() {
  const mesh = newMesh()
  const pale: Color = [226, 234, 242]
  const blue: Color = [84, 126, 202]
  const light: Color = [140, 214, 255]
  spun(
    mesh,
    [0, 0, 0],
    [
      [1.12, 0],
      [1.14, 0.1],
      [1.05, 0.16],
      [0.98, 0.17],
      [0.94, 0.36],
      [0.74, 0.58],
      [0.6, 0.64],
      [0.52, 0.6],
      [0.36, 0.4],
    ],
    44,
    (share) => ({ color: share < 0.3 ? [138, 146, 172] : share < 0.7 ? [122, 142, 190] : [70, 92, 168], glow: 0.06 }),
  )
  // Bands of paler stone wind up the basin.
  for (let index = 0; index < 5; index++)
    sheet(
      mesh,
      [0, 0.35, 0.7, 1].map((share) => round(index * 72 - share * 120, 1.04 - share * 0.42, 0.2 + share * 0.46)),
      (share) => 0.17 * Math.sin(Math.PI * (0.1 + share * 0.8)) + 0.02,
      [0, 0, 1],
      (_share, across) => ({ color: across > 0 ? [176, 192, 226] : [112, 134, 192], glow: 0.08 }),
      { steps: 10, cup: 0.35, thick: 0.05 },
    )
  bead(mesh, [0, 0, 0.5], [0.34, 0.34, 0.12], { color: [84, 128, 226], glow: 0.55 })
  // The funnel of light and the ring that holds it, open to the top.
  spun(
    mesh,
    [0, 0, 0.5],
    [
      [0.05, 0],
      [0.09, 1.1],
      [0.19, 2.5],
      [0.31, 3.25],
    ],
    14,
    (share) => ({ color: [70 + share * 40, 140 + share * 40, 244], glow: 0.6 }),
  )
  spun(
    mesh,
    [0, 0, 3.6],
    [
      [0.28, 0],
      [0.44, 0.2],
      [0.53, 0.36],
      [0.5, 0.46],
      [0.4, 0.46],
      [0.36, 0.3],
    ],
    26,
    { color: pale, glow: 0.12 },
  )
  bead(mesh, [0, 0, 3.92], [0.38, 0.38, 0.09], { color: [96, 178, 255], glow: 1 })
  for (const [index, turn] of [18, 138, 258].entries()) {
    const tall = [1, 0.94, 1.03][index]!
    const leaf = (shift: number, top: number, far: number, wide: number, tip: number) => {
      const rise = (share: number) => 0.62 + (top - 0.62) * share
      const way = [
        round(turn + shift + 48, 0.16, rise(0)),
        round(turn + shift + 34, 0.52, rise(0.14)),
        round(turn + shift + 14, 1.12 * far, rise(0.36)),
        round(turn + shift - 8, 1.32 * far, rise(0.58)),
        round(turn + shift - 30, 1.1 * far, rise(0.8)),
        round(turn + shift - 52, tip, rise(1)),
      ]
      // Broad where it bulges, drawn out to a point at both ends.
      const half = (share: number) =>
        wide * Math.sin(Math.PI * Math.min(1, share * 0.97 + 0.02)) ** 1.25 + 0.03 * (1 - share)
      // It lies round the tower like a hand round a cup: its outside looks away from the column.
      const side = (share: number): Vec => {
        const ahead = unit(sub(along(way, Math.min(1, share + 0.03)), along(way, Math.max(0, share - 0.03))))
        const [x, y] = along(way, share)
        return unit(cross(unit([x, y, 0.25]), ahead))
      }
      carve(
        mesh,
        way,
        side,
        (share) => {
          const by = half(share)
          const thick = 0.03 + by * 0.16
          return [
            [-by, -thick * 0.6],
            [-by * 0.45, thick * 1.1],
            [by * 0.4, thick * 1.5],
            [by, -thick * 0.6],
            [0, -thick * 0.2],
          ]
        },
        (share, strip) => {
          const tone = [0.8, 1, 0.9, 1, 1][strip]! * (0.66 + share * 0.36)
          const inner = strip > 2
          const color = inner ? blue : mix([150, 158, 196], pale, Math.min(1, share * 1.5))
          return { color: [color[0] * tone, color[1] * tone, color[2] * tone], glow: inner ? 0.12 : 0.06 }
        },
        22,
      )
      // A vein of old gold and one of light run up the outside.
      for (const [away, size, look] of [
        [-0.3, 0.035, { color: [186, 172, 132] }],
        [0.42, 0.022, { color: light, glow: 0.8 }],
      ] as const)
        bent(
          mesh,
          Array.from({ length: 9 }, (_, step): Vec => {
            const share = 0.06 + step * 0.105
            const [x, y, z] = along(way, share)
            const by = side(share)
            const off = away * half(share)
            const lift = 1 + (0.05 + half(share) * 0.17) / Math.max(0.3, Math.hypot(x, y))
            return [x * lift + by[0] * off, y * lift + by[1] * off, z + by[2] * off]
          }),
          (share) => size * Math.sin(Math.PI * share),
          look,
          5,
          18,
        )
    }
    leaf(0, 4.9 * tall, 1, 0.62, 0.5)
    leaf(30, 3.7 * tall, 1.04, 0.42, 1.0)
  }
  // The spirit that hovers over the farthest leaf.
  crystal(mesh, [0.02, -0.6, 4.05], 0.75, 0.24, { color: [96, 176, 255], glow: 0.75, paint: flat }, [0.05, 0.1])
  return mesh
}
