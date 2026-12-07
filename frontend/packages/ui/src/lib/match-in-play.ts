const HOUR = 3_600_000
/** How early a match may begin before its hour: a draft that starts sooner. */
const EARLY_MS = HOUR
/** How long after its hour a match no score has settled is taken to be still on. */
const LATE_MS = 12 * HOUR

/** A score that settles a best-of: one team took more than half of its games, or an even best-of was played out. */
export function settlesBestOf(bestOf: number, scoreA: number, scoreB: number) {
  return bestOf % 2 === 0 ? scoreA + scoreB >= bestOf : Math.max(scoreA, scoreB) >= Math.ceil(bestOf / 2)
}

/**
 * Whether a match is being played now, so what is recorded of it may still change: from an hour before its hour until
 * twelve hours after, while no score has settled it. A score short of a win, such as 1–0 in a best of three, leaves it
 * on. Admin publishes every save of such a match by itself, and Stream reads its games again every few seconds.
 */
export function matchInPlay(
  match: { scheduledAt?: string | null; bestOf: number; scoreA?: number | null; scoreB?: number | null },
  now: number,
): boolean {
  const { scoreA, scoreB } = match
  if (scoreA != null && scoreB != null && settlesBestOf(match.bestOf, scoreA, scoreB)) return false
  const start = Date.parse(match.scheduledAt ?? "")
  return Number.isFinite(start) && now >= start - EARLY_MS && now - start <= LATE_MS
}
