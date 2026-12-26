// The main buildings of both sides, drawn after the ones in the game: each stands on its own foot, faces the reader and
// measures in percent of the map.

import { bead, beam, face, plate, quad, round } from "./masonry.ts"
import {
  add,
  along,
  carve,
  cross,
  mix,
  newMesh,
  PAINT,
  scale,
  sheet,
  spun,
  sub,
  unit,
  type Color,
  type Look,
  type Mesh,
  type Vec,
} from "./mesh.ts"

const flat = PAINT.FACET
const shade = ([r, g, b]: Color, by: number): Color => [r * by, g * by, b * by]

/** A leaf of stone: broad in the middle, drawn out to a point, folded along its back. */
function leaf(mesh: Mesh, way: readonly Vec[], wide: number, side: Vec, color: Color) {
  carve(
    mesh,
    way,
    side,
    (share) => {
      const half = wide * Math.sin(Math.PI * (0.2 + share * 0.8)) ** 0.9 + 0.012
      return [
        [-half, -0.05],
        [-half * 0.1, 0.05 + half * 0.32],
        [half, -0.05],
        [0, -0.09],
      ]
    },
    (share, strip) => ({
      color: strip === 0 ? color : mix(shade(color, 0.62), [120, 150, 214], 0.18 + share * 0.2),
      glow: 0.08,
    }),
    14,
  )
}

/**
 * The blue main building: a flower of pale stone in a pointed pool of light. Three great hoops stand round a bowl, with
 * hollows of dark stone in them and leaves that wind up between them, and an orb floats over its far side.
 */
