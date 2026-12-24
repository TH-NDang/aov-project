import assert from "node:assert/strict"
import { test } from "node:test"
import {
  joined,
  MOST,
  moved,
  NOTE,
  readFormation,
  without,
  writeFormation,
  type Formation,
  type Written,
} from "../src/features/modes/map/map-formation.ts"

const NOTHING: Written = { sight: null, blue: null, red: null, note: null }
const EMPTY: Formation = { side: null, statues: [], note: "" }
const places = [
  { x: 10, y: 20 },
  { x: 30, y: 40 },
]

test("a formation comes back from the address as it was written", () => {
  const formation: Formation = {
    side: "RED",
    statues: [
      { hero: "dieu-thuyen", side: "BLUE", x: 12.3, y: 4 },
      { hero: "max", side: "BLUE", x: 0, y: 100 },
      { hero: "max", side: "RED", x: 50.5, y: 60 },
    ],
    note: "Giữ bụi sông trước phút 4",
  }
  const written = writeFormation(formation)
  assert.equal(written.blue, "dieu-thuyen*123*40*max*0*1000")
  assert.deepEqual(readFormation(written), formation)
})

test("an address without a formation has none, and none leaves the address clean", () => {
  assert.deepEqual(readFormation(NOTHING), EMPTY)
  assert.deepEqual(writeFormation({ ...EMPTY, note: "  " }), NOTHING)
})

test("what somebody has bent in the address is left out", () => {
  const read = readFormation({
    sight: "green",
    blue: "max*a*3*<b>*1*2*moren*9999*-5*helen*1",
    red: "",
    note: "x".repeat(900),
  })
  assert.equal(read.side, null)
  assert.deepEqual(read.statues, [{ hero: "moren", side: "BLUE", x: 100, y: 0 }])
  assert.equal(read.note.length, NOTE)
})

test("a hero joins at the first free place and shows the sight of its side", () => {
  const one = joined(EMPTY, "RED", "max", { places })
  assert.deepEqual(one, { side: "RED", statues: [{ hero: "max", side: "RED", x: 10, y: 20 }], note: "" })
  const two = joined({ ...one, side: "BLUE" }, "RED", "helen", { places })
  assert.deepEqual(two.statues[1], { hero: "helen", side: "RED", x: 30, y: 40 })
  assert.equal(two.side, "BLUE")
})

test("a hero in place of another stands where that one stood", () => {
  const one = joined(EMPTY, "BLUE", "max", { places })
  const other = joined(moved(one, one.statues[0]!, { x: 70, y: 71 }), "BLUE", "helen", { instead: "max", places })
  assert.deepEqual(other.statues, [{ hero: "helen", side: "BLUE", x: 70, y: 71 }])
})

test("a side has a hero once and no more heroes than a team", () => {
  let team = EMPTY
  for (const hero of ["a", "a", "b", "c", "d", "e", "f"]) team = joined(team, "BLUE", hero, { places })
  assert.equal(team.statues.length, MOST)
  assert.deepEqual(new Set(team.statues.map(({ hero }) => hero)).size, MOST)
  assert.equal(joined(team, "RED", "a", { places }).statues.length, MOST + 1)
})

test("a hero is moved no further than the edge of the map, and leaves alone", () => {
  const both = joined(joined(EMPTY, "BLUE", "max", { places }), "RED", "max", { places })
  const [blue, red] = both.statues
  assert.deepEqual(moved(both, blue!, { x: -4, y: 130 }).statues, [{ ...blue, x: 0, y: 100 }, red])
  assert.deepEqual(without(both, blue!).statues, [red])
})
