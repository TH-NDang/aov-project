import assert from "node:assert/strict"
import { test } from "node:test"
import { eventWords, everyWording } from "../src/lib/event-words.ts"

test("a season reads in the language of the reader, before its year in Vietnamese", () => {
  assert.equal(eventWords("RoV Pro League 2026 Winter", "vi"), "RoV Pro League Mùa Đông 2026")
  assert.equal(eventWords("GCS Summer 2026", "vi"), "GCS Mùa Hè 2026")
  assert.equal(eventWords("Spring", "vi"), "Mùa Xuân")
  assert.equal(eventWords("GCS Spring 2023 Preseason Friendlies", "vi"), "GCS Mùa Xuân 2023 Giao hữu trước mùa giải")
  assert.equal(eventWords("AOV Star League Season 4", "vi"), "AOV Star League Mùa 4")
})

test("a circuit with a name in each language takes that of the reader, and one short name in both", () => {
  assert.equal(eventWords("Đấu Trường Danh Vọng Mùa Đông 2026", "en"), "Arena of Glory Winter 2026")
  assert.equal(eventWords("AOG Mùa Đông 2026", "vi"), "AOG Mùa Đông 2026")
  assert.equal(eventWords("ĐTDV Mùa Đông 2026", "vi"), "AOG Mùa Đông 2026")
  assert.equal(eventWords("ĐTDV Mùa Đông 2026", "en"), "AOG Winter 2026")
  assert.equal(eventWords("Arena of Glory Series B", "vi"), "Đấu Trường Danh Vọng Series B")
  assert.equal(eventWords("Arena of Glory Promotion-Relegation Playoffs", "vi"), "Đấu Trường Danh Vọng Vòng thăng hạng")
})

test("the Vietnamese parts of an event read in English", () => {
  assert.equal(
    eventWords("Vòng thăng hạng Đấu Trường Danh Vọng Mùa Xuân 2025", "en"),
    "Arena of Glory Spring 2025 Promotion",
  )
  assert.equal(eventWords("AOG Mùa Đông 2018 Vòng loại Hà Nội", "en"), "AOG Winter 2018 Hà Nội Qualifier")
  assert.equal(eventWords("AOG Mùa Đông 2018 TP.HCM Vòng loại", "en"), "AOG Winter 2018 TP.HCM Qualifier")
  assert.equal(eventWords("Đấu Trường Danh Vọng Mùa 0", "en"), "Arena of Glory Season 0")
})

test("a name without such words stays as it is in both languages", () => {
  for (const name of ["AIC 2026", "Arena of Valor Premier League 2026 - Wildcard", "Springfield Cup"])
    assert.deepEqual(everyWording(name), [name])
})
