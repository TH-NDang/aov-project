/** Where one of some peers stands in a figure: the figure, its rank, and `level`, from 1 for the last to 10 for the first. */
export type Place = { value: number; rank: number; of: number; level: number }

/** The ends of `level`. */
export const LEVELS = { least: 1, most: 10 } as const
const SPAN = LEVELS.most - LEVELS.least

/** The value half of the others are above and half below, or null for none. */
export function middleOf(values: (number | null)[]): number | null {
  const known = values.filter((value) => value != null).sort((x, y) => x - y)
  if (!known.length) return null
  return (known[Math.floor((known.length - 1) / 2)]! + known[Math.floor(known.length / 2)]!) / 2
}

/**
 * Where each value stands among the others, `fewer` putting the lowest first. The level grows with the share of the
 * others a value beats, one level with it counting half, so it says the same whatever the figure counts and one player
 * far ahead of the rest does not press them together. A value nobody knows, or one alone, has no place.
 */
export function placesOf(values: (number | null)[], fewer = false): (Place | null)[] {
  const known = values.filter((value) => value != null)
  const others = known.length - 1
  return values.map((value) => {
    if (value == null || others < 1) return null
    const above = known.filter((other) => (fewer ? other < value : other > value)).length
    const level = known.filter((other) => other === value).length - 1
    const beaten = others - above - level
    return {
      value,
      rank: above + 1,
      of: known.length,
      level: LEVELS.least + (SPAN * (beaten + level / 2)) / others,
    }
  })
}

/** Which of two places is the better one; none where they are level or one is unknown. */
export const betterPlace = (own: Place | null, other: Place | null) =>
  own && other && own.rank !== other.rank ? (own.rank < other.rank ? "own" : "other") : null
