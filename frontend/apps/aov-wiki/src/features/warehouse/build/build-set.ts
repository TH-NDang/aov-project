import { emptySet, PRIMARY_SLOTS, tierOf, type EnchantmentSet, type SetEnchantment } from "@aov/ui/lib/enchantment-set"
import { writeBuildSlots } from "../../../lib/build-address.ts"

/** The rows of the stage, by the slot their branch comes before: the primary branch, then one for each secondary slot. */
export const SET_ROWS = [1, 4, 5] as const
export type SetRow = (typeof SET_ROWS)[number]
export type SetSlot = 1 | 2 | 3 | 4 | 5

/** A place of the stage: the branch of a row, or an enchantment's slot. */
export type SetPlace = `branch-${SetRow}` | `slot-${SetSlot}`

/** Every place in the order a set is put together: each branch, then what is taken from it. */
export const SET_PLACES: readonly SetPlace[] = [
  "branch-1",
  "slot-1",
  "slot-2",
  "slot-3",
  "branch-4",
  "slot-4",
  "branch-5",
  "slot-5",
]

/**
 * A set while it is put together one place at a time: nothing is placed but what the reader placed. A branch can stand
 * chosen before anything of it is, so the rows keep theirs beside the slots. Enchantments go by their codes, which are
 * the ids of the `entries` given to the functions here.
 */
export interface StageSet {
  branches: Record<SetRow, string | null>
  slots: EnchantmentSet
}

type Entries = readonly SetEnchantment[]

export const rowOf = (slot: SetSlot): SetRow => (slot <= PRIMARY_SLOTS.length ? 1 : (slot as SetRow))

export const slotOf = (place: SetPlace) => Number(place.slice(-1)) as SetSlot
export const isBranch = (place: SetPlace) => place.startsWith("branch")

/** The tier a slot takes: the primary branch's by its number; a secondary one is tier I, or II beside its own branch. */
export const tierAt = (set: StageSet, slot: SetSlot) =>
  slot <= PRIMARY_SLOTS.length ? slot : slot === 5 && set.branches[4] === set.branches[5] ? 2 : 1

/** The branches a row may take: any for the primary one, any other for a secondary one. */
export const rowBranches = (set: StageSet, row: SetRow, branches: readonly string[]) =>
  row === 1 ? [...branches] : branches.filter((code) => code !== set.branches[1])

/** What a slot may take, none before its row has a branch. */
export function slotEntries(set: StageSet, slot: SetSlot, entries: Entries) {
  const branch = set.branches[rowOf(slot)]
  return branch ? tierOf(entries, branch, tierAt(set, slot)) : []
}

/**
 * Reads a set from the address (`set=`): five codes with an empty place for each empty slot. A branch nothing is taken
 * from yet stands by its own code in the first slot of its row.
 */
export function readStageSet(value: string | null, entries: Entries, branches: readonly string[]): StageSet {
  const codes = (value ?? "").split(",")
  const slots = emptySet().map((_, at) => entries.find((entry) => entry.id === codes[at])?.id ?? null)
  const branchFrom = (at: readonly number[]) => {
    const piece = at.map((slot) => entries.find((entry) => entry.id === slots[slot - 1])).find(Boolean)
    return piece?.branchCode ?? at.map((slot) => codes[slot - 1]).find((code) => branches.includes(code!)) ?? null
  }
  return { branches: { 1: branchFrom(PRIMARY_SLOTS), 4: branchFrom([4]), 5: branchFrom([5]) }, slots }
}

/** Writes a set as the address keeps it, the empty places at the end left out; null for an empty one. */
export function writeStageSet({ branches, slots }: StageSet) {
  const codes = [...slots]
  for (const row of SET_ROWS) {
    const own = row === 1 ? PRIMARY_SLOTS.map((slot) => slots[slot - 1]) : [slots[row - 1]]
    if (!own.some(Boolean)) codes[row - 1] = branches[row]
  }
  return writeBuildSlots(codes)
}

/** Takes off what a change left without its place: a secondary branch that is now the primary one, a piece of another branch or tier. */
function settle(set: StageSet, entries: Entries): StageSet {
  const branches = { ...set.branches }
  for (const row of [4, 5] as const) if (branches[row] === branches[1]) branches[row] = null
  const settled = { branches, slots: set.slots }
  return {
    branches,
    slots: set.slots.map((code, at) =>
      slotEntries(settled, (at + 1) as SetSlot, entries).some((entry) => entry.id === code) ? code : null,
    ),
  }
}

/** Puts a branch or an enchantment in its place. */
export function placeInSet(set: StageSet, place: SetPlace, code: string, entries: Entries): StageSet {
  const slot = slotOf(place)
  if (isBranch(place)) return settle({ ...set, branches: { ...set.branches, [slot]: code } }, entries)
  const slots = [...set.slots]
  slots[slot - 1] = code
  return settle({ ...set, slots }, entries)
}

/** Empties a place. A branch takes the enchantments of its row along. */
export function clearPlace(set: StageSet, place: SetPlace, entries: Entries): StageSet {
  const slot = slotOf(place)
  if (isBranch(place)) return settle({ ...set, branches: { ...set.branches, [slot]: null } }, entries)
  return { ...set, slots: set.slots.map((code, at) => (at === slot - 1 ? null : code)) }
}

/** What stands in a place. */
export const heldIn = (set: StageSet, place: SetPlace) =>
  isBranch(place) ? set.branches[slotOf(place) as SetRow] : (set.slots[slotOf(place) - 1] ?? null)

/** The next empty place after one, none when everything after it is filled. */
export const nextEmptyPlace = (set: StageSet, from: SetPlace) =>
  SET_PLACES.slice(SET_PLACES.indexOf(from) + 1).find((place) => !heldIn(set, place)) ?? null
