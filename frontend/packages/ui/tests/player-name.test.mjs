import assert from "node:assert/strict"
import test from "node:test"

import { playerName } from "../src/lib/player-name.ts"

test("a nickname is shown all in capitals", () => {
  assert.equal(playerName("ProE"), "PROE")
  assert.equal(playerName("iLoveU 2k"), "ILOVEU 2K")
})

test("Vietnamese letters lose their marks", () => {
  assert.equal(playerName("Lai Bâng"), "LAI BANG")
  assert.equal(playerName("đức ưng ơi"), "DUC UNG OI")
  assert.equal(playerName("ĐứcTiệp"), "DUCTIEP")
  assert.equal(playerName("Vịt"), "VIT")
  assert.equal(playerName("Nắng"), "NANG")
})

test("a name typed with combining marks loses them too", () => {
  assert.equal(playerName("Bâng"), "BANG")
})

test("a script without capitals keeps its own marks", () => {
  assert.equal(playerName("ต้นข้าว"), "ต้นข้าว")
  assert.equal(playerName("小天"), "小天")
  assert.equal(playerName("민수"), "민수")
  assert.equal(playerName("がく"), "がく")
})

test("a missing name stays missing", () => {
  assert.equal(playerName(null), null)
  assert.equal(playerName(undefined), undefined)
})
