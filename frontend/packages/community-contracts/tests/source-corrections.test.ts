import assert from "node:assert/strict"
import { test } from "node:test"
import type { SourceCorrection } from "../src/index.ts"
import { correctionWords, sourceName } from "../src/source-corrections.ts"

const vi = (vi: string) => vi
const en = (_vi: string, en: string) => en
const TEAMS = { oc: { name: "BR Overclock Esports", shortName: "OC" }, t3s: { name: "T3 Esports" } }
const point = (extra: Partial<SourceCorrection> = {}): SourceCorrection => ({
  sourceUrl: "https://liquipedia.net/arenaofvalor/Arena_of_Valor_World_Cup/2021",
  fault: "PICK",
  teamId: "oc",
  written: { name: "Hayate" },
  correct: { name: "Valhein" },
  ...extra,
})

test("a pick the source gives another hero says both heroes", () => {
  assert.equal(correctionWords(point(), TEAMS, vi), "Ghi OC chọn Hayate, đúng là Valhein.")
  assert.equal(correctionWords(point(), TEAMS, en), "It has OC picking Hayate; they picked Valhein.")
})

test("a pick whose right hero nobody knows does not name one", () => {
  assert.equal(correctionWords(point({ correct: null }), TEAMS, vi), "Ghi OC chọn Hayate, chưa rõ tướng đúng.")
})

test("a turn the source leaves out is told as missing", () => {
  assert.equal(correctionWords(point({ written: null }), TEAMS, vi), "Thiếu lượt chọn Valhein của OC.")
  assert.equal(correctionWords(point({ fault: "BAN", written: null }), TEAMS, en), "OC's ban of Valhein is missing.")
})

test("a team without a short name is called by its whole one", () => {
  assert.equal(
    correctionWords(point({ fault: "BAN", teamId: "t3s" }), TEAMS, vi),
    "Ghi T3 Esports cấm Hayate, đúng là Valhein.",
  )
})

test("swapped teams need no hero, and a note follows what is said", () => {
  const swapped = point({ fault: "TEAMS_SWAPPED", note: "Lượt cấm thì đúng." })
  assert.equal(correctionWords(swapped, TEAMS, vi), "Ghi ngược đội hình của hai đội. Lượt cấm thì đúng.")
})

test("a turn nobody could verify says so and why, and calls nothing wrong", () => {
  const doubted = point({ correct: null, unsettled: true, note: "Ván 2 cũng ghi tướng này." })
  assert.equal(
    correctionWords(doubted, TEAMS, vi),
    "Ghi OC chọn Hayate. Chưa xác minh được nên lượt này không tính vào thống kê. Ván 2 cũng ghi tướng này.",
  )
  assert.equal(
    correctionWords({ ...doubted, fault: "BAN", note: null }, TEAMS, en),
    "It has OC banning Hayate. Nobody could verify it, so statistics leave it out.",
  )
})

test("any other fault is its note alone", () => {
  assert.equal(correctionWords(point({ fault: "OTHER", note: "Ghi sai đội thắng." }), TEAMS, vi), "Ghi sai đội thắng.")
})

test("a source is called by the name of its site", () => {
  assert.equal(sourceName("https://liquipedia.net/arenaofvalor/Cup"), "Liquipedia")
  assert.equal(sourceName("https://www.example.com/a"), "example.com")
  assert.equal(sourceName("not a link"), "not a link")
})
