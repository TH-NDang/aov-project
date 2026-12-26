// What every soldier of a side wears: its cloth, its bright plates with pale rims, and the way they are put on.

import { bent, PAINT, spike, type Color, type Look, type Mesh, type Vec } from "./mesh.ts"

export type Side = "blue" | "red"

const flat = PAINT.FACET
export const PALE: Color = [182, 173, 166]
export const DARK: Color = [58, 54, 66]
export const LEATHER: Color = [112, 78, 66]

/** The cloth of a side, the darker one under its armour, and its bright plates. */
export const CLOTH: Record<Side, Color> = { blue: [46, 100, 178], red: [168, 48, 44] }
export const NAVY: Record<Side, Color> = { blue: [38, 64, 118], red: [112, 38, 44] }
const PLATE: Record<Side, Color> = { blue: [84, 172, 236], red: [244, 106, 70] }

export const metal: Look = { color: PALE, paint: flat }
export const plate = (side: Side, glow = 0.1): Look => ({ color: PLATE[side], paint: flat, glow })

/** A shoulder piece: a bright cap in a pale rim, turned up and out, with a stud on it where it has one. */
export function shoulder(mesh: Mesh, at: Vec, size: number, side: Side, way: number, stud = 0) {
  const along = (far: number): Vec => [at[0] + way * far * size * 0.72, at[1], at[2] + far * size * 0.69]
  bent(mesh, [along(-0.16), along(0.14)], () => size * 1.1, metal, 8, 1)
  bent(
    mesh,
    [along(0.1), along(0.5), along(0.86)],
    (share) => size * 0.94 * (1 - share * share) ** 0.5,
    plate(side),
    8,
    3,
  )
  if (stud)
    spike(mesh, along(0.62), [at[0] + way * (size + stud), at[1], at[2] + size + stud * 0.7], size * 0.42, metal, 4)
}
