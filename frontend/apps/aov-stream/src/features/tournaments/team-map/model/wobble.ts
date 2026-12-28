/** Shifts a point a little, the same way every time: neighbours of one place are shifted alike. */
export type Wobble = (x: number, y: number) => [number, number]

/** A number between -1 and 1 for a corner of the noise's grid, always the same for the same corner. */
function corner(x: number, y: number, seed: number) {
  let hash = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177)
  hash = Math.imul(hash ^ (hash >>> 13), 1103515245)
  return ((hash ^ (hash >>> 16)) >>> 0) / 2147483648 - 1
}

const ease = (part: number) => part * part * part * (part * (part * 6 - 15) + 10)

/** Smooth noise between -1 and 1 whose bumps are one unit wide. */
function noise(x: number, y: number, seed: number) {
  const [left, top] = [Math.floor(x), Math.floor(y)]
  const [across, down] = [ease(x - left), ease(y - top)]
  const upper = corner(left, top, seed) * (1 - across) + corner(left + 1, top, seed) * across
  const lower = corner(left, top + 1, seed) * (1 - across) + corner(left + 1, top + 1, seed) * across
  return upper * (1 - down) + lower * down
}

/** The bends of a border: how wide each is, as a share of a territory, and how far it goes to a side. */
const BENDS = [
  { wide: 0.62, far: 0.085 },
  { wide: 0.23, far: 0.036 },
  { wide: 0.085, far: 0.013 },
]

/**
 * What makes the straight borders between territories run like borders on a map, along rivers and ridges. `size` is
 * how wide a usual territory of the country is. The shift depends on the place alone, so the two sides of a border stay
 * together.
 */
export function wobbleOf(size: number): Wobble {
  return (x, y) => {
    let [dx, dy] = [0, 0]
    BENDS.forEach(({ wide, far }, at) => {
      const [u, v] = [x / (wide * size), y / (wide * size)]
      dx += noise(u, v, at * 2 + 1) * far * size
      dy += noise(u, v, at * 2 + 2) * far * size
    })
    return [dx, dy]
  }
}

/** The step a border is drawn in, small enough for its smallest bend. */
export const wobbleStep = (size: number) => size * BENDS.at(-1)!.wide * 0.3
