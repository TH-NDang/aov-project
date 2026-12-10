import assert from "node:assert/strict"
import { test } from "node:test"
import { seatRun } from "../src/features/esports/model/seat-run"
import { completeGame, seat } from "./fixtures/match-records"

const NO_SPELL = { spell: { id: null, name: null } }
const whole = completeGame(1, "a")
/** Two players without a spell: the mid laner of the blue team and the support of the red one. */
const two = seat(seat(whole, "BLUE", "MID", NO_SPELL), "RED", "SUPPORT", NO_SPELL).content

test("a part recorded down both teams counts the players who have it", () => {
  const run = seatRun(two, "spell", "BLUE:TOP")

  assert.deepEqual([run.settled, run.total], [8, 10])
})

test("the next player is the first after the one on screen who lacks the part", () => {
  assert.equal(seatRun(two, "spell", "BLUE:TOP").next, "BLUE:MID")
  assert.equal(seatRun(two, "spell", "BLUE:MID").next, "RED:SUPPORT")
})

test("after the last player the part starts over at the top", () => {
  assert.equal(seatRun(two, "spell", "RED:SUPPORT").next, "BLUE:MID")
})

test("the player on screen is never the next one, and the part is not left while they lack it", () => {
  const one = seat(whole, "BLUE", "MID", NO_SPELL).content
  const run = seatRun(one, "spell", "BLUE:MID")

  assert.deepEqual([run.next, run.nextPart], [null, null])
})

test("once every player has a part, the next part somebody lacks is offered", () => {
  const run = seatRun(whole.content, "spell", "BLUE:TOP")

  assert.deepEqual([run.next, run.nextPart], [null, "enchantments"])
})

test("a loadout the source never showed asks for nothing more", () => {
  const hidden = seat(whole, "BLUE", "JUNGLE", { enchantments: { status: "NOT_SHOWN", entries: [] } }).content
  const run = seatRun(hidden, "enchantments", "BLUE:TOP")

  assert.deepEqual([run.settled, run.next], [1, "BLUE:MID"])
})
