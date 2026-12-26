import assert from "node:assert/strict"
import { test } from "node:test"
import {
  clearPiece,
  clearPlace,
  heldIn,
  nextEmptyPlace,
  nextEmptySlot,
  offeredBranch,
  placeInSet,
  placePiece,
  readStageSet,
  rowBranches,
  slotEntries,
  tierAt,
  writeStageSet,
  type SetPlace,
  type SetSlot,
} from "../src/features/warehouse/build/build-set.ts"

/** Three branches of two enchantments a tier: `rung-2b` is the second one of the forest's tier II. */
const BRANCHES = ["rung", "vuc", "thap"]
const ENTRIES = BRANCHES.flatMap((branchCode) =>
  [1, 2, 3].flatMap((tier) =>
    ["a", "b"].map((letter, position) => ({ id: `${branchCode}-${tier}${letter}`, branchCode, tier, position })),
  ),
)
const read = (value: string | null) => readStageSet(value, ENTRIES, BRANCHES)
const place = (value: string | null, at: SetPlace, code: string) =>
  writeStageSet(placeInSet(read(value), at, code, ENTRIES))
const clear = (value: string | null, at: SetPlace) => writeStageSet(clearPlace(read(value), at, ENTRIES))
const FULL = "rung-1a,rung-2a,rung-3a,vuc-1a,vuc-2a"

test("a set is put together one place at a time, and only what the reader takes is placed", () => {
  assert.equal(place(null, "branch-1", "rung"), "rung")
  assert.equal(place("rung", "slot-2", "rung-2b"), ",rung-2b")
  assert.equal(place(",rung-2b", "branch-5", "vuc"), ",rung-2b,,,vuc")
  assert.equal(place(",rung-2b,,,vuc", "slot-5", "vuc-1a"), ",rung-2b,,,vuc-1a")
  assert.equal(place(",rung-2b,,,vuc-1a", "slot-1", "rung-1a"), "rung-1a,rung-2b,,,vuc-1a")
})

test("the address keeps every set as it was, a branch without a piece by its own code", () => {
  for (const value of [null, FULL, "rung", "rung,,,vuc,thap", ",,rung-3a,,vuc-1a"])
    assert.equal(writeStageSet(read(value)), value)
  assert.deepEqual(read(",,rung-3a,vuc").branches, { 1: "rung", 4: "vuc", 5: null })
  assert.equal(writeStageSet(read("gone,rung-2a")), ",rung-2a")
})

test("another primary branch empties its tiers and the secondary row it was taken from", () => {
  assert.equal(place(FULL, "branch-1", "thap"), "thap,,,vuc-1a,vuc-2a")
  assert.equal(place("rung-1a,rung-2a,rung-3a,vuc-1a,thap-1a", "branch-1", "vuc"), "vuc,,,,thap-1a")
  assert.deepEqual(rowBranches(read(FULL), 4, BRANCHES), ["vuc", "thap"])
})

test("the second secondary is tier II of the first one's branch or tier I of another", () => {
  assert.equal(tierAt(read(FULL), 5), 2)
  assert.deepEqual(
    slotEntries(read("rung-1a,,,vuc-1a,thap"), 5, ENTRIES).map(({ id }) => id),
    ["thap-1a", "thap-1b"],
  )
  // The first one goes to another branch: the tier II beside it no longer has its place, but its branch stays.
  assert.equal(place(FULL, "branch-4", "thap"), "rung-1a,rung-2a,rung-3a,thap,vuc")
  assert.equal(place("rung-1a,,,,vuc-1a", "branch-4", "vuc"), "rung-1a,,,vuc,vuc")
})

test("a piece is taken off alone, a branch with the pieces of its row", () => {
  assert.equal(clear(FULL, "slot-2"), "rung-1a,,rung-3a,vuc-1a,vuc-2a")
  assert.equal(clear("rung-1a", "slot-1"), "rung")
  assert.equal(clear("rung", "branch-1"), null)
  assert.equal(clear(FULL, "branch-1"), ",,,vuc-1a,vuc-2a")
  assert.equal(clear(FULL, "slot-4"), "rung-1a,rung-2a,rung-3a,vuc,vuc-2a")
})

test("filling a place goes on to the next empty one", () => {
  assert.equal(nextEmptyPlace(read("rung"), "branch-1"), "slot-1")
  assert.equal(nextEmptyPlace(read("rung-1a,,rung-3a"), "slot-1"), "slot-2")
  assert.equal(nextEmptyPlace(read("rung-1a,rung-2a,rung-3a,vuc-1a"), "slot-3"), "branch-5")
  assert.equal(nextEmptyPlace(read(FULL), "slot-5"), null)
  assert.equal(heldIn(read(FULL), "branch-4"), "vuc")
  assert.equal(heldIn(read(FULL), "slot-5"), "vuc-2a")
})

test("on a phone a piece brings its branch along and goes on from the row it took over", () => {
  const put = (value: string | null, slot: SetSlot, branch: string, code: string) => {
    const before = read(value)
    const after = placePiece(before, slot, branch, code, ENTRIES)
    return [writeStageSet(after), nextEmptySlot(after, before, slot)]
  }
  assert.deepEqual(put(null, 1, "rung", "rung-1a"), ["rung-1a", 2])
  assert.deepEqual(put(null, 3, "rung", "rung-3b"), [",,rung-3b", 1])
  assert.deepEqual(put("rung-1a,rung-2a", 3, "rung", "rung-3a"), ["rung-1a,rung-2a,rung-3a", 4])
  assert.deepEqual(put(FULL, 3, "thap", "thap-3a"), [",,thap-3a,vuc-1a,vuc-2a", 1])
  assert.deepEqual(put("rung-1a,rung-2a,rung-3a,vuc-1a", 5, "vuc", "vuc-2b"), [
    "rung-1a,rung-2a,rung-3a,vuc-1a,vuc-2b",
    null,
  ])
  assert.deepEqual(put(FULL, 5, "thap", "thap-1b"), ["rung-1a,rung-2a,rung-3a,vuc-1a,thap-1b", null])
})

test("on a phone a branch goes with its last piece, unless another piece still needs it", () => {
  const off = (value: string, slot: SetSlot) => writeStageSet(clearPiece(read(value), slot, ENTRIES))
  assert.equal(off("rung-1a", 1), null)
  assert.equal(off("rung-1a,rung-2a", 1), ",rung-2a")
  // The tier II beside it stands on the branch of the first secondary slot, and lets go of it in turn.
  assert.equal(off(FULL, 4), "rung-1a,rung-2a,rung-3a,vuc,vuc-2a")
  assert.equal(off("rung-1a,,,vuc,vuc-2a", 5), "rung-1a")
})

test("a slot of a phone first offers its own branch, then the one of the other secondary slot", () => {
  assert.equal(offeredBranch(read(null), 1, BRANCHES), "rung")
  assert.equal(offeredBranch(read("rung-1a"), 4, BRANCHES), "vuc")
  assert.equal(offeredBranch(read("rung-1a,,,thap-1a"), 5, BRANCHES), "thap")
  assert.equal(offeredBranch(read(FULL), 5, BRANCHES), "vuc")
})
