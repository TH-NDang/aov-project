import assert from "node:assert/strict"
import { test } from "node:test"
import { playsInRoster } from "../src/roster-members.ts"

test("members of the lineup and the bench play, with or without a lane", () => {
  assert.equal(playsInRoster({ standing: "ACTIVE" }), true)
  assert.equal(playsInRoster({ standing: "SUBSTITUTE", lane: null }), true)
})

test("a former member plays when a lane says so", () => {
  assert.equal(playsInRoster({ standing: "LEFT", lane: "MID" }), true)
  assert.equal(playsInRoster({ standing: "LEFT" }), false)
})

test("the staff do not play", () => {
  assert.equal(playsInRoster({ standing: "STAFF" }), false)
  assert.equal(playsInRoster({ standing: "STAFF", lane: "TOP" }), false)
})
