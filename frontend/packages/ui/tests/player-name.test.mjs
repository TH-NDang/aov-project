import assert from "node:assert/strict"
import test from "node:test"

import { playerName } from "../src/lib/player-name.ts"

test("a nickname is shown all in capitals", () => {
  assert.equal(playerName("ProE"), "PROE")
  assert.equal(playerName("iLoveU 2k"), "ILOVEU 2K")
})

test("Vietnamese letters keep their marks in capitals", () => {
  assert.equal(playerName("Lai Bâng"), "LAI BÂNG")
  assert.equal(playerName("đức ưng ơi"), "ĐỨC ƯNG ƠI")
})

test("a script without capitals is left as it is", () => {
  assert.equal(playerName("ต้นข้าว"), "ต้นข้าว")
  assert.equal(playerName("小天"), "小天")
})

test("a missing name stays missing", () => {
  assert.equal(playerName(null), null)
  assert.equal(playerName(undefined), undefined)
})
