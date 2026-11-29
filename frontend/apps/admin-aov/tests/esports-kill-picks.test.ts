import assert from "node:assert/strict"
import { test } from "node:test"
import { canPick, pickKill, type KillPicks, type KillRole } from "../src/features/esports/model/kill-picks"
import { rosterOptionLabel } from "../src/features/esports/model/line-up"
import type { SeatKey } from "../src/features/esports/model/timeline"

const SEATS: SeatKey[] = ["BLUE:TOP", "BLUE:JUNGLE", "BLUE:MID", "RED:TOP", "RED:JUNGLE", "RED:MID"]
const open = (picks: KillPicks, role: KillRole) => SEATS.filter((seat) => canPick(picks, role, seat))
const empty: KillPicks = { assists: [] }

test("before any face is chosen a kill and a fall can be anyone's, and nobody can assist", () => {
  assert.deepEqual(open(empty, "killer"), SEATS)
  assert.deepEqual(open(empty, "victim"), SEATS)
  assert.deepEqual(open(empty, "assist"), [])
})

test("a killer keeps kills and assists with the team and falls with the other", () => {
  const picks = pickKill(empty, "killer", "BLUE:JUNGLE")
  assert.deepEqual(open(picks, "killer"), ["BLUE:TOP", "BLUE:JUNGLE", "BLUE:MID"])
  assert.deepEqual(open(picks, "victim"), ["RED:TOP", "RED:JUNGLE", "RED:MID"])
  assert.deepEqual(open(picks, "assist"), ["BLUE:TOP", "BLUE:MID"])
})

test("a fall chosen first settles the sides the same way", () => {
  const picks = pickKill(empty, "victim", "RED:MID")
  assert.deepEqual(open(picks, "killer"), ["BLUE:TOP", "BLUE:JUNGLE", "BLUE:MID"])
  assert.deepEqual(open(picks, "victim"), ["RED:TOP", "RED:JUNGLE", "RED:MID"])
  assert.deepEqual(open(picks, "assist"), ["BLUE:TOP", "BLUE:JUNGLE", "BLUE:MID"])
})

test("a face of the wrong team does nothing", () => {
  const picks = pickKill(pickKill(empty, "killer", "BLUE:JUNGLE"), "victim", "RED:MID")
  assert.deepEqual(pickKill(picks, "killer", "RED:TOP"), picks)
  assert.deepEqual(pickKill(picks, "victim", "BLUE:TOP"), picks)
  assert.deepEqual(pickKill(picks, "assist", "RED:TOP"), picks)
})

test("another killer of the team keeps the assists, minus the new killer", () => {
  let picks = pickKill(empty, "killer", "BLUE:JUNGLE")
  picks = pickKill(picks, "assist", "BLUE:TOP")
  picks = pickKill(picks, "assist", "BLUE:MID")
  picks = pickKill(picks, "killer", "BLUE:MID")
  assert.deepEqual(picks, { killer: "BLUE:MID", victim: undefined, assists: ["BLUE:TOP"] })
})

test("letting go of the killer while the fall stays keeps the sides and the assists", () => {
  let picks = pickKill(pickKill(empty, "killer", "BLUE:JUNGLE"), "victim", "RED:MID")
  picks = pickKill(picks, "assist", "BLUE:TOP")
  picks = pickKill(picks, "killer", "BLUE:JUNGLE")
  assert.deepEqual(picks, { killer: undefined, victim: "RED:MID", assists: ["BLUE:TOP"] })
  assert.deepEqual(open(picks, "victim"), ["RED:TOP", "RED:JUNGLE", "RED:MID"])
})

test("letting go of both killer and fall frees the sides and clears the assists", () => {
  let picks = pickKill(empty, "killer", "BLUE:JUNGLE")
  picks = pickKill(picks, "assist", "BLUE:TOP")
  picks = pickKill(picks, "killer", "BLUE:JUNGLE")
  assert.deepEqual(picks, { killer: undefined, victim: undefined, assists: [] })
  assert.deepEqual(open(picks, "killer"), SEATS)
})

test("a stored kill with both on one team can still let either go", () => {
  const stored: KillPicks = { killer: "BLUE:TOP", victim: "BLUE:MID", assists: [] }
  assert.equal(canPick(stored, "victim", "BLUE:MID"), true)
  assert.deepEqual(pickKill(stored, "victim", "BLUE:MID"), { killer: "BLUE:TOP", victim: undefined, assists: [] })
})

test("a player who left during the tournament is named alone in the seat they played", () => {
  const emper = { id: "p1", name: "Emper", lane: "TOP" as const, status: "INACTIVE" as const }
  assert.equal(rosterOptionLabel(emper, "TOP", true), "Emper")
  assert.equal(rosterOptionLabel(emper, "TOP"), "Emper, rời giữa giải")
  assert.equal(rosterOptionLabel({ ...emper, status: "SUBSTITUTE" }, "MID"), "Emper (Đường Caesar), dự bị")
})
