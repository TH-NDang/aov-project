import assert from "node:assert/strict"
import { test } from "node:test"
import {
  chooseEnchantment,
  choosePrimaryBranch,
  chooseSecondaryBranch,
  pairsWith,
  placeSecondary,
  secondaryOffer,
  slotChoices,
  startSet,
} from "../src/lib/enchantment-set.ts"

const BRANCHES = ["light", "chaos", "forest"]
const entry = (branchCode, tier, position) => ({ id: `${branchCode}-${tier}-${position}`, branchCode, tier, position })
const ALL = BRANCHES.flatMap((branch) =>
  [1, 2, 3].flatMap((tier) => [0, 1, 2].map((position) => entry(branch, tier, position))),
)

test("a new set takes each primary tier's first enchantment", () => {
  assert.deepEqual(startSet("light", ALL, BRANCHES).slice(0, 3), ["light-1-0", "light-2-0", "light-3-0"])
})

test("a new set's secondaries share the next branch as tiers I and II", () => {
  assert.deepEqual(startSet("light", ALL, BRANCHES).slice(3), ["chaos-1-0", "chaos-2-0"])
})

test("choosing the secondary branch as primary moves the secondaries elsewhere", () => {
  const set = choosePrimaryBranch(startSet("light", ALL, BRANCHES), "chaos", ALL, BRANCHES)
  assert.deepEqual(set, ["chaos-1-0", "chaos-2-0", "chaos-3-0", "light-1-0", "light-2-0"])
})

test("a second secondary of another branch takes tier I", () => {
  const set = chooseSecondaryBranch(startSet("light", ALL, BRANCHES), 5, "forest", ALL)
  assert.deepEqual(set.slice(3), ["chaos-1-0", "forest-1-0"])
})

test("a primary slot offers only its own tier of the primary branch", () => {
  const ids = slotChoices(startSet("light", ALL, BRANCHES), 2, ALL).map((choice) => choice.id)
  assert.deepEqual(ids, ["light-2-0", "light-2-1", "light-2-2"])
})

test("an enchantment the slot may not hold leaves the set as it was", () => {
  const set = startSet("light", ALL, BRANCHES)
  assert.equal(chooseEnchantment(set, 1, "light-3-1", ALL), set)
})

test("the first secondary place offers tier I of every branch but the primary one", () => {
  assert.deepEqual(secondaryOffer(0, "light", null, BRANCHES), [
    { branch: "chaos", tier: 1 },
    { branch: "forest", tier: 1 },
  ])
})

test("the second secondary place waits for the first", () => {
  assert.deepEqual(secondaryOffer(1, "light", null, BRANCHES), [])
})

test("the second secondary place offers tier II of the first one's branch, then tier I of another", () => {
  assert.deepEqual(secondaryOffer(1, "light", { tier: 1, branchCode: "chaos" }, BRANCHES), [
    { branch: "chaos", tier: 2 },
    { branch: "forest", tier: 1 },
  ])
})

test("the set screen's last slot offers what the pairing rule offers", () => {
  const set = startSet("light", ALL, BRANCHES)
  for (const branch of ["chaos", "forest"]) {
    const tier = secondaryOffer(1, "light", { tier: 1, branchCode: "chaos" }, BRANCHES).find(
      (offer) => offer.branch === branch,
    )?.tier
    const offered = slotChoices(set, 5, ALL, branch).map((choice) => choice.tier)
    assert.deepEqual([...new Set(offered)], [tier])
  }
})

test("two tier II never pair, nor two tier I of one branch", () => {
  assert.equal(pairsWith({ tier: 1, branchCode: "chaos" }, { tier: 2, branchCode: "forest" }), false)
  assert.equal(pairsWith({ tier: 1, branchCode: "chaos" }, { tier: 1, branchCode: "chaos" }), false)
  assert.equal(pairsWith({ tier: 1, branchCode: "chaos" }, { tier: 1, branchCode: "forest" }), true)
})

test("a secondary pressed on the whole board finds its own place", () => {
  const set = startSet("light", ALL, BRANCHES)
  const press = (from, id) => placeSecondary(from, id, ALL).slice(3)
  // A tier I or II of a branch in the set takes the place of that tier.
  assert.deepEqual(press(set, "chaos-1-2"), ["chaos-1-2", "chaos-2-0"])
  assert.deepEqual(press(set, "chaos-2-1"), ["chaos-1-0", "chaos-2-1"])
  // A tier I of another branch stands beside the first tier I; a tier II cannot stay without a place.
  const two = placeSecondary(set, "forest-1-1", ALL)
  assert.deepEqual(two.slice(3), ["chaos-1-0", "forest-1-1"])
  assert.deepEqual(press(two, "chaos-1-1"), ["chaos-1-1", "forest-1-1"])
  assert.deepEqual(press(two, "forest-2-0"), ["forest-1-1", "forest-2-0"])
  // A tier II of a branch the set lacks brings the first tier I of its branch.
  assert.deepEqual(press(set, "forest-2-2"), ["forest-1-0", "forest-2-2"])
  // With two tier I of two branches, a third one takes the place of the earlier.
  const four = [...ALL, entry("water", 1, 0)]
  assert.deepEqual(placeSecondary(two, "water-1-0", four).slice(3), ["forest-1-1", "water-1-0"])
})

test("a secondary place takes neither the primary branch nor a tier III", () => {
  const set = startSet("light", ALL, BRANCHES)
  assert.equal(placeSecondary(set, "light-1-1", ALL), set)
  assert.equal(placeSecondary(set, "forest-3-0", ALL), set)
  assert.equal(placeSecondary(set, "gone", ALL), set)
})
