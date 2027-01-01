import assert from "node:assert/strict"
import test from "node:test"
import {
  draftTier,
  draftTierMove,
  rankedTier,
  rankedTierMove,
  TIER_PRESENCE,
  winRateMoved,
} from "../src/lib/hero-tier.ts"

const draft = (present, wins = 0, losses = 0, games = 100) => ({ games, present, wins, losses })

test("presence alone sets the tier of a hero that wins half its games", () => {
  const tiers = [100, 60, 59, 35, 34, 15, 14, 5, 4, 0].map((present) => draftTier(draft(present, 5, 5)).tier)
  assert.deepEqual(tiers, [0, 0, 1, 1, 2, 2, 3, 3, 4, 4])
  assert.equal(TIER_PRESENCE.length, 4)
})

test("winning moves a tournament hero near a cut, and never far from it", () => {
  const strong = draftTier(draft(52, 30, 12))
  assert.deepEqual([strong.tier, strong.byPresence], [0, 1])
  const weak = draftTier(draft(63, 14, 30))
  assert.deepEqual([weak.tier, weak.byPresence], [1, 0])
  // Three games won are no proof.
  assert.equal(draftTier(draft(10, 3, 0)).tier, 3)
  // Winning every game does not make a hero nobody wants one of the best.
  assert.ok(draftTier(draft(10, 10, 0)).tier >= 2)
})

test("a tournament whose drafts show no bans has no tiers", () => {
  assert.equal(draftTier({ games: 0, present: 0, wins: 12, losses: 3 }), null)
})

test("the ranked tier weighs how often a hero wins, less so when hardly anybody plays it", () => {
  const board = (winRate, pickRate, banRate) => rankedTier({ winRate, pickRate, banRate })
  // Same pick and ban, other win rates.
  assert.ok(board(53, 10, 20).score > board(50, 10, 20).score)
  assert.ok(board(47, 10, 20).tier > board(53, 10, 20).tier)
  // Two points of win rate count more for a hero many play.
  const gain = (pick) => board(52, pick, 0).score - board(50, pick, 0).score
  assert.ok(gain(20) > gain(0.5) * 2)
  // A missing ban rate reads as none, a missing win rate as no tier.
  assert.equal(board(50, 40, null).tier, 1)
  assert.equal(board(null, 10, 20), null)
})

test("a win rate counts for less the fewer matches stand behind it", () => {
  const hero = { winRate: 56, pickRate: 5, banRate: 0 }
  const level = rankedTier({ ...hero, winRate: 50 }).score
  const [few, many, countless] = [22_000, 5_000_000, undefined].map((matches) => rankedTier(hero, matches).score)
  assert.ok(few > level && few < many)
  assert.ok(countless - many < 0.02)
  // A hero nobody picked has no win rate to weigh.
  assert.equal(rankedTier({ winRate: 0, pickRate: 0, banRate: 70 }, 22_000).tier, 0)
})

test("a change of tier is told only when presence moved by more than chance", () => {
  // From T2 to T1 on twenty games: a few drafts more, nothing to tell.
  assert.equal(draftTierMove(draft(6, 3, 3, 20), draft(8, 4, 4, 20)), null)
  assert.deepEqual(draftTierMove(draft(3, 1, 1, 100), draft(40, 10, 10, 100)), { from: 4, to: 1 })
  // A big move inside one tier is no change of tier.
  assert.equal(draftTierMove(draft(124, 10, 10, 200), draft(196, 10, 10, 200)), null)
})

test("a ranked hero that barely crosses a cut has not moved", () => {
  const board = (pickRate, winRate = 50) => ({ winRate, pickRate, banRate: 0 })
  assert.equal(rankedTierMove(board(14.8), board(15.1)), null)
  // Half a point of win rate is what chance can make of a hero few play.
  assert.equal(rankedTierMove(board(14, 50), board(14, 50.5)), null)
  assert.deepEqual(rankedTierMove(board(12), board(19)), { from: 3, to: 2 })
  // Winning more is enough on its own.
  assert.deepEqual(rankedTierMove(board(20, 50), board(20, 52)), { from: 2, to: 1 })
  assert.equal(rankedTierMove(board(null), board(18)), null)
})

test("where few matches are played a ranked hero moves only by more than their luck", () => {
  const omega = [
    { winRate: 51.17, pickRate: 3.88, banRate: 0.2 },
    { winRate: 54.6, pickRate: 4.93, banRate: 0.31 },
  ]
  assert.notEqual(rankedTierMove(...omega), null)
  assert.equal(rankedTierMove(...omega, 22_000), null)
  // What people pick and ban is no matter of luck there either.
  const wanted = (banRate) => ({ winRate: 50, pickRate: 5, banRate })
  assert.deepEqual(rankedTierMove(wanted(4), wanted(70), 22_000), { from: 3, to: 0 })
})

test("a win rate has moved once the matches behind it rule out luck", () => {
  const hero = (winRate, pickRate = 5) => ({ winRate, pickRate, banRate: 0 })
  assert.equal(winRateMoved(hero(50), hero(53), 22_000), false)
  assert.equal(winRateMoved(hero(50), hero(53), 2_000_000), true)
  assert.equal(winRateMoved(hero(50, 40), hero(53, 40), 22_000), true)
  assert.equal(winRateMoved(hero(null), hero(53)), false)
})
