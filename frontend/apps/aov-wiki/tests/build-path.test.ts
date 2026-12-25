import assert from "node:assert/strict"
import { test } from "node:test"
import {
  addPathPart,
  boughtParts,
  carryBuildPath,
  dropPathPart,
  movePathStep,
  pathCosts,
  pathGoals,
  pathLinks,
  readBuildPath,
  recipeUnits,
  removePathStep,
  writeBuildPath,
  type PathItem,
  type PathStep,
} from "../src/features/warehouse/build/build-path.ts"

const item = (price: number, group: string, parts: Record<string, number> = {}): PathItem => ({
  price,
  group,
  parts: Object.entries(parts).map(([code, quantity]) => ({ code, quantity })),
})
const ITEMS: Record<string, PathItem> = {
  boots: item(250, "toc-chay"),
  hermes: item(700, "toc-chay", { boots: 1 }),
  nomad: item(700, "toc-chay", { boots: 1, dagger: 1 }),
  machete: item(250, "di-rung"),
  gale: item(700, "di-rung", { machete: 1 }),
  storm: item(2000, "di-rung", { gale: 1, twin: 1 }),
  dagger: item(290, "cong"),
  short: item(250, "cong"),
  long: item(910, "cong", { short: 1 }),
  twin: item(780, "cong", { dagger: 2 }),
  fenrir: item(2800, "cong", { long: 2 }),
  claw: item(1960, "cong", { twin: 1 }),
}
const itemOf = (code: string) => ITEMS[code]
const codes = (steps: readonly PathStep[]) => steps.map((step) => step.code)
const slots = (...items: (string | null)[]) => Array.from({ length: 6 }, (_, at) => items[at] ?? null)

test("the usual path buys boots and the jungle item in steps, and the other items whole", () => {
  const steps = readBuildPath(null, slots("storm", "nomad", null, "fenrir"), itemOf)
  assert.deepEqual(codes(steps), ["machete", "gale", "storm", "boots", "nomad", "fenrir"])
  assert.deepEqual(
    steps.map((step) => step.slot),
    [null, null, 0, null, 1, 3],
  )
})

test("a step costs what the bag does not hold yet, and the path costs what the build does", () => {
  const items = slots("storm", "nomad", "fenrir")
  const steps = readBuildPath(".,boots,short.long.short", items, itemOf)
  assert.deepEqual(codes(steps), ["storm", "boots", "nomad", "short", "long", "short", "fenrir"])
  assert.deepEqual(pathCosts(steps, itemOf), [2000, 250, 450, 250, 660, 250, 2800 - 910 - 250])
  const total = pathCosts(steps, itemOf).reduce((sum, cost) => sum + cost, 0)
  assert.equal(total, 2000 + 700 + 2800)
})

test("a path from the address keeps only parts that an item after them uses", () => {
  const read = (value: string) => codes(readBuildPath(value, slots("hermes", "claw"), itemOf))
  assert.deepEqual(read("boots.dagger.gone.long,"), ["boots", "dagger", "hermes", "claw"])
  // A third dagger and boots after the boots serve nothing; the parts of an empty slot are not bought.
  assert.deepEqual(read("dagger,dagger.dagger.boots,twin"), ["dagger", "hermes", "dagger", "claw"])
  assert.deepEqual(read("-"), ["hermes", "claw"])
})

test("the address keeps a path only where it differs from the usual one", () => {
  const items = slots("hermes", null, "claw")
  const usual = readBuildPath(null, items, itemOf)
  assert.deepEqual(writeBuildPath(usual, items, itemOf), { items, path: null })
  const bare = removePathStep(usual, 0, itemOf)
  assert.deepEqual(writeBuildPath(bare, items, itemOf), { items, path: "-" })
  const custom = addPathPart(addPathPart(usual, 2, "twin", itemOf), 2, "dagger", itemOf)
  const written = writeBuildPath(custom, items, itemOf)
  assert.deepEqual(written, { items, path: "boots,,dagger.twin" })
  assert.deepEqual(readBuildPath(written.path, items, itemOf), custom)
})

test("moving an item changes the order of the slots that hold one, its parts coming along", () => {
  const items = slots("hermes", null, "claw", "fenrir")
  const usual = readBuildPath(null, items, itemOf)
  assert.deepEqual(codes(usual), ["boots", "hermes", "claw", "fenrir"])
  // Boots bought last, their first step kept early.
  const late = movePathStep(usual, 1, 3, itemOf)
  assert.deepEqual(codes(late), ["boots", "claw", "fenrir", "hermes"])
  assert.deepEqual(writeBuildPath(late, items, itemOf), {
    items: slots("claw", null, "fenrir", "hermes"),
    path: "boots",
  })
  // Back at the front, the item takes its step along.
  assert.deepEqual(codes(movePathStep(late, 3, 0, itemOf)), ["boots", "hermes", "claw", "fenrir"])
})

