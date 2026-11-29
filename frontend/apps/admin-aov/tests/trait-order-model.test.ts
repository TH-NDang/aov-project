import assert from "node:assert/strict"
import { test } from "node:test"
import type { TraitOrderHero } from "../src/features/trait-order/trait-order-api"
import {
  kitNumbers,
  moveTo,
  nameKey,
  placeRest,
  readPastedOrder,
  sameOrder,
  savedOrder,
  skillPlace,
  unplace,
  waiting,
} from "../src/features/trait-order/trait-order-model"

const hero = (id: string, rank: number | null, extra: Partial<TraitOrderHero> = {}) =>
  ({
    id,
    code: id,
    rank,
    skills: [{ key: "skill-1-1", slot: 1, passive: false, name: "Chiêu một" }],
    control: null,
    cooldown: null,
    ...extra,
  }) satisfies TraitOrderHero

// The board lists the placed heroes in order, then the waiting ones as their kits suggest.
const board = [hero("murad", 1), hero("nakroth", 2), hero("zuka", null), hero("florentino", null)]

test("the saved order holds the placed heroes by rank and the others wait in board order", () => {
  assert.deepEqual(savedOrder([hero("b", 2), hero("x", null), hero("a", 1)]), ["a", "b"])
  assert.deepEqual(
    waiting(board, ["nakroth"]).map((entry) => entry.id),
    ["murad", "zuka", "florentino"],
  )
})

test("a hero moves to a place counted from 1, past the end goes last, and leaves to wait again", () => {
  const order = ["murad", "nakroth", "zuka"]
  assert.deepEqual(moveTo(order, "zuka", 1), ["zuka", "murad", "nakroth"])
  assert.deepEqual(moveTo(order, "murad", 2), ["nakroth", "murad", "zuka"])
  assert.deepEqual(moveTo(order, "murad", 99), ["nakroth", "zuka", "murad"])
  assert.deepEqual(moveTo(order, "florentino", 0), ["florentino", "murad", "nakroth", "zuka"])
  assert.deepEqual(unplace(order, "nakroth"), ["murad", "zuka"])
})

test("placing the rest appends the waiting heroes in the order their kits suggest", () => {
  assert.deepEqual(placeRest(["nakroth"], board), ["nakroth", "murad", "zuka", "florentino"])
  assert.ok(sameOrder(["a", "b"], ["a", "b"]))
  assert.ok(!sameOrder(["a", "b"], ["b", "a"]))
  assert.ok(!sameOrder(["a"], ["a", "b"]))
})

test("a pasted list matches names without accents or numbering and reports what it cannot match", () => {
  const heroes = [hero("lu-bo", null), hero("florentino", null), hero("ngo-khong", null)]
  const names: Record<string, string> = { "lu-bo": "Lữ Bố", florentino: "Florentino", "ngo-khong": "Ngộ Không" }
  const read = readPastedOrder(
    "1. lu bo\n#2 FLORENTINO, Ngộ Không; 4) Murad\nflorentino\n\n",
    heroes,
    (entry) => names[entry.id]!,
  )
  assert.deepEqual(read.order, ["lu-bo", "florentino", "ngo-khong"])
  assert.deepEqual(read.unknown, ["Murad"])
  assert.equal(nameKey("Đông Phương Bất Bại"), "dongphuongbatbai")
})

test("a skill is named by its place in the kit and the numbers by what they measure", () => {
  assert.equal(skillPlace({ key: "capture-passive", slot: 0, passive: true, name: "Tia sét" }), "Nội tại")
  assert.equal(skillPlace({ key: "skill-3-1", slot: 3, passive: false, name: "Giam cầm" }), "Chiêu 3")
  assert.equal(skillPlace({ key: "odd", slot: null, passive: false, name: null }), "Kỹ năng")
  assert.deepEqual(kitNumbers(hero("a", 1)), [])
  assert.deepEqual(kitNumbers(hero("b", null, { control: 1.5, cooldown: 8 })), ["khống 1.5 giây", "hồi 8 giây"])
})
