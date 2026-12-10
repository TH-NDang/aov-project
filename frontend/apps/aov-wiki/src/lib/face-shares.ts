/**
 * How many faces each group shows when the groups share a row with room for `room` faces. Every face shows when they
 * all fit. Otherwise each group keeps at least one, and the rest of the room goes out by size: first the whole shares,
 * then one more to the groups whose share was cut the most, larger groups first on a tie.
 */
export function faceShares(counts: readonly number[], room: number): number[] {
  const total = counts.reduce((sum, count) => sum + count, 0)
  if (total <= room) return [...counts]
  const groups = counts.filter((count) => count > 0).length
  const left = Math.max(0, room - groups)
  const spare = counts.map((count) => Math.max(0, count - 1))
  const spareTotal = spare.reduce((sum, count) => sum + count, 0)
  const exact = spare.map((count) => (spareTotal ? (left * count) / spareTotal : 0))
  const shares = exact.map((value, index) => Math.min(spare[index], Math.floor(value)))
  let rest = left - shares.reduce((sum, count) => sum + count, 0)
  const byCut = exact
    .map((value, index) => ({ index, cut: value - shares[index], size: counts[index] }))
    .sort((a, b) => b.cut - a.cut || b.size - a.size)
  for (const { index } of byCut) {
    if (rest <= 0) break
    if (shares[index] >= spare[index]) continue
    shares[index] += 1
    rest -= 1
  }
  return counts.map((count, index) => (count > 0 ? 1 + shares[index] : 0))
}