test("a part stops before the step it goes into", () => {
  const steps = readBuildPath("-,short.long", slots("claw", "fenrir", "hermes"), itemOf)
  assert.deepEqual(codes(steps), ["claw", "short", "long", "fenrir", "hermes"])
  assert.deepEqual(codes(movePathStep(steps, 2, 4, itemOf)), codes(steps))
  assert.deepEqual(codes(movePathStep(steps, 1, 0, itemOf)), ["short", "claw", "long", "fenrir", "hermes"])
  assert.deepEqual(codes(movePathStep(steps, 2, 0, itemOf)), ["short", "long", "claw", "fenrir", "hermes"])
})

test("parts are bought and dropped by the unit, for the item they were asked for", () => {
  assert.deepEqual(recipeUnits("fenrir", itemOf), ["long", "long", "short", "short"])
  const items = slots("claw", "storm")
  let steps = readBuildPath("-", items, itemOf)
  steps = addPathPart(steps, 1, "gale", itemOf)
  steps = addPathPart(steps, 1, "machete", itemOf)
  steps = addPathPart(steps, 1, "dagger", itemOf)
  assert.deepEqual(codes(steps), ["claw", "machete", "gale", "dagger", "storm"])
  assert.deepEqual(
    [...boughtParts(steps, 1, itemOf)],
    [
      ["machete", 1],
      ["gale", 1],
      ["dagger", 1],
    ],
  )
  assert.equal(boughtParts(steps, 0, itemOf).size, 0)
  assert.deepEqual(pathGoals(steps, itemOf), [0, 4, 4, 4, 4])
  // Nothing in the recipe takes a second machete.
  assert.deepEqual(codes(addPathPart(steps, 1, "machete", itemOf)), codes(steps))
  // Without the step between, the first one goes straight into the item.
  assert.deepEqual(codes(dropPathPart(steps, 1, "gale", itemOf)), ["claw", "machete", "dagger", "storm"])
  assert.deepEqual(codes(dropPathPart(steps, 1, "storm", itemOf)), codes(steps))
})

test("a reader's own path follows the build as its items change", () => {
  const items = slots("hermes", "claw", "fenrir")
  const path = "boots,twin,long"
  const carry = (next: (string | null)[]) => carryBuildPath(path, items, next, itemOf)
  assert.equal(carryBuildPath(null, items, slots("nomad"), itemOf), null)
  // Other boots are bought as boots are; the parts of an item that left go with it.
  assert.equal(carry(slots("nomad", "claw", "fenrir")), path)
  assert.equal(carry(slots("hermes", "storm", "fenrir")), "boots,twin.machete.gale,long")
  assert.equal(carry(slots("hermes", "dagger", "fenrir")), "boots,,long")
  assert.equal(carry(slots("hermes", null, "fenrir")), "boots,,long")
  // What is left is the usual path again.
  assert.equal(carry(slots("hermes", "claw")), "boots,twin")
  assert.equal(carry(slots("hermes")), null)
})

test("an item's lower steps can go while a middle one stays and waits for another item", () => {
  const items = slots("storm", "nomad")
  let steps = readBuildPath(null, items, itemOf)
  assert.deepEqual(codes(steps), ["machete", "gale", "storm", "boots", "nomad"])
  steps = removePathStep(steps, codes(steps).indexOf("machete"), itemOf)
  steps = removePathStep(steps, codes(steps).indexOf("boots"), itemOf)
  steps = movePathStep(steps, codes(steps).indexOf("nomad"), 1, itemOf)
  assert.deepEqual(codes(steps), ["gale", "nomad", "storm"])
  assert.deepEqual(pathCosts(steps, itemOf), [700, 700, 1300])
  const kept = writeBuildPath(steps, items, itemOf)
  assert.deepEqual(kept, { items: slots("nomad", "storm"), path: "gale" })
  assert.deepEqual(codes(readBuildPath(kept.path, kept.items, itemOf)), ["gale", "nomad", "storm"])
})

test("a part's line leads to what it is built into next, in a lane no other line runs in", () => {
  const items = slots("storm", "nomad", "fenrir")
  const steps = readBuildPath("machete.boots.gale,,long.long", items, itemOf)
  assert.deepEqual(codes(steps), ["machete", "boots", "gale", "storm", "nomad", "long", "long", "fenrir"])
  const links = pathLinks(steps, itemOf).sort((a, b) => a.into - b.into)
  assert.deepEqual(links, [
    { into: 2, parts: [0], lane: 0 },
    { into: 3, parts: [2], lane: 0 },
    { into: 4, parts: [1], lane: 1 },
    { into: 7, parts: [5, 6], lane: 0 },
  ])
  assert.deepEqual(pathLinks(readBuildPath("-", items, itemOf), itemOf), [])
})
