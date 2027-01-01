/*
 * The tier of a hero, T0 to T4, worked out from numbers alone (ADR-069). One formula for tournaments and for ranked:
 *
 *   score = log2(1 + presence / 5) + win part
 *
 * Presence is the share of games, in percent, the hero is fought over in: picked or banned. A step of the score is about
 * twice the presence, so the distance from 5% to 15% counts like that from 15% to 40%. The win part moves the score a
 * little at a tournament, where a hero has few games and presence tells far more, and much more in ranked.
 */

/** From the heroes everybody fights over to those seldom seen. */
export type HeroTier = 0 | 1 | 2 | 3 | 4
export const HERO_TIERS: readonly HeroTier[] = [0, 1, 2, 3, 4]

type Names = readonly [vi: string, en: string]

/** What a tier says of a hero at a tournament: how much the teams want it. */
export const DRAFT_TIER_WORDS: Record<HeroTier, Names> = {
  0: ["Ưu tiên hàng đầu", "First priority"],
  1: ["Rất được ưu tiên", "High priority"],
  2: ["Thường gặp", "Common"],
  3: ["Thỉnh thoảng gặp", "Now and then"],
  4: ["Ít gặp", "Seldom seen"],
}

/** What a tier says of a hero in ranked: how much it helps to win there. */
export const RANKED_TIER_WORDS: Record<HeroTier, Names> = {
  0: ["Mạnh nhất", "Strongest"],
  1: ["Rất mạnh", "Very strong"],
  2: ["Mạnh", "Strong"],
  3: ["Trung bình", "Average"],
  4: ["Yếu hoặc ít người chơi", "Weak or seldom played"],
}

/** The presence, in percent, that a hero winning half its games needs for T0, T1, T2 and T3; under the last is T4. */
export const TIER_PRESENCE = [60, 35, 15, 5] as const

export type TierReading = {
  tier: HeroTier
  /** Orders heroes inside a tier too. */
  score: number
  /** The tier its presence alone would give, before its wins move it. */
  byPresence: HeroTier
}

const HALF = 5
const presenceScore = (percent: number) => Math.log2(1 + Math.max(0, percent) / HALF)
const CUTS = TIER_PRESENCE.map(presenceScore)

function tierOf(score: number): HeroTier {
  const at = CUTS.findIndex((cut) => score >= cut)
  return (at < 0 ? 4 : at) as HeroTier
}

function reading(presence: number, won: number): TierReading {
  const base = presenceScore(presence)
  const score = base + won
  return { tier: tierOf(score), score, byPresence: tierOf(base) }
}

/** A tournament hero: `present` of `games` whose draft shows its bans, and the games it won and lost once picked. */
export type DraftFigures = { games: number; present: number; wins: number; losses: number }

/** Games of an even record added to a hero's own, so that 3–0 does not read as a hero that always wins. */
const EVEN_GAMES = 20
const DRAFT_WINS = 0.05

/** The tier of a hero at a tournament; null where no game shows its bans. */
export function draftTier({ games, present, wins, losses }: DraftFigures): TierReading | null {
  if (games <= 0) return null
  const over = ((wins - losses) / 2 / (wins + losses + EVEN_GAMES)) * 100
  return reading((present / games) * 100, DRAFT_WINS * over)
}

/** A hero on the in-game ranked board, each rate in percent. */
export type RankedFigures = { winRate: number | null; pickRate: number | null; banRate: number | null }

const RANKED_WINS = 2 / 3
/** The pick rate at which half of the win rate counts: a hero hardly anybody plays is mostly played by its mains. */
const SELDOM = 1

/** What luck makes of a win rate over a single match, in points squared; over n matches it is this divided by n. */
const LUCK = 50 ** 2
/** How far heroes really differ in win rate, in points squared, read off the markets where luck hardly shows. */
const WIN_SPREAD = 3.6

/**
 * How much of a hero's win rate counts, from 0 to 1, and how far luck alone moves it, in points squared. `matches` is
 * how many the board sums up; without a number, so many that luck does not show.
 */
function winReading(pickRate: number, matches: number) {
  if (pickRate <= 0) return { trust: 0, luck: 0 }
  const luck = (LUCK * 100) / (matches * pickRate)
  return { trust: (pickRate / (pickRate + SELDOM)) * (WIN_SPREAD / (WIN_SPREAD + luck)), luck }
}

/** The tier of a hero in ranked; null where the board gives no win or pick rate. */
export function rankedTier({ winRate, pickRate, banRate }: RankedFigures, matches = Infinity): TierReading | null {
  if (winRate == null || pickRate == null) return null
  const { trust } = winReading(pickRate, matches)
  return reading(pickRate + (banRate ?? 0), RANKED_WINS * (winRate - 50) * trust)
}

/** A change of tier; a lower number is a stronger tier. */
export type TierMove = { from: HeroTier; to: HeroTier }

/** How far apart two shares of games have to be, in what chance makes, before a change of tier is told. */
export const TELLING_SHIFT = 2.5

/**
 * Whether a hero changed tier from some games to later ones by more than chance: its tier is another, and its presence
 * moved further than two draws of the same games would. In games shuffled at random this names fewer than one hero in a
 * hundred; a plain change of tier would name every other one.
 */
export function draftTierMove(before: DraftFigures, after: DraftFigures): TierMove | null {
  const from = draftTier(before)?.tier
  const to = draftTier(after)?.tier
  if (from == null || to == null || from === to) return null
  const pooled = (before.present + after.present) / (before.games + after.games)
  const spread = Math.sqrt(pooled * (1 - pooled) * (1 / before.games + 1 / after.games))
  const change = Math.abs(after.present / after.games - before.present / before.games)
  return spread > 0 && change >= TELLING_SHIFT * spread ? { from, to } : null
}

/**
 * A step of the ranked score too small to tell, however many matches a board sums up. It was read off the heroes played
 * least, on two captures: under this step chance marks fewer than one hero in a hundred.
 */
const RANKED_SHIFT = 0.4

/** Whether a win rate moved by more than the luck of the matches behind it. */
export function winRateMoved(before: RankedFigures, after: RankedFigures, matches = Infinity) {
  if (before.winRate == null || after.winRate == null || !before.pickRate || !after.pickRate) return false
  const luck = winReading(before.pickRate, matches).luck + winReading(after.pickRate, matches).luck
  return Math.abs(after.winRate - before.winRate) >= TELLING_SHIFT * Math.sqrt(luck)
}

/**
 * Whether a hero changed tier from one capture of the ranked board to a later one of the same region by more than
 * chance: its tier is another, and it did not just cross a cut it was sitting on. Where few matches are played luck
 * moves the win rate, and the score with it, much further.
 */
export function rankedTierMove(before: RankedFigures, after: RankedFigures, matches = Infinity): TierMove | null {
  const from = rankedTier(before, matches)
  const to = rankedTier(after, matches)
  if (!from || !to || from.tier === to.tier) return null
  const luck = [before, after].reduce((sum, { pickRate }) => {
    const win = winReading(pickRate!, matches)
    return sum + (RANKED_WINS * win.trust) ** 2 * win.luck
  }, 0)
  const shift = Math.max(RANKED_SHIFT, TELLING_SHIFT * Math.sqrt(luck))
  return Math.abs(to.score - from.score) < shift ? null : { from: from.tier, to: to.tier }
}

/** A tier as it is written: T0. */
export const tierName = (tier: HeroTier) => `T${tier}`
