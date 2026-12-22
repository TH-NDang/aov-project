/** Round values that span `min` to `max` in about `count` steps, for the lines of a chart's axis. */
export function niceTicks(min: number, max: number, count: number) {
  const span = Math.max(max - min, Number.EPSILON)
  const raw = span / count
  const power = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((factor) => factor * power).find((candidate) => candidate >= raw * 0.999)!
  const first = Math.floor(min / step + 1e-9)
  const last = Math.ceil(max / step - 1e-9)
  return Array.from({ length: Math.max(last - first, 1) + 1 }, (_, index) =>
    Number(((first + index) * step).toFixed(6)),
  )
}

/** The runs of places that hold a value, so a line breaks over a gap instead of guessing what lies in it. */
export function filledRuns(values: readonly (number | null)[]) {
  const runs: number[][] = []
  values.forEach((value, at) => {
    if (value === null) return
    if (at > 0 && values[at - 1] !== null) runs.at(-1)!.push(at)
    else runs.push([at])
  })
  return runs
}

/**
 * Which labels along a line of `places` fit, the later one winning; a `kept` label is placed before the others.
 */
export function fittingLabels(places: readonly { x: number; kept?: boolean }[], room: number) {
  const shown = new Set<number>()
  const place = (at: number) => {
    if ([...shown].every((other) => Math.abs(places[other]!.x - places[at]!.x) >= room)) shown.add(at)
  }
  const order = places.map((_, at) => at).reverse()
  order.filter((at) => places[at]!.kept).forEach(place)
  order.filter((at) => !places[at]!.kept).forEach(place)
  return shown
}