export function blueBase() {
  const mesh = newMesh()
  const pale: Color = [214, 221, 214]
  const pool = (size: number): Vec[] =>
    Array.from({ length: 40 }, (_, index) => {
      const share = Math.abs(((index / 8) % 1) - 0.5) * 2
      return round(index * 9 + 64, size * (0.79 + 0.25 * share ** 1.9), 0)
    })
  plate(mesh, pool(3.76), 0, 0.2, { color: [178, 178, 168], paint: flat }, 0.97)
  plate(mesh, pool(3.56), 0.2, 0.28, { color: [216, 217, 207], paint: flat }, 0.98)
  plate(mesh, pool(3.34), 0.28, 0.3, { color: [58, 138, 236], glow: 0.6 }, 0.99)
  plate(mesh, pool(2.96), 0.3, 0.31, { color: [126, 200, 255], glow: 0.7 }, 0.99)
  // The bowl in the middle, dark blue inside, with a star of stone at its bottom.
  spun(
    mesh,
    [0, 0, 0.3],
    [
      [1.9, 0],
      [1.7, 0.5],
      [1.5, 1.02],
      [1.34, 1.16],
      [1.16, 1.12],
      [0.92, 0.66],
      [0.3, 0.3],
      [0.01, 0.28],
    ],
    36,
    (share) => ({
      color: share < 0.4 ? [84, 98, 136] : share < 0.6 ? [170, 184, 200] : [48, 78, 164],
      glow: share < 0.6 ? 0.04 : 0.3,
    }),
  )
  for (let index = 0; index < 5; index++) {
    const turn = index * 72 + 20
    const way = [round(turn, 0.1, 0.98), round(turn, 0.45, 0.94), round(turn, 0.9, 1.06)]
    leaf(mesh, way, 0.19, round(turn + 90, 1, 0), [112, 142, 204])
  }
  // Where each hoop stands highest, how far round from there its long foot reaches, and how high it goes.
  for (const [turn, reach, tall] of [
    [166, -100, 1.06],
    [18, 56, 1],
    [276, -72, 0.94],
  ] as const) {
    const back = -Math.sign(reach) * 40
    // The hoop: up out of the pool in a long sweep, over, and steeply down into it again.
    const hoop: Vec[] = [
      round(turn + reach, 3.0, 0.3),
      round(turn + reach * 0.72, 2.72, 0.86 * tall),
      round(turn + reach * 0.42, 2.2, 1.66 * tall),
      round(turn + reach * 0.12, 1.92, 2.26 * tall),
      round(turn + back * 0.45, 2.1, 2.08 * tall),
      round(turn + back * 0.95, 2.66, 1.36 * tall),
      round(turn + back * 0.95, 3.02, 0.4),
    ]
    const across = (share: number): Vec => {
      const ahead = unit(sub(along(hoop, Math.min(1, share + 0.03)), along(hoop, Math.max(0, share - 0.03))))
      const [x, y] = along(hoop, share)
      return unit(cross(unit([x, y, 0.9]), ahead))
    }
    carve(
      mesh,
      hoop,
      across,
      (share) => {
        const half = 0.23 + 0.14 * Math.sin(Math.PI * share)
        return [
          [-half, -0.12],
          [-half * 0.7, 0.1],
          [half * 0.4, 0.15],
          [half, 0],
          [half * 0.6, -0.16],
        ]
      },
      (share, strip) => ({
        color: shade(
          strip === 1 ? pale : strip === 2 ? [166, 178, 184] : [112, 126, 150],
          0.84 + 0.2 * Math.sin(Math.PI * share),
        ),
        glow: 0.05,
      }),
      28,
    )
    // The hollow behind the hoop, darker the deeper it goes, in folds like the inside of a shell.
    const deep = round(turn + reach * 0.14, 2.62, 0.36)
    const folds = 6
    const steps = 20
    for (let fold = 0; fold < folds; fold++)
      for (let step = 0; step < steps; step++) {
        const at = (share: number, depth: number) =>
          mix(along(hoop, 0.03 + share * 0.94), deep, (depth / folds) ** 0.85)
        const [a, b] = [step / steps, (step + 1) / steps]
        const corners = [at(a, fold), at(b, fold), at(b, fold + 1), at(a, fold + 1)] as const
        const middle = mix(corners[0], corners[2], 0.5)
        const normal = unit(cross(sub(corners[1], corners[0]), sub(corners[3], corners[0])))
        const outwards = normal[0] * middle[0] + normal[1] * middle[1] + normal[2] * 1.6
        const lit = 1 - fold * 0.1 - (fold % 2) * 0.14
        const look = { color: shade([158, 168, 184], lit), glow: 0.16 }
        quad(mesh, corners, outwards < 0 ? scale(normal, -1) : normal, look)
      }
    // Leaves that wind up beside the long side of the hoop, towards the bowl.
    const way = -Math.sign(reach)
    for (const [ahead, far, high, wide, tone] of [
      [4, 0.02, 0, 0.24, 1],
      [-4, 0.28, -0.12, 0.17, 0.82],
      [13, -0.34, 0.14, 0.22, 0.94],
    ] as const) {
      const start = turn + reach + way * ahead
      const leafway = [
        round(start, 3.04 + far * 0.3, 0.32),
        round(start + way * 20, 2.56 + far, 0.8 + high),
        round(start + way * 38, 2.1 + far, 1.34 + high),
        round(start + way * 54, 1.74 + far, 1.96 + high),
      ]
      leaf(mesh, leafway, wide, [-leafway[1]![0] * 0.35, -leafway[1]![1] * 0.35, 1], shade([222, 230, 226], tone))
    }
  }
  // Tall leaves stand up in front of the bowl and on its far sides.
  for (const [turn, far, high, wide, lean] of [
    [92, 1.98, 2.78, 0.44, -14],
    [112, 1.86, 2.0, 0.3, -10],
    [70, 2.02, 2.1, 0.24, -8],
    [58, 2.2, 1.7, 0.2, -6],
    [222, 2.3, 2.1, 0.42, 16],
    [326, 2.3, 2.3, 0.46, -16],
    [342, 2.2, 1.8, 0.3, -12],
  ] as const) {
    const way = [0, 0.35, 0.7, 1].map((share) =>
      round(turn + lean * share, far - share * 0.62, 0.4 + (high - 0.4) * share),
    )
    leaf(mesh, way, wide, round(turn + lean * 0.5 - 90, 1, 0), [224, 232, 228])
  }
  // The orb, held by three curled leaves.
  const orb: Vec = [0.12, -1.5, 3.05]
  bead(mesh, orb, 0.6, { color: [44, 142, 240], glow: 0.8 }, 3)
  sheet(
    mesh,
    Array.from({ length: 9 }, (_, step): Vec => {
      const turn = (step * 62 * Math.PI) / 180
      const far = 0.06 + step * 0.042
      return add(orb, [Math.cos(turn) * far, 0.5 - far * 0.16, Math.sin(turn) * far + 0.34 - far * 0.1])
    }),
    (share) => 0.05 * Math.sin(Math.PI * (0.1 + share * 0.85)),
    "reader",
    { color: [150, 240, 255], glow: 1 },
    { steps: 24 },
  )
  for (const [turn, tilt, from, to, wide] of [
    [8, 16, -122, 96, 0.44],
    [186, -20, -48, 88, 0.5],
    [104, 26, -112, -22, 0.32],
    [282, 0, -100, 60, 0.46],
  ] as const) {
    const out = round(turn, 1, 0)
    const way = Array.from({ length: 7 }, (_, step): Vec => {
      const bend = ((from + ((to - from) * step) / 6) * Math.PI) / 180
      const lean = (tilt * Math.PI) / 180
      return add(orb, [
        (out[0] * Math.cos(bend) - out[1] * Math.sin(lean) * Math.sin(bend)) * 0.86,
        (out[1] * Math.cos(bend) + out[0] * Math.sin(lean) * Math.sin(bend)) * 0.86,
        Math.sin(bend) * 0.88,
      ])
    })
    const side = (share: number): Vec => {
      const ahead = unit(sub(along(way, Math.min(1, share + 0.03)), along(way, Math.max(0, share - 0.03))))
      return unit(cross(unit(sub(along(way, share), orb)), ahead))
    }
    carve(
      mesh,
      way,
      side,
      (share) => {
        const half = wide * Math.sin(Math.PI * (0.05 + share * 0.9)) ** 0.8 + 0.01
        return [
          [-half, -0.1 * half],
          [-half * 0.2, 0.16 * half + 0.03],
          [half, -0.1 * half],
          [0, -0.05],
        ]
      },
      (_, strip) => ({
        color: strip === 0 ? [226, 226, 216] : strip === 1 ? [188, 194, 196] : [50, 94, 184],
        glow: strip > 1 ? 0.3 : 0.06,
      }),
      16,
    )
  }
  return mesh
}

