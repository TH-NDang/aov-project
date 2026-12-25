// The two soldiers a side gets once the last tower of a lane has fallen, twice as tall as the others.

import { bead, beam } from "./masonry.ts"
import { bent, newMesh, PAINT, spike, type Vec } from "./mesh.ts"
import { pair, sculpt } from "./sculpt.ts"
import { CLOTH, DARK, LEATHER, metal, NAVY, PALE, plate, shoulder, type Side } from "./uniform.ts"

/** Bent under its armour, with a dark tower shield and a mace. */
export function champion(side: Side) {
  const mesh = newMesh()
  sculpt(
    mesh,
    [
      { from: [0, -0.08, 0.92], to: [0, 0.16, 1.5], size: [0.38, 0.46], color: NAVY[side] },
      ...pair({ from: [0.22, -0.04, 0.78], to: [0.28, 0.04, 0.42], size: [0.2, 0.17], color: NAVY[side] }),
      ...pair({ from: [0.28, 0.04, 0.42], to: [0.3, 0.12, 0.08], size: [0.16, 0.15], color: LEATHER }),
      { from: [0.58, 0.06, 1.45], to: [0.76, 0.42, 0.8], size: [0.2, 0.17], color: NAVY[side] },
      { from: [-0.58, 0.06, 1.45], to: [-0.76, 0.46, 1.06], size: [0.2, 0.17], color: NAVY[side] },
    ],
    { melt: 0.16, cell: 0.19 },
  )
  beam(mesh, [0, -0.08, 0.8], [0, -0.06, 0.98], [1, 0, 0], [0.42, 0.42], [0.36, 0.38], { color: LEATHER })
  // Its plates lie over each other, a big one on a small one, and a pale collar runs down between them.
  for (const way of [-1, 1]) {
    shoulder(mesh, [way * 0.7, 0.04, 1.36], 0.32, side, way)
    shoulder(mesh, [way * 0.4, -0.02, 1.62], 0.44, side, way)
    beam(mesh, [way * 0.03, -0.45, 1.26], [way * 0.24, -0.3, 1.98], [1, 0, 0], [0.06, 0.1], [0.08, 0.1], metal)
    beam(mesh, [way * 0.74, 0.2, 1.16], [way * 0.8, 0.46, 0.84], [1, 0, 0], [0.17, 0.15], [0.14, 0.12], plate(side))
  }
  bead(mesh, [0, 0.52, 1.64], [0.2, 0.22, 0.22], metal, 1)
  spike(mesh, [0, 0.5, 1.8], [0, 0.72, 2.06], 0.11, metal, 4)
  const board: Vec = [0.9, 0.42, 0]
  beam(mesh, [-0.94, 0.52, 0.28], [-1.0, 0.58, 1.72], board, [0.34, 0.46], [0.07, 0.07], { color: DARK })
  beam(mesh, [-1.0, 0.58, 1.72], [-1.02, 0.6, 2.08], board, [0.46, 0.2], [0.07, 0.07], (face) =>
    face % 2 ? metal : { color: DARK, paint: PAINT.FACET },
  )
  const [grip, head]: [Vec, Vec] = [
    [0.8, 0.2, 0.62],
    [0.9, 1.1, 0.96],
  ]
  bent(mesh, [grip, head], () => 0.08, { color: [132, 116, 112] }, 6, 1)
  bead(mesh, head, 0.23, { color: [150, 134, 128], paint: PAINT.FACET }, 1)
  for (const [x, y, z] of [
    [0.4, 0, 0],
    [-0.4, 0, 0],
    [0, 0, 0.4],
    [0, 0, -0.4],
    [0, 0.42, 0.1],
  ] as const)
    spike(mesh, head, [head[0] + x, head[1] + y, head[2] + z], 0.13, metal, 4)
  return mesh
}

/** The strongest of all: a barrel on each shoulder, wider than it is tall, and fists like claws on thin legs. */
export function grand(side: Side) {
  const mesh = newMesh()
  sculpt(
    mesh,
    [
      { from: [0, -0.02, 0.98], to: [0, 0.04, 1.62], size: [0.4, 0.4], color: CLOTH[side] },
      ...pair({ from: [0.17, 0, 0.86], to: [0.24, 0.06, 0.1], size: [0.15, 0.14], color: LEATHER }),
      ...pair({ from: [0.84, 0.02, 1.5], to: [1.08, 0.24, 0.92], size: [0.2, 0.19], color: DARK }),
    ],
    { melt: 0.12, cell: 0.2 },
  )
  bead(mesh, [0, 0.14, 2.02], [0.2, 0.2, 0.2], { color: CLOTH[side] }, 1)
  bead(mesh, [0, 0.12, 2.12], [0.17, 0.17, 0.14], plate(side), 1)
  beam(mesh, [0, 0, 1.76], [0, 0, 1.92], [1, 0, 0], [0.36, 0.3], [0.34, 0.28], metal)
  // A round mark on its chest and on its back.
  for (const way of [-1, 1]) {
    bead(mesh, [0, way * 0.4 + 0.02, 1.36], [0.24, 0.07, 0.24], { color: NAVY[side] }, 1)
    bead(mesh, [0, way * 0.45 + 0.02, 1.36], [0.13, 0.06, 0.13], plate(side, 0.7), 1)
  }
  for (const way of [-1, 1]) {
    const barrel: Vec[] = [
      [way * 0.3, 0, 1.74],
      [way * 1.02, 0, 1.72],
    ]
    bent(mesh, barrel, (share) => 0.38 + share * 0.05, plate(side), 7, 1)
    for (const share of [0, 1]) {
      const x = way * (0.3 + share * 0.74)
      bent(
        mesh,
        [
          [x - 0.06, 0, 1.73],
          [x + 0.06, 0, 1.73],
        ],
        () => 0.42 + share * 0.06,
        metal,
        7,
        1,
      )
    }
    bent(
      mesh,
      [
        [way * 1.08, 0, 1.8],
        [way * 1.42, 0, 2.0],
      ],
      (share) => 0.25 - share * 0.07,
      metal,
      6,
      1,
    )
    for (const near of [-1, 1]) bead(mesh, [way * 0.68, near * 0.4, 1.68], [0.12, 0.08, 0.12], { color: PALE }, 1)
    // The forearm is one bright plate that ends in two claws.
    bent(
      mesh,
      [
        [way * 1.06, 0.18, 1.14],
        [way * 1.26, 0.36, 0.86],
        [way * 1.16, 0.56, 0.46],
      ],
      (share) => 0.17 + Math.sin(share * Math.PI) * 0.12,
      plate(side),
      6,
      3,
    )
    for (const near of [-0.12, 0.12])
      spike(mesh, [way * 1.14 + near, 0.56, 0.54], [way * 0.98 + near, 0.76, 0.12], 0.15, metal, 4)
  }
  return mesh
}
