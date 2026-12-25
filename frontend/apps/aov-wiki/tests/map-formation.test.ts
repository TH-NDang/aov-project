import assert from "node:assert/strict"
import { test } from "node:test"
import {
  MOST,
  moved,
  named,
  NOTE,
  openPlace,
  placeName,
  planted,
  readFormation,
  without,
  writeFormation,
  type Formation,
  type Written,
} from "../src/features/modes/map/map-formation.ts"

const NOTHING: Written = { sight: null, blue: null, red: null, note: null }
const EMPTY: Formation = { fog: null, statues: [], note: "" }
const places = [
  { x: 10, y: 20 },
  { x: 30, y: 40 },
]

test("a formation comes back from the address as it was written", () => {
  const formation: Formation = {
    fog: "BLUE",
    statues: [
      { hero: "dieu-thuyen", side: "BLUE", x: 12.3, y: 4 },
      { hero: "max", side: "BLUE", x: 0, y: 100 },
      { hero: null, side: "RED", x: 50.5, y: 60 },
    ],
    note: "Giữ bụi sông trước phút 4",
  }
  const written = writeFormation(formation)
  assert.equal(written.blue, "dieu-thuyen*123*40*max*0*1000")
  assert.equal(written.red, "-*505*600")
  assert.deepEqual(readFormation(written), formation)
})

test("an address without a formation has none, and none leaves the address clean", () => {
  assert.deepEqual(readFormation(NOTHING), EMPTY)
  assert.deepEqual(writeFormation({ ...EMPTY, note: "  " }), NOTHING)
})

test("what somebody has bent in the address is left out", () => {
  const read = readFormation({
    sight: null,
    blue: "max*a*3*<b>*1*2*moren*9999*-5*helen*1",
    red: "",
    note: "x".repeat(900),
  })
  assert.deepEqual(read.statues, [{ hero: "moren", side: "BLUE", x: 100, y: 0 }])
  assert.equal(read.note.length, NOTE)
})

test("a link opens the map in the light of the side it names, and of both for one that names none", () => {
  const seen = (sight: string) => readFormation({ ...NOTHING, sight }).fog
  assert.deepEqual(["blue", "red", "both", "1"].map(seen), ["BLUE", "RED", "BOTH", "BOTH"])
})

test("a place without a hero goes by its side and its number", () => {
  assert.deepEqual([placeName("BLUE", 1), placeName("RED", 5)], ["B1", "R5"])
})

test("a hero is put down without a name and leaves the fog as it is", () => {
  const one = planted(EMPTY, "RED", { x: 10, y: 120 })
  assert.deepEqual(one, { fog: null, statues: [{ hero: null, side: "RED", x: 10, y: 100 }], note: "" })
  assert.equal(planted({ ...one, fog: "RED" }, "RED", places[1]!).fog, "RED")
})

test("a side has no more eyes than a team, and the other still has its own", () => {
  let team = EMPTY
  for (let eye = 0; eye < MOST + 2; eye++) team = planted(team, "BLUE", { x: eye * 5, y: 5 })
  assert.equal(team.statues.length, MOST)
  assert.equal(planted(team, "RED", places[0]!).statues.length, MOST + 1)
})

test("a press again on the same place plants no second eye, though the other side may have one there", () => {
  const one = planted(EMPTY, "BLUE", { x: 40, y: 40 })
  assert.equal(planted(one, "BLUE", { x: 40.5, y: 40.8 }), one)
  assert.equal(planted(one, "BLUE", { x: 43, y: 40 }).statues.length, 2)
  assert.equal(planted(one, "RED", { x: 40, y: 40 }).statues.length, 2)
})

test("an eye without a place of its own goes to the first one still open", () => {
  const one = planted(EMPTY, "BLUE", places[0]!)
  assert.deepEqual(openPlace(one, "BLUE", places), places[1])
  assert.deepEqual(openPlace(one, "RED", places), places[0])
})

test("a hero its side has already changes places with the one an eye had", () => {
  let team = planted(planted(planted(EMPTY, "BLUE", places[0]!), "BLUE", places[1]!), "RED", places[0]!)
  team = named(named(named(team, 0, "max"), 1, "helen"), 2, "max")
  assert.deepEqual(
    named(team, 1, "max").statues.map(({ hero }) => hero),
    ["helen", "max", "max"],
  )
})

test("an eye is moved no further than the edge of the map, and leaves alone", () => {
  const both = planted(planted(EMPTY, "BLUE", places[0]!), "RED", places[1]!)
  const [blue, red] = both.statues
  assert.deepEqual(moved(both, 0, { x: -4, y: 130 }).statues, [{ ...blue, x: 0, y: 100 }, red])
  assert.deepEqual(without(both, 0).statues, [red])
})