/** Which ways the three fins of the red main building point, and the skirts of dark stone between them. */
const FINS = [142, 22, 262] as const
const SKIRTS = [82, 202, 322] as const

/** The red main building: three fins of pale stone and three folded skirts round a core of fire, a broken gem over it. */
export function redBase() {
  const mesh = newMesh()
  const stone: Color = [236, 222, 204]
  const slate: Color = [146, 140, 150]
  const bronze: Color = [186, 122, 66]
  const fire: Look = { color: [255, 92, 44], glow: 0.8, paint: flat }
  const ledge = (size: number): Vec[] =>
    SKIRTS.flatMap((turn) =>
      (
        [
          [-60, 3.62],
          [-47, 3.5],
          [-36, 2.92],
          [-20, 3.02],
          [-17, 3.34],
          [17, 3.34],
          [20, 3.02],
          [36, 2.92],
          [47, 3.5],
        ] as const
      ).map(([away, far]) => round(turn + away, far * size, 0)),
    )
  plate(mesh, ledge(1.03), 0, 0.18, { color: [150, 138, 142], paint: flat }, 0.98)
  plate(mesh, ledge(1), 0.18, 0.3, { color: [240, 228, 212], paint: flat }, 0.98)
  plate(mesh, ledge(0.95), 0.3, 0.32, { color: [120, 104, 108], paint: flat }, 0.99)
  // The well the core stands in.
  spun(
    mesh,
    [0, 0, 0.3],
    [
      [1.75, 0.9],
      [1.5, 1.2],
      [1.42, 1.18],
      [1.36, 0.3],
      [0.01, 0.3],
    ],
    12,
    (share) => ({ color: share < 0.6 ? bronze : [196, 62, 34], glow: share < 0.6 ? 0.08 : 0.4, paint: flat }),
  )
  const hexagon = (size: number, notch: number): Vec[] =>
    SKIRTS.flatMap((turn) => [round(turn - 24, size, 0), round(turn + 24, size, 0), round(turn + 60, size * notch, 0)])
  const rose: Color = [206, 150, 146]
  plate(mesh, hexagon(1.28, 0.96), 0.6, 1.0, fire, 0.96)
  plate(mesh, hexagon(1.16, 0.96), 1.0, 1.28, { color: [255, 122, 70], glow: 0.7, paint: flat }, 0.92)
  plate(mesh, hexagon(1.12, 0.98), 1.28, 1.42, { color: rose, glow: 0.2, paint: flat }, 0.98)
  plate(mesh, hexagon(1.02, 0.98), 1.42, 1.72, { ...fire, color: [255, 108, 60] }, 0.92)
  plate(mesh, hexagon(0.98, 0.98), 1.72, 2.06, { color: rose, glow: 0.22, paint: flat }, 0.86)
  for (const turn of SKIRTS) {
    beam(mesh, round(turn, 1.24, 0.6), round(turn, 0.86, 2.08), round(turn + 90, 1, 0), [0.1, 0.09], [0.08, 0.08], {
      color: [214, 160, 152],
      glow: 0.2,
      paint: flat,
    })
    for (const away of [-30, 30])
      beam(
        mesh,
        round(turn + away, 0.6, 2.05),
        round(turn + away, 0.6, 2.1),
        round(turn + away + 90, 1, 0),
        [0.14, 0.11],
        [0.14, 0.11],
        { color: [255, 206, 120], glow: 0.9, paint: flat },
      )
  }
  // The cap of the core: a triangle of fire.
  const triangle = (size: number): Vec[] => FINS.map((turn) => round(turn + 180, size, 0))
  plate(mesh, triangle(0.8), 2.06, 2.42, { color: [255, 84, 42], glow: 0.75, paint: flat }, 0.92)
  plate(mesh, triangle(0.56), 2.42, 2.45, { color: [255, 198, 150], glow: 0.9, paint: flat }, 0.96)
  plate(mesh, triangle(0.43), 2.45, 2.48, { color: [255, 116, 66], glow: 0.9, paint: flat }, 0.96)

  for (const [index, turn] of SKIRTS.entries()) {
    // A skirt: two broad panels that meet in a ridge, a stripe of bronze on each side and fire in the slots between.
    const at = (away: number, far: number, high: number) => round(turn + away, far, high)
    const ridge = [at(0, 1.5, 1.46), at(0, 3.26, 0.34)] as const
    for (const side of [-1, 1] as const) {
      const panel = (from: number, to: number, look: Look, lift = 0) =>
        face(
          mesh,
          [
            at(side * from * 1.5, 1.52 + lift * 0.4, 1.4 - from * 0.004 + lift),
            at(side * to * 1.5, 1.56 + lift * 0.4, 1.36 - to * 0.004 + lift),
            at(side * to, 3.3 - (to > 20 ? 0.3 : 0), 0.33 + lift),
            at(side * from, 3.3 - (from > 20 ? 0.3 : 0), 0.33 + lift),
          ],
          look,
        )
      panel(0, 5, { color: shade(slate, 1.12), paint: flat }, 0.1)
      panel(5, 8, fire, 0)
      panel(8, 15, { color: shade(slate, 0.82), paint: flat }, 0.06)
      panel(15, 19, { color: [214, 138, 62], glow: 0.12, paint: flat }, 0.08)
      panel(19, 40, { color: slate, paint: flat }, 0.14)
      // A pale edge along the top of the panel and down its side.
      const hem = { color: [226, 214, 208] as Color, paint: flat }
      beam(mesh, at(side * 27, 1.6, 1.44), at(side * 57, 1.66, 1.32), [0, 0, 1], [0.09, 0.09], [0.07, 0.07], hem)
      beam(
        mesh,
        at(side * 28, 1.62, 1.62),
        at(side * 19, 3.02, 0.46),
        round(turn + 90, 1, 0),
        [0.07, 0.07],
        [0.05, 0.05],
        hem,
      )
    }
    beam(mesh, ridge[0], ridge[1], round(turn + 90, 1, 0), [0.07, 0.05], [0.12, 0.05], {
      color: [206, 198, 204],
      paint: flat,
    })
    face(mesh, [at(-7, 3.36, 0.34), at(7, 3.36, 0.34), at(0, 2.9, 0.82), at(0, 2.9, 0.82)], {
      color: index ? bronze : [204, 120, 74],
      paint: flat,
    })
  }
  for (const [index, turn] of FINS.entries()) {
    // A fin: a wedge of pale stone from the rim of the well out to a point on the ledge; the one behind is a spire.
    const spire = index === 2
    const [near, top] = spire ? [1.42, 3.0] : [1.44, 2.42]
    const by = (away: number, far: number, high: number): Vec => {
      const [x, y] = round(turn, far, 0)
      const across = round(turn + 90, away, 0)
      return [x + across[0], y + across[1], high]
    }
    for (const side of [-1, 1] as const) {
      const crest = [by(side * 0.13, near, top), by(side * 0.24, 3.3, 0.5)] as const
      const inner = by(side * 0.42, near - 0.02, top - 0.16)
      const outer = by(side * 0.8, 3.05, 0.42)
      // The bright back, the paler side that falls to the skirt, and a groove of bronze between.
      face(mesh, [crest[0], inner, outer, crest[1]], { color: stone, paint: flat })
      face(mesh, [inner, by(side * 0.56, near + 0.05, 1.2), by(side * 0.9, 2.95, 0.34), outer], {
        color: shade(stone, 0.72),
        paint: flat,
      })
      beam(mesh, crest[0], crest[1], round(turn + 90, 1, 0), [0.06, 0.08], [0.05, 0.05], {
        color: [252, 240, 222],
        paint: flat,
      })
      face(
        mesh,
        [by(side * 0.8, 3.05, 0.42), by(side * 0.24, 3.3, 0.5), by(side * 0.2, 3.56, 0.34), by(side * 0.7, 3.36, 0.34)],
        {
          color: shade(stone, 0.86),
          paint: flat,
        },
      )
      for (const share of [0.22, 0.48]) {
        const from = mix(inner, outer, share)
        beam(
          mesh,
          add(from, [0, 0, 0.02]),
          add(mix(crest[0], crest[1], share + 0.06), [0, 0, 0.03]),
          round(turn, 1, 0),
          [0.05, 0.04],
          [0.03, 0.03],
          { color: bronze, paint: flat },
        )
      }
    }
    // Down its middle: bronze above, and a red gem near the point.
    face(
      mesh,
      [
        by(-0.13, near + 0.02, top - 0.03),
        by(0.13, near + 0.02, top - 0.03),
        by(0.24, 3.28, 0.47),
        by(-0.24, 3.28, 0.47),
      ],
      { color: shade(bronze, 0.92), paint: flat },
    )
    // Its end towards the core stands open: a wall of bronze between two posts.
    face(
      mesh,
      [
        by(-0.42, near - 0.03, top - 0.16),
        by(0.42, near - 0.03, top - 0.16),
        by(0.5, near - 0.05, 1.1),
        by(-0.5, near - 0.05, 1.1),
      ],
      { color: spire ? [214, 128, 74] : shade(bronze, 0.8), glow: spire ? 0.2 : 0.04, paint: flat },
      round(turn + 180, 1, 0.2),
    )
    for (const side of [-1, 1])
      beam(
        mesh,
        by(side * 0.46, near - 0.04, 1.1),
        by(side * 0.34, near, top + 0.08),
        round(turn, 1, 0),
        [0.1, 0.09],
        [0.09, 0.08],
        {
          color: shade(stone, 1.03),
          paint: flat,
        },
      )
    const jewel = mix(by(0, near, top), by(0, 3.3, 0.5), 0.78)
    bead(mesh, add(jewel, [0, 0, 0.06]), [0.17, 0.17, 0.12], { color: [226, 40, 60], glow: 0.55, paint: flat }, 1)
    const seed = mix(by(0, near, top), by(0, 3.3, 0.5), 0.3)
    bead(mesh, add(seed, [0, 0, 0.05]), [0.09, 0.09, 0.08], { color: [255, 206, 92], glow: 0.7 }, 1)
  }
  // The gem over the spire: a triangle in four parts that stands on its point and looks up at the reader.
  const heart: Vec = [-0.2, -1.15, 4.0]
  const tall: Vec = [0.1, -0.5, 0.86]
  const broad: Vec = [0.98, 0.16, -0.04]
  const ahead = unit(cross(broad, tall))
  const front = ahead[1] < 0 ? scale(ahead, -1) : ahead
  const spot = (x: number, y: number, out: number): Vec =>
    add(heart, add(add(scale(broad, x), scale(tall, y)), scale(front, out)))
  const shard = (x: number, y: number, size: number, up: 1 | -1, rim: Look, core: Look) => {
    const corners = [0, 1, 2].map((corner) => {
      const turn = ((corner * 120 - 90 * up) * Math.PI) / 180
      return [Math.cos(turn), Math.sin(turn)] as const
    })
    const ring = (far: number, out: number) =>
      corners.map(([cx, cy]) => spot(x + cx * size * far, y + cy * size * far, out)) as [Vec, Vec, Vec]
    const slab = (far: number, low: number, high: number, look: Look) => {
      const [a, b, c] = ring(far, high)
      quad(mesh, [a, b, c, c], front, look)
      const under = ring(far, low)
      ;[a, b, c].forEach((corner, index) => {
        const next = [b, c, a][index]!
        const middle = mix(corner, next, 0.5)
        const away = unit(sub(middle, spot(x, y, high)))
        quad(mesh, [corner, next, under[(index + 1) % 3]!, under[index]!], away, {
          ...look,
          color: shade(look.color, 0.74),
        })
      })
    }
    slab(1, -0.16, 0.1, rim)
    slab(0.72, 0.1, 0.13, { color: [255, 236, 206], glow: 0.7, paint: flat })
    slab(0.58, 0.13, 0.15, core)
  }
  const shell: Look = { color: [248, 206, 176], glow: 0.35, paint: flat }
  const ember: Look = { color: [255, 150, 84], glow: 0.9, paint: flat }
  shard(
    0,
    0,
    0.62,
    -1,
    { color: [255, 88, 44], glow: 0.8, paint: flat },
    { color: [255, 186, 70], glow: 1, paint: flat },
  )
  shard(-0.62, 0.36, 0.56, 1, shell, ember)
  shard(0.62, 0.36, 0.56, 1, shell, ember)
  shard(0, -0.72, 0.56, 1, shell, ember)
  return mesh
}
